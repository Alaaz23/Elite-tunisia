package tn.elitetunisia.payment;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PaymentEventRepository extends JpaRepository<PaymentEventEntity, UUID> {
    List<PaymentEventEntity> findByPayment_IdOrderByCreatedAtAsc(UUID paymentId);
}
