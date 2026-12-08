# TODO de finalisation Elite Tunisie

Seules les tâches réellement restantes figurent ici.

## Bloquées (action externe requise)

- [ ] PostgreSQL : démarrer le cluster de test 127.0.0.1:15432 (propriétaire du cluster).
- [ ] PostgreSQL : `CREATE DATABASE et_e2e_db OWNER elite_test;` (administrateur). Vérification : `SELECT datname, pg_get_userbyid(datdba) FROM pg_database WHERE datname = 'et_e2e_db';`
- [ ] PostgreSQL : fournir `ELITE_A4_PG_URL`, `ELITE_A4_PG_USER`, `ELITE_A4_PG_PASSWORD` hors dépôt, puis lancer les 16 tests PostgreSQL ignorés et `scripts/e2e-postgres.ps1`.
- [ ] Migrations : autoriser V34 et V35 sur une base jetable, puis tester le backfill V35 (cas ambigus compris).
- [ ] Sauvegarde et restauration : test sur base jetable.

## Décisions métier (à trancher avant de développer)

- [ ] D3 : grille d'annulation, remboursement, auteur de l'annulation.
- [ ] D13 : exclusion des chauffeurs sur transferts.
- [ ] D14 : canaux de notification.
- [ ] Fournisseur de paiement, `PROVIDER_ERROR`, `MANUAL_REVIEW`.
- [ ] Coordonnées officielles, entité juridique, contenu FAQ.
- [ ] Grants V34 et sémantique des factures `CANCELLED`.

## Lots restants (demande « finalisation intégrale », état au 2026-11-18)

- [x] Lot F facturation admin : statut, dates, historique, détail, états frontend (tests ciblés 7 backend + 8 Angular OK).
- [x] Lot C véhicules/maintenance/partenaires : suppression refusée si historique, maintenance tracée, test de catalogue corrigé (409 `VEHICLE_HAS_MAINTENANCE_HISTORY`). Backend 410/0 échec.
- [x] Lot G retour : retour endommagé ouvre une période de maintenance ; facturation des périodes commencées de 24 h couverte par `RentalPricingBoundaryTest`.
- [x] Lot H admin (états d'erreur) : listes vidées après erreur (dashboard, reports, payments, invoices, customers, users, partners) avec tests Angular ciblés. Chargement/vide non re-audités écran par écran.
- [x] Lot H gestion utilisateurs/employés/rôles : contrats vérifiés (`admin-users.component.ts` ↔ `AdminUserController` GET/POST/PUT/PATCH status et `AdminRoleController` GET). Aucun écart trouvé, aucun changement.
- [ ] Lot D réservations : concurrence à la confirmation couverte par des tests PostgreSQL (`BookingConcurrencyScenariosPostgresIT`, `BookingHoldPostgresTest`) NON exécutés. Revue frontend des erreurs métier non finalisée.
- [ ] Lot H reporting et employés : non re-audités dans cette session.
- [ ] Lot I interface : routes, liens, placeholders réellement inutiles, états loading/empty/error, responsive.
- [ ] Lot J qualité : migrations, contraintes, environnements, secrets, logs, builds frontend et backend.
- [x] Docs : `SECURITY_AUDIT.md`, `PRODUCTION_READINESS.md`, `REMAINING_BLOCKERS.md`, `FINAL_PROJECT_AUDIT.md` réalignés sur 410 backend / 143 Angular (relance de cette session).

## Techniques (faisables sans externe)

- [ ] Test de révocation et d'expiration JWT.
- [ ] Analyse des dépendances backend (OWASP dependency-check).
- [ ] Nettoyage des fichiers `_DISABLED_V4/V5/V6` et du doublon `V11__create_booking_driver_assignments.sql`, après revue.
- [ ] Vérifier HTTPS et CORS sur l'environnement cible.
