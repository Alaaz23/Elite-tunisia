package tn.elitetunisia.payment;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import tn.elitetunisia.PostgresTestHelper;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AdminPaymentControllerTest {
    static {
        PostgresTestHelper.configurePostgresIfRequested();
    }

    @Autowired MockMvc mvc;

    @Test
    void paymentListIsPagedAndReadOnlyForStaffWithPaymentsRead() throws Exception {
        mvc.perform(get("/api/admin/payments").with(admin("payments:read")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray())
                .andExpect(jsonPath("$.size").value(20));
        mvc.perform(get("/api/admin/payments?sort=idempotencyKey").with(admin("payments:read")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void paymentResponsesDoNotDiscloseIdempotencyKeyOrProviderPayloads() throws Exception {
        var body = mvc.perform(get("/api/admin/payments").with(admin("payments:read")))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        org.assertj.core.api.Assertions.assertThat(body)
                .doesNotContainIgnoringCase("idempotency")
                .doesNotContainIgnoringCase("rawPayload")
                .doesNotContainIgnoringCase("providerPayload")
                .doesNotContainIgnoringCase("passwordHash")
                .doesNotContainIgnoringCase("transactionRef")
                .doesNotContainIgnoringCase("token");
    }

    @Test
    void unknownPaymentIsNotFoundWithDomainCode() throws Exception {
        mvc.perform(get("/api/admin/payments/" + UUID.randomUUID()).with(admin("payments:read")))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("PAYMENT_NOT_FOUND"));
    }

    @Test
    void paymentEndpointsRequirePaymentsReadAndAdminAccess() throws Exception {
        for (String path : new String[] { "/api/admin/payments", "/api/admin/payments/" + UUID.randomUUID() }) {
            mvc.perform(get(path).with(admin("invoices:read"))).andExpect(status().isForbidden());
            mvc.perform(get(path).with(SecurityMockMvcRequestPostProcessors.user("customer@example.test")
                    .authorities(new SimpleGrantedAuthority("ROLE_CUSTOMER")))).andExpect(status().isForbidden());
        }
    }

    private static RequestPostProcessor admin(String... authorities) {
        var granted = new java.util.ArrayList<SimpleGrantedAuthority>();
        granted.add(new SimpleGrantedAuthority("admin:access"));
        for (String a : authorities) granted.add(new SimpleGrantedAuthority(a));
        return SecurityMockMvcRequestPostProcessors.user("payment-admin@example.test").authorities(granted);
    }
}
