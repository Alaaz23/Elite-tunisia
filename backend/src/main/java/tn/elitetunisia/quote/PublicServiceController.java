package tn.elitetunisia.quote;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Catalogue public des services additionnels : uniquement les services actifs, sans donnée interne. */
@RestController
@RequestMapping("/api/services")
public class PublicServiceController {
    private final ConfiguredServiceRepository services;

    public PublicServiceController(ConfiguredServiceRepository services) { this.services = services; }

    @GetMapping
    @Transactional(readOnly = true)
    public List<PublicService> listActive() {
        return services.findByActiveTrueOrderByNameAsc().stream().map(PublicService::from).toList();
    }

    public record PublicService(UUID id, String name, String description, BigDecimal price, String currency) {
        static PublicService from(ConfiguredServiceEntity s) {
            return new PublicService(s.getId(), s.getName(), s.getDescription(), s.getPrice(), s.getCurrency());
        }
    }
}
