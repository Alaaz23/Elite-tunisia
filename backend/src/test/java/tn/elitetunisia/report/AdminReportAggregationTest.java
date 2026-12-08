package tn.elitetunisia.report;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import tn.elitetunisia.PostgresTestHelper;
import tn.elitetunisia.TestFixtures;
import tn.elitetunisia.booking.BookingEntity;
import tn.elitetunisia.booking.BookingRepository;
import tn.elitetunisia.booking.BookingStatus;
import tn.elitetunisia.invoice.InvoiceEntity;
import tn.elitetunisia.invoice.InvoiceRepository;
import tn.elitetunisia.invoice.InvoiceStatus;
import tn.elitetunisia.common.exception.DomainException;
import tn.elitetunisia.payment.PaymentEntity;
import tn.elitetunisia.payment.PaymentMethod;
import tn.elitetunisia.payment.PaymentRefundService;
import tn.elitetunisia.payment.PaymentRepository;
import tn.elitetunisia.payment.PaymentStatus;

/**
 * Agrégats de rapport sur des données réelles non vides. La base de test est partagée entre classes :
 * chaque assertion porte donc sur la variation (delta) entre une lecture de référence et une lecture après création.
 */
@SpringBootTest
@ActiveProfiles("test")
class AdminReportAggregationTest {
    static {
        PostgresTestHelper.configurePostgresIfRequested();
    }

    @Autowired AdminReportService reports;
    @Autowired TestFixtures fixtures;
    @Autowired BookingRepository bookings;
    @Autowired PaymentRepository payments;
    @Autowired InvoiceRepository invoices;
    @Autowired PaymentRefundService refundService;

    @Test
    void summaryCountsEachRecordOnceWithStatusCurrencyAndPeriodRules() {
        // Un devis réel est nécessaire pour créer des paiements.
        var owner = fixtures.createBooking(24);
        fixtures.payInFull(owner.booking().id(), owner.owner());
        var quote = payments.findAll().stream().filter(p -> owner.owner().equals(p.getCustomerId()))
                .findFirst().orElseThrow().getQuote();

        LocalDate today = LocalDate.now(ReportPeriod.ZONE);
        var period = new ReportPeriod(today, today);
        var before = reports.summary(period);
        var yesterdayBefore = reports.summary(new ReportPeriod(today.minusDays(1), today.minusDays(1)));

        // Réservations : trois statuts différents.
        var pending = fixtures.createBooking(24);
        var cancelled = fixtures.createBooking(24);
        var rejected = fixtures.createBooking(24);
        transition(cancelled.booking().id(), BookingStatus.CANCELLED);
        transition(rejected.booking().id(), BookingStatus.REJECTED);

        // Paiements : deux devises, capturé, non capturé, remboursé.
        Instant now = Instant.now();
        Instant start = period.start();
        Instant end = period.endExclusive();
        var captured = newPayment(quote, owner.owner(), "100.000", "TND");
        captured.setCapturedAt(now);
        payments.saveAndFlush(captured);
        payments.saveAndFlush(newPayment(quote, owner.owner(), "50.000", "TND"));
        // Deux remboursements partiels dans la période sur un même paiement, et un remboursement daté la veille (hors période).
        var refunded = payments.saveAndFlush(capturedPayment(quote, owner.owner(), "30.000", "EUR", now));
        refundService.record(refunded.getId(), new BigDecimal("10.000"), "EUR", now);
        refundService.record(refunded.getId(), new BigDecimal("4.500"), "EUR", now);
        var previousDay = payments.saveAndFlush(capturedPayment(quote, owner.owner(), "30.000", "EUR", now));
        refundService.record(previousDay.getId(), new BigDecimal("5.000"), "EUR", start.minusSeconds(1));

        // Factures : émise, payée, annulée, brouillon (exclu), et deux hors période.
        invoices.saveAndFlush(invoice("ISSUED", "100.000", "TND", start, InvoiceStatus.ISSUED));
        invoices.saveAndFlush(invoice("PAID", "40.000", "EUR", now, InvoiceStatus.PAID));
        invoices.saveAndFlush(invoice("CANC", "20.000", "TND", now, InvoiceStatus.CANCELLED));
        invoices.saveAndFlush(invoice("DRFT", "999.000", "TND", now, InvoiceStatus.DRAFT));
        invoices.saveAndFlush(invoice("ENDX", "7.000", "TND", end, InvoiceStatus.ISSUED));
        invoices.saveAndFlush(invoice("BEFR", "7.000", "TND", start.minusSeconds(1), InvoiceStatus.ISSUED));

        var after = reports.summary(period);

        assertEquals(3, after.bookingsCreated() - before.bookingsCreated(), "réservations créées");
        assertEquals(1, after.bookingsByStatus().get(BookingStatus.PENDING) - before.bookingsByStatus().get(BookingStatus.PENDING));
        assertEquals(1, after.bookingsByStatus().get(BookingStatus.CANCELLED) - before.bookingsByStatus().get(BookingStatus.CANCELLED));
        assertEquals(1, after.bookingsByStatus().get(BookingStatus.REJECTED) - before.bookingsByStatus().get(BookingStatus.REJECTED));
        assertEquals(after.bookingsCreated(), after.bookingsByStatus().values().stream().mapToLong(Long::longValue).sum(),
                "chaque réservation n'est comptée qu'une fois, dans un seul statut");

        assertDelta(before.paymentsCaptured(), after.paymentsCaptured(), "TND", 1, "100.000");
        assertDelta(before.paymentsCaptured(), after.paymentsCaptured(), "EUR", 2, "60.000");
        assertDelta(before.refundsIssued(), after.refundsIssued(), "EUR", 2, "14.500");
        assertDelta(before.refundsIssued(), after.refundsIssued(), "TND", 0, "0.000");

        // CANCELLED et DRAFT sont exclus des factures émises ; hors période également.
        assertDelta(before.invoicesIssued(), after.invoicesIssued(), "TND", 1, "100.000");
        assertDelta(before.invoicesIssued(), after.invoicesIssued(), "EUR", 1, "40.000");

        // Limite de période : la veille ne reçoit que la facture datée une seconde avant le début de période.
        var yesterdayAfter = reports.summary(new ReportPeriod(today.minusDays(1), today.minusDays(1)));
        assertEquals(yesterdayBefore.bookingsCreated(), yesterdayAfter.bookingsCreated());
        assertDelta(yesterdayBefore.invoicesIssued(), yesterdayAfter.invoicesIssued(), "TND", 1, "7.000");
        assertDelta(yesterdayBefore.paymentsCaptured(), yesterdayAfter.paymentsCaptured(), "TND", 0, "0.000");

        // Les réservations créées dans ce test restent bien identifiées.
        assertEquals(BookingStatus.PENDING, bookings.findById(pending.booking().id()).orElseThrow().getStatus());
    }

