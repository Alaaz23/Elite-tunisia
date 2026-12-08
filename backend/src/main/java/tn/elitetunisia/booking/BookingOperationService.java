package tn.elitetunisia.booking;

import java.math.BigDecimal;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.elitetunisia.vehicle.VehicleMaintenancePeriodEntity;
import tn.elitetunisia.vehicle.VehicleMaintenancePeriodRepository;
import tn.elitetunisia.vehicle.VehicleRepository;
import tn.elitetunisia.vehicle.VehicleStatus;
import tn.elitetunisia.common.audit.AuditService;
import tn.elitetunisia.invoice.InvoiceService;
import tn.elitetunisia.billing.BillingRequestService;
import java.util.List;

@Service
public class BookingOperationService {
    private final BookingOperationRepository ops;
    private final BookingRepository bookings;
    private final VehicleRepository vehicles;
    private final AuditService audit;
    private final BookingEventRepository events;
    private final InvoiceService invoices;
    private final BookingService bookingService;
    private final BillingRequestService billing;
    private final VehicleMaintenancePeriodRepository maintenancePeriods;

    public BookingOperationService(BookingOperationRepository ops, BookingRepository bookings, VehicleRepository vehicles,
            AuditService audit, BookingEventRepository events, InvoiceService invoices, BookingService bookingService,
            BillingRequestService billing, VehicleMaintenancePeriodRepository maintenancePeriods) {
        this.ops = ops; this.bookings = bookings; this.vehicles = vehicles; this.audit = audit;
        this.events = events; this.invoices = invoices; this.bookingService = bookingService; this.billing = billing;
        this.maintenancePeriods = maintenancePeriods;
    }

    @Transactional
    public BookingOperationEntity recordPickup(UUID bookingId, UUID actorId, Integer odometerStart, Integer fuelStart) {
        var booking = bookingService.lockForOperation(bookingId);

        // idempotence avant tout contrôle de statut : un pickup déjà enregistré est renvoyé tel quel
        List<BookingOperationEntity> existing = ops.findByBookingIdOrderByCreatedAtAsc(bookingId);
        for (var e : existing) if ("PICKUP".equals(e.getAction())) return e;

        if (booking.getStatus() != BookingStatus.CONFIRMED) throw new BookingException("INVALID_OPERATION", "Booking must be CONFIRMED to pickup.");
        validateMeterAndFuel(odometerStart, fuelStart);

        // set vehicle status to RENTED and validate vehicle
        var vehicle = vehicles.findLocked(booking.getVehicle().getId()).orElseThrow(() -> new BookingException("VEHICLE_NOT_FOUND", "Vehicle not found"));
        if (vehicle.getStatus() != VehicleStatus.AVAILABLE) {
            throw new BookingException("VEHICLE_NOT_AVAILABLE", "Le véhicule n'est pas disponible pour un départ.");
        }

        // if there are previous operations, ensure odometer is non-decreasing
        for (var e : existing) {
            Integer prev = e.getOdometerEnd() == null ? e.getOdometerStart() : e.getOdometerEnd();
            if (prev != null && odometerStart < prev) throw new BookingException("INVALID_DATA", "Odometer cannot be less than previous value.");
        }

        vehicle.setStatus(VehicleStatus.RENTED);
        BookingOperationEntity op = new BookingOperationEntity(bookingId, actorId, "PICKUP", odometerStart, null, fuelStart, null, null, BigDecimal.ZERO);
        ops.saveAndFlush(op);

        // transition booking to IN_PROGRESS
        BookingStatus previousStatus = booking.getStatus();
        booking.transition(BookingStatus.IN_PROGRESS, java.time.Instant.now());
        bookings.flush();
        events.saveAndFlush(new BookingEventEntity(bookingId, actorId, "BOOKING_PICKUP", previousStatus,
                BookingStatus.IN_PROGRESS, java.time.Instant.now()));

        // obligatoire et atomique avec la transition : une erreur d'audit annule l'opération
        audit.recordAudit(actorId, "BOOKING_PICKUP", "BOOKING", bookingId, null, "SUCCESS");

        return op;
    }

