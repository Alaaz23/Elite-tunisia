package tn.elitetunisia.vehicle;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

/** Période de maintenance d'un véhicule (voir V36). Une période ouverte n'a pas de date de fin. */
@Entity
@Table(name = "vehicle_maintenance_periods")
public class VehicleMaintenancePeriodEntity {
    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "vehicle_id", nullable = false, updatable = false)
    private VehicleEntity vehicle;

    @Column(name = "started_at", nullable = false, updatable = false)
    private Instant startedAt;

    @Column(name = "started_by_user_id", nullable = false, updatable = false)
    private UUID startedByUserId;

    @Column(name = "ended_at")
    private Instant endedAt;

    @Column(name = "ended_by_user_id")
    private UUID endedByUserId;

    protected VehicleMaintenancePeriodEntity() { }

    public VehicleMaintenancePeriodEntity(VehicleEntity vehicle, UUID startedByUserId, Instant startedAt) {
        this.id = UUID.randomUUID();
        this.vehicle = vehicle;
        this.startedByUserId = startedByUserId;
        this.startedAt = startedAt;
    }

    public void close(UUID endedByUserId, Instant at) {
        this.endedByUserId = endedByUserId;
        this.endedAt = at;
    }

    public UUID getId() { return id; }
    public VehicleEntity getVehicle() { return vehicle; }
    public Instant getStartedAt() { return startedAt; }
    public UUID getStartedByUserId() { return startedByUserId; }
    public Instant getEndedAt() { return endedAt; }
    public UUID getEndedByUserId() { return endedByUserId; }
}
