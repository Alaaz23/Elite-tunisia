# Elite Tunisia

Plateforme de location de véhicules et de services de mobilité avec chauffeur en Tunisie : site public, espace client, espace d'exploitation (agents, conciergerie, comptabilité, direction) et administration.

**Statut : PARTIELLEMENT TERMINÉ — non PRODUCTION READY.** La validation PostgreSQL réelle est BLOCKED (identifiants `ELITE_POSTGRES_*` non fournis) et des décisions métier restent ouvertes. Voir [FINALIZATION_REPORT.md](FINALIZATION_REPORT.md) et [BUSINESS_DECISIONS_PENDING.md](BUSINESS_DECISIONS_PENDING.md).

## Fonctionnalités

- **Authentification** : inscription, connexion, déconnexion, renouvellement de session (refresh token en cookie HttpOnly), limitation des tentatives de connexion.
- **Catalogue** : véhicules, marques, catégories, caractéristiques et services.
- **Réservations et devis** : devis client, disponibilités, réservation, confirmation, prise en charge et retour du véhicule.
- **Paiements et facturation** : paiement de la réservation, factures et PDF, réconciliation, remboursements selon les règles définies.
- **Partenaires, chauffeurs et transferts** : portail partenaire, affectation des chauffeurs, transferts, garanties.
- **Administration** : utilisateurs, rôles, véhicules, clients, rapports.
- **Audit et tâches planifiées** : historique des opérations, Outbox, jobs d'expiration.

Rôles : `CUSTOMER`, `AGENT`, `CONCIERGE`, `MANAGER`, `ACCOUNTANT`, `SUPER_ADMIN`. Détail : [CONFIGURATION.md](CONFIGURATION.md).

## Architecture

- [frontend/](frontend/) : Angular (standalone, TypeScript strict, routes lazy), tests Karma/Jasmine et E2E Playwright.
- [backend/](backend/) : monolithe modulaire Spring Boot 4.1.1 sur Java 21 (Spring Security, JPA, JWT, OpenAPI).
- [database/migrations/migrations/](database/migrations/migrations/) : source SQL Flyway V1 à V36, copiée vers le classpath `db/migration` par le `pom.xml`.
- PostgreSQL est le seul service de [docker-compose.yml](docker-compose.yml). Aucun microservice ni Redis.

Les guards Angular améliorent la navigation mais ne sont pas une frontière de sécurité : Spring Security vérifie l'identité et les permissions côté API.

## Technologies

| Couche | Technologies |
|---|---|
| Frontend | Angular, TypeScript, SCSS, Playwright |
| Backend | Java 21, Spring Boot 4.1.1, Spring Security, Spring Data JPA, Flyway, JWT |
| Base | PostgreSQL 18 (H2 en mémoire uniquement pour les tests du profil `test`) |

## Structure du projet

```
backend/     API Spring Boot (modules métier sous tn/elitetunisia/)
frontend/    Application Angular et tests E2E (frontend/e2e/)
database/    Migrations Flyway, scripts d'administration et de seed
scripts/     Scripts PowerShell/Bash de base de données et de tests
docs/        Documents de conception et de sécurité existants
```

## Démarrage rapide

Procédure complète, prérequis (JDK 21, Node, PostgreSQL 18) et dépannage : [INSTALLATION.md](INSTALLATION.md).

```powershell
# Backend (JDK 21 ; variables d'environnement exportées au préalable)
cd backend
.\mvnw.cmd -B -ntp spring-boot:run

# Frontend (autre terminal ; Node 22.22.3+, 24.15.0+ ou 26+)
cd frontend
npm ci
npm start
```

- Site : `http://localhost:4200`
- API : `http://localhost:8080/api/health`

## Tests

Commandes et statuts détaillés : [TESTING.md](TESTING.md). Les tests PostgreSQL réels exigent `ELITE_POSTGRES_*` et ne sont pas validés actuellement.

## API

Les contrôleurs sont sous `backend/src/main/java/tn/elitetunisia/` (routes `/api/...`). Les routes publiques sont listées dans [SecurityConfig.java](backend/src/main/java/tn/elitetunisia/common/config/SecurityConfig.java) ; `/api/auth/refresh` et `/api/auth/logout` sont publiques, la session étant portée par le cookie `elite_refresh`.

## Documentation

- [INSTALLATION.md](INSTALLATION.md) : installation Windows, JDK 21, Node, PostgreSQL, lancement.
- [CONFIGURATION.md](CONFIGURATION.md) : variables d'environnement, profils Spring, JWT, CORS, stockage.
- [DATABASE.md](DATABASE.md) : base PostgreSQL, migrations Flyway V1 à V36, données de démonstration.
- [TESTING.md](TESTING.md) : tests backend, frontend, Playwright et PostgreSQL.
- [DEPLOYMENT.md](DEPLOYMENT.md) : build de production, configuration serveur, contrôles, rollback.
- [BACKUP_RESTORE.md](BACKUP_RESTORE.md) : sauvegarde et restauration PostgreSQL.
- [FINALIZATION_REPORT.md](FINALIZATION_REPORT.md) : état de finalisation et preuves d'exécution.
- [BUSINESS_DECISIONS_PENDING.md](BUSINESS_DECISIONS_PENDING.md) : décisions métier non tranchées.
- [docs/](docs/) : documents de conception et de sécurité existants.

## Sécurité

Ne jamais committer `.env`, mot de passe ou secret JWT. [.env.example](.env.example) ne contient que des exemples locaux, non destinés à la production. Spring Boot ne charge pas `.env` : les variables du backend doivent être exportées dans son processus.
