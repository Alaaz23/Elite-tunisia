# Rapport final des tests

Date : 2026-11-18. Résultats repris des logs existants du dépôt (dernière exécution de chaque suite). Aucune relance n'a été faite dans cette session, sauf indication contraire.

## Backend (Maven)

| Suite | Commande | Exécutés | Réussis | Échoués | Ignorés | Source |
|---|---|---|---|---|---|---|
| Compilation | `backend\mvnw.cmd -B -ntp clean test-compile` (JDK 21) | - | BUILD SUCCESS | 0 | - | `backend/lot8-compile.log` |
| Unitaires + intégration H2 (dernière suite complète, JDK 21) | `backend\mvnw.cmd -B -ntp test` | 403 | 387 | 0 | 16 | sortie Maven : `Tests run: 403, Failures: 0, Errors: 0, Skipped: 16`, BUILD SUCCESS (log : `backend\target\full-test.log`). Inclut `PublicServiceControllerTest` (1, anonyme : services actifs seulement, sans champ `active`) |
| Cohérence et rollback des remboursements (H2) | `-Dtest=PaymentRefundConsistencyTest,AdminReportAggregationTest,AdminPaymentControllerTest,AdminReportControllerTest` | 18 | 18 | 0 | 0 | BUILD SUCCESS |
| Agrégation et remboursements (`AdminReportAggregationTest`, `AdminReportControllerTest`, `AdminPaymentControllerTest`) | `-Dtest=AdminReportAggregationTest,AdminReportControllerTest,AdminPaymentControllerTest` | 11 | 11 | 0 | 0 | BUILD SUCCESS (défauts corrigés : précision des `Instant` en base, attente de total EUR recalculée) |
| Ciblée sécurité : `AdminReportControllerTest` (5, dont 401 anonyme), `AdminPaymentControllerTest` (4, non-divulgation incluse) | `-Dtest=AdminReportControllerTest,AdminPaymentControllerTest` | 9 | 9 | 0 | 0 | BUILD SUCCESS |
| Failsafe (IT) | `mvn verify` | 76 | 76 | 0 | 0 | `backend/target/failsafe-reports` (rapport du blocage E2E) |

Tests ignorés (non comptés comme réussis) : `InvoicePostgresIntegrationTests` (2), `PaymentPostgresIntegrationTests` (5), `BookingEngineTests` (1), `QuoteEngineTests` (1). Ils exigent `ELITE_POSTGRES_TEST=true`.

## PostgreSQL réel

| Test | Statut |
|---|---|
| Tests PostgreSQL réels (`*PostgresTest`, `*PostgresIT`) | NON EXÉCUTÉS (variables `ELITE_A4_PG_*` non fournies à la session) |
| Flyway sur base vierge | NON EXÉCUTÉ |
| Migration avec données existantes | NON EXÉCUTÉ |
| Contraintes, verrous, idempotence, concurrence, réconciliation, outbox | NON EXÉCUTÉS sur PostgreSQL réel |

Le cluster `127.0.0.1:15432` (PostgreSQL 18.3) est joignable. Le blocage est un droit de création de base (`et_e2e_db`) à faire par un administrateur. Aucune base n'a été créée ni modifiée.

## Frontend (Angular)

| Suite | Commande | Exécutés | Réussis | Échoués | Source |
|---|---|---|---|---|---|
| Tests unitaires (Node 22, Vitest) | `ng test --watch=false` | 131 | 131 | 0 | 24 fichiers Vitest, 0 ignoré ; sortie : `Test Files 24 passed (24)`, `Tests 131 passed (131)` (dont page publique `/services` : 4, catalogue API : 5) |
| Build production Angular | `ng build --configuration production` | — | — | 0 | Build OK, exit 0 ; avertissements existants (budget `home.component`, `jsbi`) |
| Tests backend ciblés rapports/paiements | `mvnw.cmd test -Dtest=AdminReportControllerTest,AdminPaymentControllerTest` | 7 | 7 | 0 | BUILD SUCCESS |
| Build de production | `ng build --configuration production` | - | OK (code 0) | 0 | Avertissement de budget non bloquant sur `home.component` (préexistant) |

## End-to-end (Playwright)

| Scénario | Statut |
|---|---|
| Inscription et connexion | NON EXÉCUTÉ |
| Consultation des véhicules | NON EXÉCUTÉ |
| Vérification des disponibilités | NON EXÉCUTÉ |
| Réservation | NON EXÉCUTÉ |
| Paiement et confirmation | NON EXÉCUTÉ |
| Gestion administrative | NON EXÉCUTÉ |
| Facturation | NON EXÉCUTÉ |
| Annulation et remboursement | NON EXÉCUTÉ |

Cause : `et_e2e_db` absente (`files\e2e-run2.log`, exit 1 : `database "et_e2e_db" does not exist`).

## Synthèse

- Réussis : 387 (backend H2, 403 exécutés, 16 PostgreSQL ignorés) + 131 (Angular, dernière exécution) = 518
- Cohérence des remboursements (`PaymentRefundConsistencyTest`, H2) : caches `refunded_amount`/`refunded_at` égaux à la somme et à la date max de `payment_refunds` quel que soit l'ordre d'enregistrement ; vue admin cohérente ; échec après `record` (avant commit) : ni ligne d'historique ni mise à jour du paiement ne subsistent ; remboursement refusé sans état partiel. Validation H2 uniquement, non PostgreSQL.
- Remboursements (H2 uniquement) : `AdminReportAggregationTest` ajoute remboursement total après partiel, dépassement refusé, devise incorrecte, paiement non capturé, et deux remboursements concurrents (un seul réussit). La concurrence est testée sur H2 : elle ne vaut PAS validation PostgreSQL. Un défaut a été trouvé et corrigé : le verrou était posé après la lecture, il est désormais pris au chargement (`PaymentRefundService`).
- Non couvert : test d'échec transactionnel forcé (aucun point d'injection dans le service) ; aucun appelant de production de `PaymentRefundService`.
- Agrégation : `AdminReportAggregationTest` couvre statuts de réservations multiples, TND et EUR, paiements capturés et non capturés, remboursements partiels multiples sur un même paiement (table `payment_refunds`), factures ISSUED/PAID/CANCELLED/DRAFT (CANCELLED et DRAFT exclues des factures émises), bornes de période (début inclus, fin exclue, jour précédent) ; contrôle par deltas car la base H2 de test est partagée. Test dédié : historique conservé et dépassement du montant capturé refusé. Limites connues : V35 non appliquée (table `payment_refunds` créée par Hibernate en H2 uniquement) ; politique de remboursement D3 ouverte.
- Échoués : 0
- Ignorés : 16 (backend, tests PostgreSQL réels non activés ; à ne pas compter comme réussis)
- Tous les tests backend tournent sur H2 (profil test), pas sur PostgreSQL réel.
- Note : le rapport précédent indiquait « Failsafe 76/76 » et « 258 tests » ; ces chiffres provenaient d'anciens logs et sont remplacés ci-dessus.
- Prérequis d'environnement : `JAVA_HOME` doit pointer sur un JDK 21 (sinon le enforcer échoue) ; Angular exige Node 22+ (Node 18 présent dans le PATH).
- Non exécutés : tests PostgreSQL réels, Flyway vierge, E2E complets, sauvegarde/restauration
