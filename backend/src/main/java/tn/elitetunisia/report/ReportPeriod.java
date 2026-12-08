package tn.elitetunisia.report;

import java.time.LocalDate;
import java.time.Instant;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import tn.elitetunisia.common.exception.DomainException;

/**
 * Période de reporting en jours civils (fuseau Africa/Tunis, bornes incluses).
 * Plage bornée à 366 jours pour éviter les agrégations non maîtrisées.
 */
public record ReportPeriod(LocalDate from, LocalDate to) {
    public static final ZoneId ZONE = ZoneId.of("Africa/Tunis");
    static final long MAX_DAYS = 366;

    public ReportPeriod {
        if (from == null || to == null || to.isBefore(from) || ChronoUnit.DAYS.between(from, to) >= MAX_DAYS) {
            throw DomainException.invalid("INVALID_REPORT_PERIOD");
        }
    }

    public Instant start() {
        return from.atStartOfDay(ZONE).toInstant();
    }

    public Instant endExclusive() {
        return to.plusDays(1).atStartOfDay(ZONE).toInstant();
    }
}
