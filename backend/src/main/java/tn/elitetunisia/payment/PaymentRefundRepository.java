package tn.elitetunisia.payment;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PaymentRefundRepository extends JpaRepository<PaymentRefundEntity, UUID> {
    List<PaymentRefundEntity> findByPayment_IdOrderByRefundedAtAsc(UUID paymentId);
}
