# ELITE TUNISIA — Progression

## Dernière continuation — 30 novembre 2026

État courant et liste exhaustive des fichiers : [FINALIZATION_REPORT.md](FINALIZATION_REPORT.md).
Les chiffres et blocages des sections suivantes sont historiques.

- Départ refusé pour un véhicule non AVAILABLE, avec tests unitaires et PostgreSQL.
- Garanties : réponses obsolètes ignorées et erreurs distinctes des états vides.
  Réservation : lieux blancs refusés avant appel API ; pagination vidée sur erreur.
- E2E : prérequis de secret explicite, script compatible SecureString/environnement,
  sans arrêt d'un backend préexistant ; trois tests de configuration réussis.
- Backend : 405 exécutés, 16 ignorés, aucun échec. PostgreSQL ciblé : 5 réussis.
  Angular : 177 réussis. Build réussi.
- Sauvegarde/restauration réelles : SHA-256 valide, V36, 47 tables,
  données et séquences identiques. Correction des noms de base à casse mixte.
- npm complet : 0 vulnérabilité. OSV Maven : 162 coordonnées, aucune alerte.
  OWASP/NVD reste incomplet faute de base locale.
- Aucune base existante réinitialisée, migration modifiée ou suppression de base.
  Cluster temporaire arrêté proprement.

Reprise : credentials admin E2E, prestataire réel de paiement, autorisation de
nettoyage des bases temporaires legacy, décisions métier, environnement Docker/HTTPS.

## Travaux terminés (cette session)
- Page publique `/services` : endpoint anonyme `GET /api/services` (services actifs uniquement, sans champ `active`), autorisé dans `SecurityConfig`. Composant `features/services/public-services.component.ts` avec chargement, erreur, liste vide et liste.
- Remplacement du placeholder `/services` dans `app.routes.ts`.

## Fichiers modifiés / créés
- Créés : `backend/.../quote/PublicServiceController.java`, `backend/src/test/.../quote/PublicServiceControllerTest.java`, `frontend/src/app/features/services/public-services.component.ts` et `.spec.ts`.
- Modifiés : `backend/.../quote/ConfiguredServiceRepository.java`, `backend/.../common/config/SecurityConfig.java`, `frontend/src/app/core/services/service-catalogue-api.service.ts`, `frontend/src/app/app.routes.ts`, `FINAL_TEST_REPORT.md`, `FINAL_PROJECT_AUDIT.md`, `REMAINING_BLOCKERS.md`.

## Résultats
- Backend H2 (`mvnw.cmd -B -ntp test`) : 403 exécutés, 0 échec, 0 erreur, 16 ignorés (PostgreSQL non activé). BUILD SUCCESS.
- Angular (`ng test --watch=false`, Node 22) : 133/133 passés, 25 fichiers (lot pages publiques). Build production : exit 0.
- Build production Angular (`ng build --configuration production`, Node 22) : exit 0.
- PostgreSQL réel : non exécuté (cluster 15432 arrêté, variables `ELITE_A4_PG_*` absentes, base `et_e2e_db` absente).
- E2E : non exécutés (dépendent de PostgreSQL et de `et_e2e_db`).
- V34 et V35 : NON APPLIQUÉES.

## Environnement
- Le Node du PATH est v18 (refusé par Angular CLI). Les commandes Angular passent par `npx -y -p node@22 node node_modules/@angular/cli/bin/ng.js ...`.

