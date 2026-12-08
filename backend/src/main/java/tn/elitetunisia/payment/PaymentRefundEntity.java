package tn.elitetunisia.payment;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import jakarta.persistence.*;

/** Un remboursement enregistré (partiel ou total) sur un paiement. Les lignes ne sont jamais modifiées ni supprimées. */
@Entity
@Table(name = "payment_refunds")
public class PaymentRefundEntity {
    @Id private UUID id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "payment_id") private PaymentEntity payment;
    @Column(nullable = false, precision = 12, scale = 3) private BigDecimal amount;
    @Column(nullable = false, length = 3) private String currency;
    @Column(name = "refunded_at", nullable = false) private Instant refundedAt;

    protected PaymentRefundEntity() {}

    PaymentRefundEntity(PaymentEntity payment, BigDecimal amount, String currency, Instant refundedAt) {
        this.id = UUID.randomUUID();
        this.payment = payment;
        this.amount = amount;
        this.currency = currency;
        this.refundedAt = refundedAt;
    }

    public UUID getId() { return id; }
    public PaymentEntity getPayment() { return payment; }
    public BigDecimal getAmount() { return amount; }
    public String getCurrency() { return currency; }
    public Instant getRefundedAt() { return refundedAt; }
}
