package tn.elitetunisia.invoice;

import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import tn.elitetunisia.catalogue.dto.PagedResponse;
import tn.elitetunisia.common.web.AdminPageRequest;

@RestController
@RequestMapping("/api/admin/invoices")
@PreAuthorize("hasAuthority('invoices:read')")
public class AdminInvoiceController {
    private static final Set<String> SORTABLE = Set.of("reference", "totalAmount", "currency", "issuedAt");
    private final InvoiceService service; private final InvoiceDocumentService docs;
    public AdminInvoiceController(InvoiceService service, InvoiceDocumentService docs) { this.service = service; this.docs = docs; }
    @GetMapping public PagedResponse<InvoiceAdminSummary> list(Pageable pageable) {
        Page<InvoiceAdminSummary> page = service.adminList(AdminPageRequest.of(pageable, SORTABLE, "issuedAt")).map(InvoiceAdminSummary::from);
        return new PagedResponse<>(page.getContent(), page.getNumber(), page.getSize(), page.getTotalElements(),
                page.getTotalPages(), page.isFirst(), page.isLast());
    }
    @GetMapping("/{id}") public InvoiceAdminDetail get(@PathVariable UUID id) { return InvoiceAdminDetail.from(service.adminGet(id)); }

    @GetMapping("/{id}/events")
    public java.util.List<InvoiceEvent> events(@PathVariable UUID id) {
        return service.adminEvents(id).stream().map(InvoiceEvent::from).toList();
    }

    @GetMapping("/{id}/pdf")
    public org.springframework.http.ResponseEntity<byte[]> pdf(@PathVariable UUID id) {
        var bytes = docs.generatePdf(id);
        var headers = new org.springframework.http.HttpHeaders();
        headers.setContentType(org.springframework.http.MediaType.APPLICATION_PDF);
        String filename = "invoice_" + id.toString() + ".pdf";
        headers.setContentDispositionFormData("inline", filename);
        return org.springframework.http.ResponseEntity.ok().headers(headers).body(bytes);
    }

    public record InvoiceAdminSummary(UUID id, String reference, java.math.BigDecimal totalAmount, String currency, InvoiceStatus status, java.time.Instant issuedAt) { public static InvoiceAdminSummary from(InvoiceEntity e) { return new InvoiceAdminSummary(e.getId(), e.getReference(), e.getTotalAmount(), e.getCurrency(), e.getStatus(), e.getIssuedAt()); } }
    public record InvoiceEvent(UUID id, String action, String message, java.time.Instant createdAt) { public static InvoiceEvent from(InvoiceEventEntity e) { return new InvoiceEvent(e.getId(), e.getAction(), e.getMessage(), e.getCreatedAt()); } }
    public static class InvoiceAdminDetail { public UUID id; public String reference; public java.math.BigDecimal totalAmount; public String currency; public InvoiceStatus status; public java.time.Instant issuedAt; public java.time.Instant dueAt; public java.util.List<?> lines; public static InvoiceAdminDetail from(InvoiceEntity e) { var d = new InvoiceAdminDetail(); d.id = e.getId(); d.reference = e.getReference(); d.totalAmount = e.getTotalAmount(); d.currency = e.getCurrency(); d.status = e.getStatus(); d.issuedAt = e.getIssuedAt(); d.dueAt = e.getDueAt(); d.lines = e.getLines().stream().map(l -> java.util.Map.of("id", l.getId(), "type", l.getType(), "description", l.getDescription(), "quantity", l.getQuantity(), "unitPrice", l.getUnitPrice(), "amount", l.getAmount(), "position", l.getPosition(), "metadata", l.getMetadata())).toList(); return d; } }
}
