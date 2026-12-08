package tn.elitetunisia.payment;

import java.time.Instant;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tn.elitetunisia.catalogue.dto.PagedResponse;
import tn.elitetunisia.common.web.AdminPageRequest;

@RestController
@RequestMapping("/api/admin/payments")
@PreAuthorize("hasAuthority('payments:read')")
public class AdminPaymentController {
    private static final Set<String> SORTABLE = Set.of("createdAt", "amount", "status", "currency");
    private final AdminPaymentService service;

    public AdminPaymentController(AdminPaymentService service) {
        this.service = service;
    }

    @GetMapping
    public PagedResponse<AdminPaymentService.PaymentView> list(
            @RequestParam(required = false) PaymentStatus status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to,
            Pageable pageable) {
        Page<AdminPaymentService.PaymentView> page = service.search(status, from, to,
                AdminPageRequest.of(pageable, SORTABLE, "createdAt"));
        return new PagedResponse<>(page.getContent(), page.getNumber(), page.getSize(), page.getTotalElements(),
                page.getTotalPages(), page.isFirst(), page.isLast());
    }

    @GetMapping("/{id}")
    public AdminPaymentService.PaymentDetailView get(@PathVariable UUID id) {
        return service.get(id);
    }
}
