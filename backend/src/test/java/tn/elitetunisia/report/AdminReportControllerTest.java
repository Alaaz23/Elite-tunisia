package tn.elitetunisia.report;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.util.ArrayList;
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
import tn.elitetunisia.common.exception.DomainException;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AdminReportControllerTest {
    static {
        PostgresTestHelper.configurePostgresIfRequested();
    }

    @Autowired MockMvc mvc;

    private static final String SUMMARY = "/api/admin/reports/summary?from=2025-01-01&to=2025-01-31";

    @Test
    void periodIsRejectedWhenReversedOrTooLong() {
        assertEquals("INVALID_REPORT_PERIOD", assertThrows(DomainException.class,
                () -> new ReportPeriod(LocalDate.of(2025, 2, 1), LocalDate.of(2025, 1, 1))).getCode());
        assertEquals("INVALID_REPORT_PERIOD", assertThrows(DomainException.class,
                () -> new ReportPeriod(LocalDate.of(2024, 1, 1), LocalDate.of(2025, 1, 1))).getCode());
        assertEquals("INVALID_REPORT_PERIOD", assertThrows(DomainException.class,
                () -> new ReportPeriod(null, LocalDate.of(2025, 1, 1))).getCode());
    }

    @Test
    void staffWithReportsReadGetsAnAggregateSummary() throws Exception {
        mvc.perform(get(SUMMARY).with(admin("reports:read")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.bookingsCreated").value(0))
                .andExpect(jsonPath("$.bookingsByStatus.PENDING").value(0))
                .andExpect(jsonPath("$.paymentsCaptured").isArray());
    }

    @Test
    void invalidPeriodIsABadRequestWithDomainCode() throws Exception {
        mvc.perform(get("/api/admin/reports/summary?from=2025-02-01&to=2025-01-01").with(admin("reports:read")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_REPORT_PERIOD"));
    }

    @Test
    void summaryRequiresReportsReadAndAdminAccess() throws Exception {
        mvc.perform(get(SUMMARY).with(admin("payments:read"))).andExpect(status().isForbidden());
        mvc.perform(get(SUMMARY).with(SecurityMockMvcRequestPostProcessors.user("customer@example.test")
                .authorities(new SimpleGrantedAuthority("ROLE_CUSTOMER")))).andExpect(status().isForbidden());
    }

    @Test
    void anonymousSummaryRequestIsRejected() throws Exception {
        mvc.perform(get(SUMMARY)).andExpect(status().isUnauthorized());
    }

    private static RequestPostProcessor admin(String... authorities) {
        var granted = new ArrayList<SimpleGrantedAuthority>();
        granted.add(new SimpleGrantedAuthority("admin:access"));
        for (String a : authorities) granted.add(new SimpleGrantedAuthority(a));
        return SecurityMockMvcRequestPostProcessors.user("report-admin@example.test").authorities(granted);
    }
}
