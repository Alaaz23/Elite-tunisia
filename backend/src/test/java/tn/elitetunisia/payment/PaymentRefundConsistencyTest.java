package tn.elitetunisia.payment;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tn.elitetunisia.PostgresTestHelper;
import tn.elitetunisia.TestFixtures;
import tn.elitetunisia.common.exception.DomainException;
import tn.elitetunisia.quote.QuoteEntity;

/**
 * Cohérence entre l'historique payment_refunds et les caches payments.refunded_amount / refunded_at.
 * Les caches ne doivent jamais diverger de la somme et de la dernière date de l'historique.
 */
@SpringBootTest
@ActiveProfiles("test")
class PaymentRefundConsistencyTest {
    static {
        PostgresTestHelper.configurePostgresIfRequested();
    }

    @Autowired PaymentRefundService refundService;
    @Autowired AdminPaymentService adminPayments;
    @Autowired PaymentRepository payments;
    @Autowired TestFixtures fixtures;
    @Autowired PlatformTransactionManager transactionManager;

    @Test
    void cachedRefundTotalsMatchTheHistoryEvenWhenRecordedOutOfOrder() {
        var payment = capturedPayment("100.000");
        Instant later = Instant.now().plusSeconds(3600).truncatedTo(ChronoUnit.MICROS);
        Instant earlier = Instant.now().minusSeconds(3600).truncatedTo(ChronoUnit.MICROS);

        refundService.record(payment.getId(), new BigDecimal("12.500"), "EUR", later);
        refundService.record(payment.getId(), new BigDecimal("7.250"), "EUR", earlier);

        assertConsistent(payment.getId(), new BigDecimal("19.750"), later);
    }

    @Test
    void adminPaymentDetailShowsTheSameTotalsAsTheHistory() {
        var payment = capturedPayment("50.000");
        Instant at = Instant.now().truncatedTo(ChronoUnit.MICROS);
        refundService.record(payment.getId(), new BigDecimal("10.000"), "EUR", at);

        var view = adminPayments.get(payment.getId()).payment();

        assertEquals(0, new BigDecimal("10.000").compareTo(view.refundedAmount()));
        assertEquals(at, view.refundedAt());
    }

    @Test
    void failureAfterRecordingRollsBackTheHistoryAndTheCachedTotals() {
        var payment = capturedPayment("40.000");
        refundService.record(payment.getId(), new BigDecimal("5.000"), "EUR", Instant.now().truncatedTo(ChronoUnit.MICROS));
        var before = payments.findById(payment.getId()).orElseThrow();
        var beforeAmount = before.getRefundedAmount();
        var beforeAt = before.getRefundedAt();

        // Échec métier survenant après l'insertion du remboursement, dans la même transaction englobante.
        var template = new TransactionTemplate(transactionManager);
        assertThrows(IllegalStateException.class, () -> template.executeWithoutResult(status -> {
            refundService.record(payment.getId(), new BigDecimal("10.000"), "EUR", Instant.now());
            throw new IllegalStateException("échec simulé après enregistrement");
        }));

        assertEquals(1, refundService.history(payment.getId()).size(), "aucune ligne d'historique partielle");
        var after = payments.findById(payment.getId()).orElseThrow();
        assertEquals(0, beforeAmount.compareTo(after.getRefundedAmount()), "cache du montant inchangé");
        assertEquals(beforeAt, after.getRefundedAt(), "cache de la date inchangé");
    }

    @Test
    void refusedRefundLeavesNoPartialState() {
        var payment = capturedPayment("20.000");
        refundService.record(payment.getId(), new BigDecimal("15.000"), "EUR", Instant.now());

        assertThrows(DomainException.class,
                () -> refundService.record(payment.getId(), new BigDecimal("6.000"), "EUR", Instant.now()));

        assertEquals(1, refundService.history(payment.getId()).size());
        assertEquals(0, new BigDecimal("15.000").compareTo(payments.findById(payment.getId()).orElseThrow().getRefundedAmount()));
    }

    private void assertConsistent(UUID paymentId, BigDecimal expectedTotal, Instant expectedLastDate) {
        var history = refundService.history(paymentId);
        BigDecimal sum = history.stream().map(PaymentRefundEntity::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
        Instant lastDate = history.stream().map(PaymentRefundEntity::getRefundedAt).max(Instant::compareTo).orElseThrow();
        var cached = payments.findById(paymentId).orElseThrow();

        assertEquals(0, expectedTotal.compareTo(sum), "somme de l'historique");
        assertEquals(0, sum.compareTo(cached.getRefundedAmount()), "cache = somme de l'historique");
        assertEquals(lastDate, cached.getRefundedAt(), "cache = dernière date de l'historique");
        assertEquals(expectedLastDate, lastDate);
    }

    private PaymentEntity capturedPayment(String amount) {
        var owner = fixtures.createBooking(24);
        fixtures.payInFull(owner.booking().id(), owner.owner());
        QuoteEntity quote = payments.findAll().stream().filter(p -> owner.owner().equals(p.getCustomerId()))
                .findFirst().orElseThrow().getQuote();
        var payment = new PaymentEntity(quote, owner.owner(), new BigDecimal(amount), "EUR", PaymentMethod.CARD,
                "cons-" + UUID.randomUUID());
        payment.transitionTo(PaymentStatus.CAPTURED);
        payment.setCapturedAt(Instant.now());
        return payments.saveAndFlush(payment);
    }
}
