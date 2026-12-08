# Préparation à la production

Date : 2026-11-18

## Critères de livraison

| Critère | Statut | Détail |
|---|---|---|
| Fonctionnalités du cahier des charges terminées | NON | Modules livrés partiellement ; aucun des 19 modules validé de bout en bout (E2E non exécutés) |
| Tests critiques exécutés et réussis | PARTIEL | Backend H2 : 410 tests, 0 échec, 16 ignorés (PostgreSQL gated) ; Angular : 27 fichiers, 143 tests réussis ; PostgreSQL réel non exécuté |
| Tests PostgreSQL réels requis validés | NON | Variables `ELITE_A4_PG_*` non fournies ; `et_e2e_db` absente |
| Tests E2E validés | NON | Non exécutés : `et_e2e_db` absente, cluster 15432 arrêté, variables `ELITE_A4_PG_*` absentes |
| Migrations cohérentes | PARTIEL | 33 migrations actives (V1 à V33) ; Flyway sur base vierge non exécuté ; fichiers `_DISABLED_*` et doublon V11 à nettoyer |
| Sécurité vérifiée | PARTIEL | Voir `SECURITY_AUDIT.md` |
| Build de production | OK | Angular `ng build --configuration production` exit 0 (2026-11-18) ; backend `BUILD SUCCESS` |
| Sauvegarde et restauration testées | NON | Procédure documentée dans `DEPLOYMENT_GUIDE.md`, non testée |
| Déploiement documenté et reproductible | PARTIEL | Guide rédigé ; non rejoué sur un environnement propre |
| Aucun bloqueur critique ou majeur | NON | Voir `REMAINING_BLOCKERS.md` |

## Configuration production

- Backend : profil `prod` (`application-prod.yml`), secrets via `DATABASE_URL`, `DATABASE_PASSWORD`, `JWT_SECRET`.
- Frontend : build `--configuration production`.
- Base : PostgreSQL 15+ dédiée, utilisateur applicatif sans droit de superutilisateur ni de création de base.

## Décision

**NOT PRODUCTION READY**

Motifs : E2E non exécutés, PostgreSQL réel non validé (V34/V35 non appliquées), sauvegarde/restauration non testées, pages publiques chauffeur/transfert/contact/FAQ/à propos non finalisées, décisions métier en attente (D3, D14, fournisseur de paiement, PROVIDER_ERROR, MANUAL_REVIEW).

Figures actuelles : backend H2 410 tests, 0 échec, 16 ignorés ; Angular 27 fichiers, 143 tests ; build Angular production OK (exit 0, avertissements `home.component` budget et `jsbi`). Voir `REMAINING_BLOCKERS.md` pour les actions requises.