## Lot 3 — Facturation admin (en cours)
- Modifié : `AdminInvoiceController` (statut, date d'émission, échéance, endpoint `GET /api/admin/invoices/{id}/events`), `InvoiceService.adminEvents`, `InvoiceEventRepository`, `invoice-api.service.ts`, `admin-invoices.component.ts`.
- Tests exécutés : `InvoiceAccessControlTest` 7/7 OK (backend, H2) ; `admin-invoices.component.spec.ts` + `invoice-api.service.spec.ts` 8/8 OK ; build Angular production OK.
- Non relancés : suites complètes (403 backend, 133 Angular).
- Non validé : PostgreSQL réel et E2E (bloqués, voir REMAINING_BLOCKERS.md).
- Prochaine tâche : réservations (cycle de vie, conflits), puis véhicules/partenaires, administration.

## Lot C — Véhicules, maintenance et partenaires (vérifié)
- Vérifié sans modification : suppression physique refusée si historique (`VEHICLE_HAS_BOOKINGS`, `VEHICLE_HAS_PARTNER_HISTORY`), conflits maintenance/réservations (`VEHICLE_HAS_ACTIVE_BOOKING`), distinction UNAVAILABLE / ARCHIVED.
- Ajouté : journal des périodes de maintenance (`VehicleMaintenancePeriodEntity`, `VehicleMaintenancePeriodRepository`, `VehicleService.trackMaintenance`, refus `VEHICLE_HAS_MAINTENANCE_HISTORY`), migration `database/migrations/V36__vehicle_maintenance_periods.sql` NON appliquée.
- Hypothèse à signaler : aucun motif de maintenance n'est saisi (pas de changement de contrat API).
- Tests exécutés (H2, pas PostgreSQL) : `VehicleLifecycleProtectionTest` 17/17, `VehicleImageUrlValidationTest` 12/12, `CataloguePublicMockMvcTest` 7/7 : 36 OK, BUILD SUCCESS.
- Non validé : V36 sur PostgreSQL réel (en attente d'autorisation et d'un environnement jetable).
- Prochaine tâche : lot G (location, départ, retour, facturation finale).

## Lot G — Départ et retour (facturation backend vérifiée)
- Vérifié : règle des 24 h commencées (`RentalPricingService`, couverte par `RentalPricingBoundaryTest`), facture principale enfilée dans la transaction du retour (outbox).
- Ajouté : test `InvoiceServiceUnitTest.returnChargeInvoiceHasNoQuoteAndSingleReturnChargeLine` (facture de frais de retour sans devis, ligne `RETURN_CHARGE`).
- Tests H2 : `InvoiceServiceUnitTest` 3/3, `InvoiceAccessControlTest` 7/7, `RentalPricingBoundaryTest` 2/2, BUILD SUCCESS.
- Reste : affichage frontend des factures de retour (non vérifié), lots H, I, J, A, B, E, F.

- Vérifié : contrats pickup/return entre `AdminBookingOperationsController`, `booking-api.service.ts` et `booking-detail.component.ts` (aucun écart).
- Corrigé : un retour endommagé passe le véhicule en MAINTENANCE sans ouvrir de période de maintenance. `BookingOperationService.recordReturn` ouvre maintenant la période (si le véhicule n'est pas déjà en MAINTENANCE). Test ajouté dans `BookingOperationServiceTest` (2 nouveaux tests).
- Tests exécutés (H2) : `BookingOperationServiceTest` 12, `AdminBookingOperationsControllerMockMvcTest` 2, `BookingServiceIdempotenceTest` 1, `BookingServiceUnitLogicTest` 2, `VehicleLifecycleProtectionTest` 17 : 34 OK, BUILD SUCCESS.
- Migrations V36 : `MigrationWithExistingDataIT.LATEST` (26 → 36) et `PartnerMigrationPostgresTest` (26 → 36 migrations réussies) mis à jour. Tests PostgreSQL gated (`ELITE_POSTGRES_TEST`), non exécutés. Compilation des tests OK.
- Non fait : facturation finale après retour (règle des 24 h commencées, affichage frontend des factures), lots H, I, J, vérifications A, B, E, F.

## Lot admin, intégration et migrations (session courante)

- Écrans admin audités (clients, partenaires, factures, paiements, utilisateurs) : la liste restait affichée après une erreur de chargement. Corrigé dans `admin-payments`, `admin-invoices`, `admin-customers` (liste vidée, `apiErrorMessage`, état vide gardé par `!error()`) et `admin-users` (message backend affiché : `error instanceof Error` ne matche jamais un `HttpErrorResponse`).
- Tests ajoutés : `admin-users.component.spec.ts` (message d'erreur backend), `admin-payments.component.spec.ts` (lignes retirées après un filtre en échec).
- Partenaires : la liste est vidée sur erreur de chargement (`admin-partners.component.ts`), couverte par `admin-partners.component.spec.ts`.
- Tests exécutés : specs admin Angular 25/25 OK (6 fichiers) ; dashboard et reports 7/7 OK (avant les autres correctifs).
- Build Angular production : `ng build --configuration production` exit 0. Avertissements existants : budget de styles de `home.component` dépassé de 2,36 kB, dépendance CJS `jsbi` (`@js-temporal/polyfill`).
- Sécurité : `SecurityConfig` relu. Les GET publics catalogue (`/api/categories/**`, `/api/files/**`) sont intentionnels. CSP en Report-Only (décision antérieure). Aucun changement.
- Migrations : `backend/pom.xml` exclut `db/migration/**` des ressources et copie seulement `database/migrations`. Le V11 de `backend/src/main/resources/db/migration/` (différent de la version canonique) et les trois `_DISABLED_V4/V5/V6` ne sont jamais packagés. Aucun fichier supprimé ; à décider avec autorisation.
- Non relancé : backend complet (403 déjà validés, aucun code backend modifié dans cette session), PostgreSQL réel (cluster 15432 arrêté, variables absentes), E2E.

### Reprise (lot H/I/J, dernière session)
- Lot H : dashboard admin avec raccourcis de période, graphique en barres des statuts avec libellés français, état vide corrigé (`bookingsCreated === 0`). Specs : dashboard et reports 9/9 OK.
- Lot J relu : `PublicFileController` et `LocalFileStorageService` (clés UUID, regex anti-traversée, vérification de signature des images) ; `ApiExceptionHandler` ne renvoie qu'un message générique pour les erreurs inattendues ; Swagger désactivé en prod (`application-prod.yml`).
- Build Angular production relancé après le changement du dashboard : génération réussie, sortie dans `frontend/dist/frontend`, avertissements de budget et `jsbi` inchangés.
- Prochaines tâches : audit des écrans client (réservations, devis, véhicules) ; revue lecture seule de V34, V35, V36 ; préparation des scripts PostgreSQL et E2E sans exécution sur 5432 ; suite Angular complète et backend complet seulement si du code backend change.
- Blocages externes : cluster PostgreSQL de test 15432 indisponible ; décisions métier D3, D13, D14, fournisseur de paiement, PROVIDER_ERROR, MANUAL_REVIEW, grants V34, sémantique des factures annulées, motif de maintenance.

### Session suivante (lots H, I, J, migrations)
- Lot H : `admin-reports.component.ts` affiche désormais « Aucune réservation sur la période. » quand `bookingsCreated === 0` (au lieu d'une liste de zéros). Test ajouté dans `admin-reports.component.spec.ts` : 3/3 OK.
- Migrations V34, V35, V36 lues intégralement. Références vérifiées : rôles `MANAGER`/`ACCOUNTANT`/`SUPER_ADMIN`, `role_permissions`/`permissions` (V1), `payments.refunded_amount` (V6, V17), `vehicles`, `users`. Aucune incompatibilité trouvée. Aucune migration appliquée ni modifiée.
- Lot I : correction de la note précédente. `error instanceof Error` n'est PAS un défaut en production : `errorInterceptor` (enregistré dans `app.config.ts`) convertit les `HttpErrorResponse` en `ApiHttpError extends Error`. Le motif est correct ; il ne reste que les tests sans intercepteur. Aucun changement dans `bookings-list`, `customer-profile`, ni les autres écrans concernés.
- Lot J : `ProductionConfigurationValidator` vérifie `JWT_SECRET` (32 octets min.), `CORS_ALLOWED_ORIGINS` et `secure-cookies=true`. Aucune modification.
- Non fait dans cette session : audit complet des écrans client et admin (boutons, formulaires), revue des autorisations endpoint par endpoint, scripts PostgreSQL/E2E, suite Angular complète, backend complet, PostgreSQL réel (15432 indisponible).

## Résultats de validation (lots A à J, session courante)

- Backend Maven complet (`mvnw.cmd -B -ntp test`, JDK 21) : 410 exécutés, 0 échec, 16 ignorés, BUILD SUCCESS. H2 uniquement, pas une validation PostgreSQL.
- Correction de test : `BackendApplicationTests.catalogueCrudFiltersSortingPaginationAndCustomerAuthorization` attend désormais 409 `VEHICLE_HAS_MAINTENANCE_HISTORY` pour un véhicule ayant un historique de maintenance (règle du lot C).
- `BillingBackfillServiceTest.expiredLockIsTakenOverAndPreviousRunIsRecordedAsTakenOver` : ajout des stubs de facturation (le NPE journalisé venait d'un mock non configuré, pas de la production). 8/8 OK.
- Angular complet : 27 fichiers, 143 tests OK (exécuté avant la dernière modification frontend, à relancer si le frontend change).
- Build Angular production : exit 0 (mêmes avertissements `home.component` et `jsbi`).
- Non exécuté : PostgreSQL réel (cluster 15432 arrêté, variables `ELITE_A4_PG_*` absentes), E2E, V34/V35/V36 non appliquées.

## Blocages
- Voir `REMAINING_BLOCKERS.md` (B1 à B3 : création de `et_e2e_db`, variables de test, cluster arrêté).
- Décisions métier ouvertes : D3, D14, fournisseur de paiement, PROVIDER_ERROR, MANUAL_REVIEW, grants V34, sémantique des factures annulées.

## Prochaine tâche exacte
- Mettre à jour `SECURITY_AUDIT.md` et `PRODUCTION_READINESS.md` avec les chiffres 403 / 131, puis, une fois les variables et la base fournies, exécuter `scripts/e2e-postgres.ps1`.

## Session de reprise (2026-11-19)
- Scripts DB : db-backup.ps1, db-backup.sh et db-restore.ps1 refusent le port 5432 (db-restore.ps1 : -Port obligatoire).
- Angular complet : 27 fichiers, 146 tests OK (npx node@22, ng test --watch=false). Pas de build relancé dans cette session.
- PostgreSQL 15432 : toujours fermé (aucun processus à l'écoute). Non validé dans cette session.
- Rôle de test : rôle réel non vérifiable. Scripts e2e-postgres.ps1 et les docs de stabilisation utilisent elite_test ; test-backend-postgres.ps1 et .github/workflows/ci.yml utilisent et_test. Aucune harmonisation faite sans vérification sur le cluster.
- Non fait : audit lots H, I, J écran par écran et endpoint par endpoint ; E2E non exécutés ; Maven complet non relancé (backend non modifié).
- Verdict : NOT PRODUCTION READY.

## Session lot J (2026-11-19, 14:57)
- Autorisations : SecurityConfig applique hasAuthority('admin:access') sur /api/admin/** et hasRole('CUSTOMER') sur /api/customer/**. Les mutations admin de réservations, devis, services et factures portent un @PreAuthorize au niveau méthode. Aucune faille confirmée dans ce contrôle statique. Non couvert : contrôle endpoint par endpoint de chaque GET admin, sans test d'exécution.
- Port 15432 : toujours fermé. Aucun test PostgreSQL ni E2E exécuté.
- Verdict : NOT PRODUCTION READY.

## Session lot I/H (2026-11-19, 15:40)
- Corrigé `customer-profile.component.ts` : le formulaire n'est plus affiché si le profil échoue au chargement (signal `profileLoaded`). Spec ajouté : `customer-profile.component.spec.ts` (2 tests OK).
- Corrigé `admin-payments.component.ts` : réinitialisation de la pagination (`page`, `totalPages`, `first`, `last`) en cas d'erreur, et ignore des réponses obsolètes (`latestRequest`). Spec complété (7 tests OK).
- Contrôlé sans défaut : `admin-users` (`cancelEdit` réinitialise bien le rôle à `AGENT`, `loadRoles` appelé une seule fois), `booking-detail` (`unassignDriver` ne modifie l'affectation qu'en cas de succès).
- Validations réelles : Angular `ng test --watch=false` (Node 22) : 30 fichiers, 153 tests OK, code 0. `ng build --configuration production` : code 0 (avertissements existants : budget `home.component` +2,36 kB, CJS `jsbi`). Maven `backend\mvnw.cmd -B -ntp test` (JDK 21, H2) : 410 tests, 0 échec, 16 ignorés, BUILD SUCCESS. Ces tests H2 ne valent pas validation PostgreSQL.
- Non fait : audit écran par écran restant (dashboard admin, véhicules admin, chauffeurs, invoices, reports, taxonomy, services, guarantees, quotes, booking-form, login, register) ; tests CSRF/CORS/autorisations endpoint par endpoint ; analyse CSP Report-Only (non activée).
- PostgreSQL 15432 : toujours bloqué (service arrêté, bind refusé). E2E non exécutés.
- Verdict : NOT PRODUCTION READY.
