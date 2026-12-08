# Blocages restants

Statut : **NOT PRODUCTION READY**

## État courant — continuation du 30 novembre 2026

Les tableaux ci-dessous sont historiques. Référence actuelle :
[FINALIZATION_REPORT.md](FINALIZATION_REPORT.md).

- **E2E admin** : `E2E_ADMIN_PASSWORD` et `TEST_ADMIN_PASSWORD` absents.
  Ne pas envoyer de mot de passe vide ni en inventer un. Le script
  [run-e2e-admin.ps1](scripts/run-e2e-admin.ps1) accepte un secret existant dans
  l'environnement ou un SecureString ; saisie sécurisée en console sinon.
  Les tests publics se chargent sans credential admin. La suite complète
  modifiée n'a pas été exécutée ; trois tests du prérequis ont réussi.
- **Paiements production** : aucun prestataire réel. Démarrage `prod` bloqué
  plutôt que faux encaissement. Remboursements : service technique non appelé
  par un parcours de production.
- **Legacy** : trois classes à bases aléatoires peuvent être réactivées après
  autorisation explicite du CREATE/DROP de leurs seules bases temporaires.
  `MigrationWithExistingDataIT` réinitialise des noms déterministes `et_mig_*` :
  incompatible avec l'interdiction actuelle de réinitialisation.
  Les quatre exclusions sont conservées ; aucun test n'est compté comme réussi.
- **Docker/déploiement** : commande Docker indisponible ; aucun Dockerfile
  applicatif présent. Compose ne constitue pas un déploiement backend/frontend.
  HTTPS, reverse proxy, déploiement et rollback réels non exécutés.
- **Sécurité** : revue statique ciblée sans nouvelle vulnérabilité exploitable
  confirmée. Pentest et privilèges minimaux PostgreSQL non validés.
  Audit OSV de 162 dépendances Maven réussi ; scan OWASP/NVD incomplet
  (`NoDataException`, aucune base locale de vulnérabilités).
- **Métier** : voir [BUSINESS_DECISIONS_PENDING.md](BUSINESS_DECISIONS_PENDING.md),
  notamment remboursement, retour endommagé et réservation suivante, notifications,
  récupération de compte, coordonnées publiques et FAQ.

Blocages levés : accès PostgreSQL local de test, application V1–V36,
sauvegarde et restauration de test (47 tables et données/séquences vérifiées).
Le cluster a été arrêté à la fin de la validation, pas réinitialisé.

## Bloquants critiques

| # | Blocage | Type | Action requise | Responsable |
|---|---|---|---|---|
| B1 | Base `et_e2e_db` absente | Administrateur PostgreSQL | Exécuter une fois, en superutilisateur sur `127.0.0.1:15432` : `CREATE DATABASE et_e2e_db OWNER elite_test;`. Vérification : `SELECT datname, pg_get_userbyid(datdba) FROM pg_database WHERE datname = 'et_e2e_db';` doit renvoyer une ligne avec `elite_test`. | Administrateur PostgreSQL |
| B2 | Variables `ELITE_A4_PG_*` non fournies à la session pour les tests PostgreSQL réels | Accès | Fournir un rôle de test sur `127.0.0.1:15432` (hors dépôt). Constat de cette session : `ELITE_A4_PG_URL`, `ELITE_A4_PG_USER`, `ELITE_A4_PG_PASSWORD` absentes ; aucun fichier de mot de passe n'a été lu. | Équipe |
| B3 | Cluster de test 15432 arrêté | Administrateur ou propriétaire du cluster | Constat : `Test-NetConnection 127.0.0.1 -Port 15432` = False ; `pg_ctl status` sur `%LOCALAPPDATA%\EliteTunisiaTools\pg-test-cluster\data` = aucun serveur. Le service `postgresql-x64-18` (5432) est Running et n'a pas été touché. Démarrage à faire par le propriétaire du cluster. | Administrateur ou propriétaire |
| B3 | E2E Playwright non exécutés | Dépend de B1 | Relancer `scripts\e2e-postgres.ps1` après B1 | Agent |
| B4 | Sauvegarde et restauration non testées | Environnement | Exécuter le test de restauration sur une base jetable | Équipe |

## Blocages métier (décisions non prises, non inventées)

Sources : `docs/architecture/business-decisions-pending.md` (D3, D14), `docs/audits/ELITE_TUNISIA_PAYMENT_DECISIONS.md` (sections 1 à 5).