    @Test
    void partialRefundsKeepTheirHistoryAndCannotExceedTheCapturedAmount() {
        var owner = fixtures.createBooking(24);
        fixtures.payInFull(owner.booking().id(), owner.owner());
        var quote = payments.findAll().stream().filter(p -> owner.owner().equals(p.getCustomerId()))
                .findFirst().orElseThrow().getQuote();
        var payment = payments.saveAndFlush(capturedPayment(quote, owner.owner(), "30.000", "EUR", Instant.now()));
        Instant first = Instant.now().minusSeconds(60);
        Instant second = Instant.now().truncatedTo(ChronoUnit.MICROS);

        refundService.record(payment.getId(), new BigDecimal("10.000"), "EUR", first);
        refundService.record(payment.getId(), new BigDecimal("4.500"), "EUR", second);

        var history = refundService.history(payment.getId());
        assertEquals(2, history.size(), "chaque remboursement partiel est conservé");
        assertEquals(0, new BigDecimal("10.000").compareTo(history.get(0).getAmount()));
        assertEquals(0, new BigDecimal("4.500").compareTo(history.get(1).getAmount()));
        var reloaded = payments.findById(payment.getId()).orElseThrow();
        assertEquals(0, new BigDecimal("14.500").compareTo(reloaded.getRefundedAmount()), "cumul des remboursements");
        assertEquals(second, reloaded.getRefundedAt(), "date du dernier remboursement");

        assertThrows(DomainException.class, () -> refundService.record(payment.getId(), new BigDecimal("15.501"), "EUR", second));
        assertThrows(DomainException.class, () -> refundService.record(payment.getId(), BigDecimal.ZERO, "EUR", second));
        assertEquals(2, refundService.history(payment.getId()).size(), "un remboursement rejeté n'est pas enregistré");
    }

    @Test
    void fullRefundAfterPartialRefundReachesTheCapturedAmountAndNothingMoreIsAccepted() {
        var owner = fixtures.createBooking(24);
        fixtures.payInFull(owner.booking().id(), owner.owner());
        var quote = payments.findAll().stream().filter(p -> owner.owner().equals(p.getCustomerId()))
                .findFirst().orElseThrow().getQuote();
        var payment = payments.saveAndFlush(capturedPayment(quote, owner.owner(), "30.000", "EUR", Instant.now()));

        refundService.record(payment.getId(), new BigDecimal("10.000"), "EUR", Instant.now());
        refundService.record(payment.getId(), new BigDecimal("20.000"), "EUR", Instant.now());

        assertEquals(0, new BigDecimal("30.000").compareTo(payments.findById(payment.getId()).orElseThrow().getRefundedAmount()));
        assertThrows(DomainException.class, () -> refundService.record(payment.getId(), new BigDecimal("0.001"), "EUR", Instant.now()));
        assertEquals(2, refundService.history(payment.getId()).size());
    }

