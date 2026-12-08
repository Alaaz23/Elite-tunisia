package tn.elitetunisia.payment;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.elitetunisia.common.exception.DomainException;

@Service
public class AdminPaymentService {
    private final PaymentRepository payments;
    private final PaymentEventRepository events;

    public AdminPaymentService(PaymentRepository payments, PaymentEventRepository events) {
        this.payments = payments;
        this.events = events;
    }

    @Transactional(readOnly = true)
    public Page<PaymentView> search(PaymentStatus status, Instant from, Instant to, Pageable pageable) {
        return payments.searchForAdmin(status, from, to, pageable).map(PaymentView::summary);
    }

    @Transactional(readOnly = true)
    public PaymentDetailView get(UUID id) {
        var payment = payments.findById(id).orElseThrow(() -> DomainException.notFound("PAYMENT_NOT_FOUND"));
        List<EventView> history = events.findByPayment_IdOrderByCreatedAtAsc(id).stream()
                .map(e -> new EventView(e.getAction(), e.getMessage(), e.getCreatedAt())).toList();
        return new PaymentDetailView(PaymentView.summary(payment), history);
    }

    public record PaymentView(UUID id, UUID bookingId, UUID customerId, BigDecimal amount, String currency,
            PaymentMethod method, PaymentStatus status, Instant createdAt,
            Instant capturedAt, Instant refundedAt, BigDecimal refundedAmount) {
        static PaymentView summary(PaymentEntity p) {
            return new PaymentView(p.getId(), p.getBooking() == null ? null : p.getBooking().getId(),
                    p.getCustomerId(), p.getAmount(), p.getCurrency(), p.getMethod(), p.getStatus(),
                    p.getCreatedAt(), p.getCapturedAt(), p.getRefundedAt(), p.getRefundedAmount());
        }
    }

    public record EventView(String action, String message, Instant createdAt) { }

    public record PaymentDetailView(PaymentView payment, List<EventView> events) { }
}
