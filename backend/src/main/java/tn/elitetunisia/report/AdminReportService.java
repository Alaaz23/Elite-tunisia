package tn.elitetunisia.report;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import jakarta.persistence.EntityManager;
import tn.elitetunisia.booking.BookingStatus;

@Service
public class AdminReportService {
    private final EntityManager entityManager;

    public AdminReportService(EntityManager entityManager) {
        this.entityManager = entityManager;
    }

    /** Agrégats factuels sur la période : aucune règle de chiffre d'affaires n'est déduite ici. */
    @Transactional(readOnly = true)
    public ReportSummary summary(ReportPeriod period) {
        var start = period.start();
        var end = period.endExclusive();

        Map<BookingStatus, Long> bookings = new EnumMap<>(BookingStatus.class);
        for (BookingStatus status : BookingStatus.values()) {
            bookings.put(status, 0L);
        }
        long created = 0;
        for (Object[] row : rows("select b.status, count(b) from BookingEntity b "
                + "where b.createdAt >= :start and b.createdAt < :end group by b.status", start, end)) {
            long count = ((Number) row[1]).longValue();
            bookings.put((BookingStatus) row[0], count);
            created += count;
        }

        return new ReportSummary(period.from(), period.to(), created, bookings,
                totals("select i.currency, count(i), sum(i.totalAmount) from InvoiceEntity i "
                        + "where i.status not in (tn.elitetunisia.invoice.InvoiceStatus.DRAFT, tn.elitetunisia.invoice.InvoiceStatus.CANCELLED) "
                        + "and i.issuedAt >= :start and i.issuedAt < :end group by i.currency", start, end),
                totals("select p.currency, count(p), sum(p.amount) from PaymentEntity p "
                        + "where p.capturedAt >= :start and p.capturedAt < :end group by p.currency", start, end),
                totals("select r.currency, count(r), sum(r.amount) from PaymentRefundEntity r "
                        + "where r.refundedAt >= :start and r.refundedAt < :end group by r.currency", start, end));
    }

    private List<Object[]> rows(String jpql, Instant start, Instant end) {
        return entityManager.createQuery(jpql, Object[].class)
                .setParameter("start", start)
                .setParameter("end", end)
                .getResultList();
    }

    private List<CurrencyTotal> totals(String jpql, Instant start, Instant end) {
        List<CurrencyTotal> result = new ArrayList<>();
        for (Object[] row : rows(jpql, start, end)) {
            BigDecimal amount = row[2] == null ? BigDecimal.ZERO : (BigDecimal) row[2];
            result.add(new CurrencyTotal((String) row[0], ((Number) row[1]).longValue(), amount));
        }
        return result;
    }

    public record CurrencyTotal(String currency, long count, BigDecimal amount) { }

    public record ReportSummary(LocalDate from, LocalDate to, long bookingsCreated,
            Map<BookingStatus, Long> bookingsByStatus, List<CurrencyTotal> invoicesIssued,
            List<CurrencyTotal> paymentsCaptured, List<CurrencyTotal> refundsIssued) { }
}
