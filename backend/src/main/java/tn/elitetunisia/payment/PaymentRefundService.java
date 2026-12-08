package tn.elitetunisia.payment;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.elitetunisia.common.exception.DomainException;

/**
 * Enregistre les remboursements sans en déduire les règles métier (D3 : politique d'annulation et de remboursement ouverte).
 * Seuls les invariants techniques sont vérifiés : montant positif, devise identique au paiement, cumul borné par le montant capturé.
 */
@Service
public class PaymentRefundService {
    private final PaymentRepository payments;
    private final PaymentRefundRepository refunds;
    private final EntityManager entityManager;

    public PaymentRefundService(PaymentRepository payments, PaymentRefundRepository refunds, EntityManager entityManager) {
        this.payments = payments;
        this.refunds = refunds;
        this.entityManager = entityManager;
    }

    @Transactional
    public PaymentRefundEntity record(UUID paymentId, BigDecimal amount, String currency, Instant refundedAt) {
        // Chargement verrouillé dès la lecture : un second remboursement concurrent attend le commit du premier et relit le cumul à jour.
        var payment = entityManager.find(PaymentEntity.class, paymentId, LockModeType.PESSIMISTIC_WRITE);
        if (payment == null) {
            throw DomainException.notFound("PAYMENT_NOT_FOUND");
        }
        if (amount == null || amount.signum() <= 0 || amount.scale() > 3) {
            throw DomainException.invalid("REFUND_AMOUNT_INVALID");
        }
        if (payment.getStatus() != PaymentStatus.CAPTURED && payment.getStatus() != PaymentStatus.REFUNDED) {
            throw DomainException.conflict("PAYMENT_NOT_REFUNDABLE");
        }
        if (!payment.getCurrency().equals(currency)) {
            throw DomainException.invalid("REFUND_CURRENCY_MISMATCH");
        }
        BigDecimal alreadyRefunded = payment.getRefundedAmount();
        if (alreadyRefunded.add(amount).compareTo(payment.getAmount()) > 0) {
            throw DomainException.invalid("REFUND_EXCEEDS_PAYMENT");
        }
        var refund = new PaymentRefundEntity(payment, amount, payment.getCurrency(), refundedAt);
        refunds.saveAndFlush(refund);
        payment.setRefundedAmount(alreadyRefunded.add(amount));
        if (payment.getRefundedAt() == null || refundedAt.isAfter(payment.getRefundedAt())) {
            payment.setRefundedAt(refundedAt);
        }
        return refund;
    }


    @Transactional(readOnly = true)
    public List<PaymentRefundEntity> history(UUID paymentId) {
        return refunds.findByPayment_IdOrderByRefundedAtAsc(paymentId);
    }
}