- **D3 Annulations / remboursements / no-show** : grille d'annulation, remboursement partiel et auteur de l'annulation non décidés. Le code (`customerCancel`) ne calcule ni pénalité ni remboursement. Le stockage technique des remboursements partiels est en place (`payment_refunds`, V35 non appliquée, `PaymentRefundService`), mais aucun flux de remboursement métier n'est déclenché : vérifié, `PaymentRefundService.record` n'a aucun appelant de production (seuls les tests l'appellent). `refunded_amount` et `refunded_at` ne sont plus écrits que par ce service. V35 contient un garde qui arrête la migration si une ligne legacy est ambiguë (`refunded_amount > 0` sans `refunded_at`, ou `refunded_amount > amount`). Sinon, elle recopie un remboursement historique agrégé par paiement (montant total, date existante, sans date inventée). La limite est qu'un historique legacy ne contient qu'un total et une date. Une décision est requise avant application si le garde s'arrête.
- **Fournisseur de paiement** : non choisi. Sans API de statut par clé, la réconciliation automatique reste limitée au mécanisme technique validé.
- **PROVIDER_ERROR / MANUAL_REVIEW / FAILED après capture** : transitions non approuvées métier.
- **D14 Canaux de notification** : non décidés. Les notifications client (`/customer/notifications`) restent un placeholder.

## Pages placeholder restantes (`frontend/src/app/app.routes.ts`)

Terminées dans cette session : `/admin/reports` (rapports réels, `GET /api/admin/reports/summary`), `/admin/payments` et `/admin/payments/:id` (lecture seule, `GET /api/admin/payments`).

Pages publiques informatives livrées depuis des faits confirmés, sans coordonnées, FAQ, tarifs ni services inventés : `/chauffeur`, `/airport-transfer`, `/about`, `/faq`, `/contact` (composant `PublicInfoPageComponent`, liens vers les parcours existants). Restent à valider métier : coordonnées officielles (cahier §12), contenu FAQ, statut de D13 pour le transfert avec chauffeur. Placeholders restants, hors périmètre de ce lot : `/auth/forgot-password`, `/customer/notifications`. La page publique `/services` est livrée (catalogue actif via `GET /api/services`, anonyme, tests backend et Angular).

Terminé dans cette session : `/admin` (tableau de bord : réservations, répartition par statut, factures émises, paiements capturés, remboursements enregistrés ; `roleGuard` SUPER_ADMIN, MANAGER, ACCOUNTANT ; tests Angular passés).

Décisions à confirmer : V34 accorde `reports:read` (SUPER_ADMIN, MANAGER, ACCOUNTANT) et `payments:read` (SUPER_ADMIN, ACCOUNTANT). Cette attribution est une hypothèse. Les factures `CANCELLED` sont désormais exclues des factures émises (seules `DRAFT` et `CANCELLED` sont exclues) : à valider métier. Les remboursements partiels multiples sont historisés dans `payment_refunds` (V35, non appliquée) ; `payments.refunded_amount` garde le cumul et `refunded_at` la date du dernier remboursement. Le service `PaymentRefundService` ne vérifie que les invariants techniques ; la politique de remboursement reste D3.

## Majeurs

| # | Problème | Action |
|---|---|---|
| M1 | Décisions métier en attente : PROVIDER_ERROR, réconciliation, MANUAL_REVIEW, remboursements, annulations | Trancher avec le métier avant de figer ces modules |
| M2 | Fichiers `_DISABLED_V5__`, `_DISABLED_V6__` et doublon `V11__` dans `backend/src/main/resources/db/migration/` | Décider de la suppression après revue |
| M3 | 9 tests backend ignorés (PostgreSQL) | Exécuter avec B2 |
| M4 | Sécurité : HTTPS/CORS, révocation JWT, dépendances backend, pas de pentest | Voir `SECURITY_AUDIT.md` |

## Mise à jour lots I/H (2026-11-19)
- Lot I : corrigés `customer-profile` (formulaire masqué si chargement en erreur) et `admin-payments` (pagination réinitialisée sur erreur, réponses obsolètes ignorées). Tests ajoutés.
- Blocages inchangés : PostgreSQL 15432 arrêté, E2E non exécutés, décisions métier D3, D13, D14, fournisseur de paiement, PROVIDER_ERROR, MANUAL_REVIEW.
- Verdict : NOT PRODUCTION READY.

## Hors périmètre de cette session

- Déploiement sur un environnement réel : non autorisé, non effectué.
- Modification d'une base de production ou paiements réels : non effectués.
