package tn.elitetunisia.quote;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import tn.elitetunisia.PostgresTestHelper;

/** Catalogue public : anonyme, services actifs uniquement, aucune clé interne exposée. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PublicServiceControllerTest {
    static {
        PostgresTestHelper.configurePostgresIfRequested();
    }

    @Autowired ConfiguredServiceRepository repository;
    @Autowired MockMvc mvc;

    @Test
    void anonymousCallReturnsOnlyActiveServicesWithoutInternalFields() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String activeName = "Public active " + suffix;
        String inactiveName = "Public inactive " + suffix;
        repository.saveAndFlush(new ConfiguredServiceEntity(activeName, "Siège enfant", new BigDecimal("12.500"), "TND"));
        var inactive = repository.saveAndFlush(new ConfiguredServiceEntity(inactiveName, "Désactivé", new BigDecimal("9.000"), "TND"));
        inactive.setActive(false);
        repository.saveAndFlush(inactive);

        MvcResult result = mvc.perform(get("/api/services"))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith("application/json"))
                .andReturn();
        String body = result.getResponse().getContentAsString();

        assertTrue(body.contains(activeName), body);
        assertFalse(body.contains(inactiveName), body);
        assertFalse(body.contains("\"active\""), "le champ interne active ne doit pas être exposé publiquement : " + body);
    }
}