    @Test
    void refundRejectsWrongCurrencyAndUncapturedPaymentWithoutHistory() {
        var owner = fixtures.createBooking(24);
        fixtures.payInFull(owner.booking().id(), owner.owner());
        var quote = payments.findAll().stream().filter(p -> owner.owner().equals(p.getCustomerId()))
                .findFirst().orElseThrow().getQuote();
        var captured = payments.saveAndFlush(capturedPayment(quote, owner.owner(), "30.000", "EUR", Instant.now()));
        var pending = payments.saveAndFlush(newPayment(quote, owner.owner(), "30.000", "EUR"));

        assertThrows(DomainException.class, () -> refundService.record(captured.getId(), new BigDecimal("5.000"), "TND", Instant.now()));
        assertThrows(DomainException.class, () -> refundService.record(pending.getId(), new BigDecimal("5.000"), "EUR", Instant.now()));

        assertEquals(0, refundService.history(captured.getId()).size(), "devise incorrecte : aucun remboursement enregistré");
        assertEquals(0, refundService.history(pending.getId()).size(), "paiement non capturé : aucun remboursement enregistré");
        assertEquals(0, BigDecimal.ZERO.compareTo(payments.findById(captured.getId()).orElseThrow().getRefundedAmount()));
    }

    @Test
    void concurrentRefundsOnH2CannotExceedTheCapturedAmount() throws Exception {
        var owner = fixtures.createBooking(24);
        fixtures.payInFull(owner.booking().id(), owner.owner());
        var quote = payments.findAll().stream().filter(p -> owner.owner().equals(p.getCustomerId()))
                .findFirst().orElseThrow().getQuote();
        var payment = payments.saveAndFlush(capturedPayment(quote, owner.owner(), "30.000", "EUR", Instant.now()));

        var start = new java.util.concurrent.CountDownLatch(1);
        var executor = java.util.concurrent.Executors.newFixedThreadPool(2);
        try {
            var tasks = List.of(0, 1).stream().map(i -> (java.util.concurrent.Callable<Boolean>) () -> {
                start.await();
                try {
                    refundService.record(payment.getId(), new BigDecimal("20.000"), "EUR", Instant.now());
                    return true;
                } catch (DomainException e) {
                    return false;
                }
            }).toList();
            var futures = tasks.stream().map(executor::submit).toList();
            start.countDown();
            long succeeded = 0;
            for (var f : futures) {
                if (f.get(30, java.util.concurrent.TimeUnit.SECONDS)) {
                    succeeded++;
                }
            }
            assertEquals(1, succeeded, "un seul des deux remboursements de 20 sur 30 doit réussir");
        } finally {
            executor.shutdownNow();
        }
        assertEquals(1, refundService.history(payment.getId()).size(), "un seul remboursement dans l'historique");
        assertEquals(0, new BigDecimal("20.000").compareTo(payments.findById(payment.getId()).orElseThrow().getRefundedAmount()));
    }

    private PaymentEntity capturedPayment(tn.elitetunisia.quote.QuoteEntity quote, UUID customerId, String amount,
            String currency, Instant capturedAt) {
        var payment = newPayment(quote, customerId, amount, currency);
        payment.transitionTo(PaymentStatus.CAPTURED);
        payment.setCapturedAt(capturedAt);
        return payment;
    }

    private void transition(UUID bookingId, BookingStatus target) {
        BookingEntity booking = bookings.findById(bookingId).orElseThrow();
        booking.transition(target, Instant.now());
        bookings.saveAndFlush(booking);
    }

    private PaymentEntity newPayment(tn.elitetunisia.quote.QuoteEntity quote, UUID customerId, String amount, String currency) {
        return new PaymentEntity(quote, customerId, new BigDecimal(amount), currency, PaymentMethod.CARD,
                "agg-" + UUID.randomUUID());
    }

    private InvoiceEntity invoice(String tag, String total, String currency, Instant issuedAt, InvoiceStatus status) {
        var amount = new BigDecimal(total);
        var invoice = new InvoiceEntity("AGG-" + tag + "-" + UUID.randomUUID().toString().substring(0, 8), null, null,
                UUID.randomUUID(), currency, amount, BigDecimal.ZERO, BigDecimal.ZERO, amount, issuedAt, null);
        invoice.setStatus(status);
        return invoice;
    }

    private static void assertDelta(List<AdminReportService.CurrencyTotal> before, List<AdminReportService.CurrencyTotal> after,
            String currency, long expectedCount, String expectedAmount) {
        var b = find(before, currency);
        var a = find(after, currency);
        assertEquals(expectedCount, a.count() - b.count(), currency + " nombre");
        assertEquals(0, new BigDecimal(expectedAmount).compareTo(a.amount().subtract(b.amount())),
                currency + " montant attendu " + expectedAmount + ", obtenu " + a.amount().subtract(b.amount()));
    }

    private static AdminReportService.CurrencyTotal find(List<AdminReportService.CurrencyTotal> totals, String currency) {
        return totals.stream().filter(t -> t.currency().equals(currency)).findFirst()
                .orElse(new AdminReportService.CurrencyTotal(currency, 0, BigDecimal.ZERO));
    }
}