    @Transactional
    public BookingOperationEntity recordReturn(UUID bookingId, UUID actorId, Integer odometerEnd, Integer fuelEnd, String damages, BigDecimal extraCharges) {
        var booking = bookingService.lockForOperation(bookingId);
        validateMeterAndFuel(odometerEnd, fuelEnd);
        if (damages != null && damages.length() > 5000) throw new BookingException("INVALID_DATA", "Damage notes exceed the allowed length.");
        if (extraCharges != null && (extraCharges.signum() < 0 || extraCharges.scale() > 3 || extraCharges.precision() - extraCharges.scale() > 9)) {
            throw new BookingException("INVALID_DATA", "Extra charges must be non-negative and have at most three decimal places.");
        }

        // require pickup exists
        List<BookingOperationEntity> existing = ops.findByBookingIdOrderByCreatedAtAsc(bookingId);
        BookingOperationEntity pickup = null;
        for (var e : existing) if ("PICKUP".equals(e.getAction())) { pickup = e; break; }
        if (pickup == null) throw new BookingException("INVALID_OPERATION", "Pickup must exist before return.");

        // idempotence: if a return already exists, return it
        for (var e : existing) if ("RETURN".equals(e.getAction())) return e;

        // contrôle explicite avant toute écriture ; même code que BookingEntity.transition
        if (booking.getStatus() != BookingStatus.IN_PROGRESS) throw new BookingException("INVALID_STATUS_TRANSITION", "Cette action n'est pas autorisée pour le statut actuel.");

        if (pickup.getOdometerStart() != null && odometerEnd < pickup.getOdometerStart()) throw new BookingException("INVALID_DATA", "Return odometer cannot be less than pickup.");

        var vehicle = vehicles.findLocked(booking.getVehicle().getId()).orElseThrow(() -> new BookingException("VEHICLE_NOT_FOUND", "Vehicle not found"));

        // decide vehicle status after return
        if (damages != null && !damages.isBlank()) {
            // même journal que VehicleService : une période de maintenance s'ouvre lors d'un retour endommagé
            if (vehicle.getStatus() != VehicleStatus.MAINTENANCE) {
                maintenancePeriods.save(new VehicleMaintenancePeriodEntity(vehicle, actorId, java.time.Instant.now()));
            }
            vehicle.setStatus(VehicleStatus.MAINTENANCE);
        } else {
            vehicle.setStatus(VehicleStatus.AVAILABLE);
        }

        BookingOperationEntity op = new BookingOperationEntity(bookingId, actorId, "RETURN", null, odometerEnd, null, fuelEnd, damages, extraCharges == null ? BigDecimal.ZERO : extraCharges);
        ops.saveAndFlush(op);
        if (extraCharges != null && extraCharges.signum() > 0) invoices.createReturnChargeInvoice(booking, extraCharges);

        // passage à COMPLETED uniquement via BookingService (vérifie le retour, événement et audit atomiques)
        bookingService.completeAfterReturn(booking, actorId, "BOOKING_RETURN");

        // demande de facture principale : enregistrée dans la même transaction que le retour (outbox),
        // générée ensuite par BillingRequestWorker. Un échec de facturation ne bloque jamais le retour.
        billing.enqueueMainInvoice(bookingId, actorId);

        return op;
    }

    @Transactional(readOnly = true)
    public List<BookingOperationEntity> list(UUID bookingId) {
        if (!bookings.existsById(bookingId)) throw new BookingException("BOOKING_NOT_FOUND", "Booking not found");
        return ops.findByBookingIdOrderByCreatedAtAsc(bookingId);
    }

    private void validateMeterAndFuel(Integer odometer, Integer fuel) {
        if (odometer == null || odometer < 0 || fuel == null || fuel < 0 || fuel > 100) {
            throw new BookingException("INVALID_DATA", "Odometer must be non-negative and fuel must be between 0 and 100.");
        }
    }
}
