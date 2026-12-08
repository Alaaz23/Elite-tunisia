# Tests — Elite Tunisia

Ce document liste les commandes de test réellement présentes dans le dépôt, leurs prérequis et l'état de validation. Il distingue explicitement les tests **H2** des tests **PostgreSQL réels**.

Voir aussi : [DATABASE.md](DATABASE.md), [CONFIGURATION.md](CONFIGURATION.md), [FINALIZATION_REPORT.md](FINALIZATION_REPORT.md).

> Règle : un test H2 n'est jamais une validation PostgreSQL. Un test ignoré (`@Disabled`, `skip`) n'est jamais un test réussi.

## 1. Prérequis

- JDK 21 et `JAVA_HOME` pointant dessus (voir [INSTALLATION.md](INSTALLATION.md)).
- Node.js compatible (`engines` de [package.json](frontend/package.json)) et `npm ci` exécuté dans `frontend/`.
- Pour Playwright : navigateur Chromium installé par `npx playwright install chromium` (une fois).
- Pour les tests PostgreSQL : cluster joignable sur `127.0.0.1:15432` et variables `ELITE_POSTGRES_*` (voir §5).

## 2. Tests backend (H2)

Source : [backend/pom.xml](backend/pom.xml), workflow [ci.yml](.github/workflows/ci.yml).

```powershell
cd backend
.\mvnw.cmd -B -ntp test
```

- Exécute les tests unitaires, de services, de repositories, de contrôleurs, de sécurité et d'intégration H2 (profil `test`).
- Les classes de tests PostgreSQL restent présentes dans `test`, mais sans `ELITE_POSTGRES_TEST=true` elles s'exécutent sur H2 : ce n'est pas une validation PostgreSQL. La validation réelle passe par le profil `postgres-test` (§5).
- Variante utilisée par la CI pour le job H2 : `.\mvnw.cmd -B -ntp -DskipITs test`.

Résultat de la continuation du 30 novembre 2026, consigné dans [FINALIZATION_REPORT.md](FINALIZATION_REPORT.md) : 421 tests recensés, **405 réellement exécutés**, 0 échec, 0 erreur, 16 ignorés. Les tests ignorés ne sont pas comptés comme réussis.

## 3. Tests frontend

Source : [package.json](frontend/package.json).

```powershell
cd frontend
npm ci
npm test -- --watch=false
npm run build
```

- `npm test -- --watch=false` lance les tests unitaires Angular (`@angular/build:unit-test`) une seule fois.
- `npm run build` lance le build de développement ; le build de production est `npx ng build --configuration production` (voir [DEPLOYMENT.md](DEPLOYMENT.md)).
- Audit des dépendances : `npm audit --omit=dev` puis `npm audit`.

Dernier résultat consigné : 177 tests passés (34 fichiers de spec), Node 26.12.1.

## 4. Tests end-to-end Playwright

Sources : [playwright.config.ts](frontend/playwright.config.ts), dossier [frontend/e2e/](frontend/e2e/).

Playwright **ne démarre pas** le backend ni le frontend. Lancer d'abord :

1. Backend sur `http://localhost:8080` (profil `test` pour un E2E local en H2, ou profil `dev` pour PostgreSQL) — voir [INSTALLATION.md](INSTALLATION.md).
2. Frontend : `cd frontend; npm start` (écoute sur `http://127.0.0.1:4200`, `baseURL` de la config).

Puis :

```powershell
cd frontend
npm run e2e
```

Pour un seul fichier : `npx playwright test e2e/authentication.spec.ts`.

Variables :

- `E2E_ADMIN_PASSWORD` : mot de passe du superadmin ; doit correspondre à `TEST_ADMIN_PASSWORD` du backend en profil `test` (voir [CONFIGURATION.md](CONFIGURATION.md) §5). Sans elle, les scénarios administrateurs échouent.
- `E2E_ADMIN_EMAIL` : optionnel, défaut `superadmin@example.test`.
- `PLAYWRIGHT_EXECUTABLE_PATH` : optionnel, chemin d'un navigateur Chromium existant.

Le helper `adminPassword()` refuse désormais un secret absent/vide/blanc avec
une erreur explicite ; aucune valeur de secours n'est utilisée. Les scénarios
publics restent chargeables. `admin-credentials.spec.ts` vérifie ce prérequis
avec trois tests sans navigateur ni backend : ce ne sont pas des parcours métier.
La découverte de la suite trouve 36 tests ; cela ne prouve pas leur exécution.

[run-e2e-admin.ps1](scripts/run-e2e-admin.ps1) accepte un `-AdminPassword`
SecureString, ou une variable `E2E_ADMIN_PASSWORD`/`TEST_ADMIN_PASSWORD` déjà
fournie ; à défaut, saisie sécurisée en console. Il aligne les deux variables,
refuse des valeurs existantes contradictoires et restaure l'environnement
à la fin. Le port 8080 doit être libre : aucun backend existant n'est remplacé.
Le frontend doit déjà écouter sur 4200. Aucun credential n'est généré.

Fichiers :

| Fichier | Couverture |
|---|---|
| `authentication.spec.ts` | Connexion, déconnexion, refresh token, 401, 403, 500, redirections externes, rôles |
| `catalogue.spec.ts` | Catalogue public ; responsive sur six résolutions (`/vehicles`, `/services`, `/auth/login`) |
| `bookings.spec.ts` | Parcours de réservation et administration des réservations |
| `quotes.spec.ts` | Devis |
| `services.spec.ts` | Services |
| `customers.spec.ts` | Clients |
| `fleet-setup.ts`, `quote-setup.ts`, `fixtures.ts`, `admin-credentials.ts` | Helpers et fixtures partagés. `fixtures.ts` bloque toute requête hors `127.0.0.1` / `localhost` |

Les scénarios 401, 403 et 500 sont **simulés côté navigateur** (`page.route`) : ils vérifient le comportement de l'interface face à ces réponses, pas le comportement réel du backend.

Trace et rapports : les traces sont conservées en cas d'échec (`trace: retain-on-failure`) dans `frontend/test-results/`.

## 5. Tests PostgreSQL réels

### 5.1 Variables requises

| Variable | Valeur |
|---|---|
| `ELITE_POSTGRES_TEST` | `true` |
| `ELITE_POSTGRES_URL` | `jdbc:postgresql://127.0.0.1:15432/<base>_test` |
| `ELITE_POSTGRES_USERNAME` | rôle de test fourni |
| `ELITE_POSTGRES_PASSWORD` | mot de passe fourni (jamais affiché) |

Procédure de fourniture : définir les quatre variables dans la session PowerShell qui lance Maven, sans les écrire dans un fichier du dépôt :

```powershell
$env:ELITE_POSTGRES_TEST = 'true'
$env:ELITE_POSTGRES_URL = 'jdbc:postgresql://127.0.0.1:15432/<base>_test'
$env:ELITE_POSTGRES_USERNAME = '<role-de-test>'
$env:ELITE_POSTGRES_PASSWORD = Read-Host 'Mot de passe de test' -AsSecureString | ForEach-Object { [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($_)) }
```

### 5.2 Commande

```powershell
cd backend
.\mvnw.cmd -B -ntp -Ppostgres-test verify
```

Le profil `postgres-test` ([pom.xml](backend/pom.xml)) :

- maintient Surefire sur H2 ; les 16 cas PostgreSQL Surefire restent ignorés ;
- permet aux Failsafe de lire les variables `ELITE_POSTGRES_*` ; `PostgresTestHelper` sélectionne le profil `test`, configure PostgreSQL et active Flyway ;
- exclut trois classes Surefire (`PartnerMigrationPostgresTest`, `PaymentBookingPostgresTest`, `PaymentQuotePostgresA4Test`) et une classe Failsafe (`MigrationWithExistingDataIT`). Ces exclusions sont à justifier avant toute validation finale.

### 5.3 Scripts existants

- [scripts/test-backend-postgres.ps1](scripts/test-backend-postgres.ps1) : avec l'autorisation destructive explicite `-ResetDatabase`, recrée uniquement la base `elite_a4_test` sur `127.0.0.1:15432` puis lance `mvnw -Ppostgres-test verify`. Il lit son mot de passe depuis `%LOCALAPPDATA%\EliteTunisiaTools\pg-test-cluster\pgpass.local` et transmet les variables `ELITE_POSTGRES_URL`, `ELITE_POSTGRES_USERNAME`, `ELITE_POSTGRES_PASSWORD` et `ELITE_POSTGRES_TEST=true` attendues par `PostgresTestHelper`. Le suffixe `_test` est obligatoire pour `PostgresTestGuard` ; les scénarios de paiement exigent précisément `elite_a4_test`. Sans `-ResetDatabase`, il refuse toute connexion et toute modification de base.
- [scripts/e2e-postgres.ps1](scripts/e2e-postgres.ps1) : E2E Playwright sur PostgreSQL. Il ne cible que `127.0.0.1:15432`, utilise le rôle `et_test` et le fichier de mot de passe `%USERPROFILE%\.elite-test-pg\et_test.pw`, recrée le schéma `public` de la base `et_e2e_db` (la base doit exister), crée un superadmin aléatoire et arrête les processus à la fin. **Attention : ce script recrée le schéma `public` : ne l'utiliser que sur `et_e2e_db`.**

### 5.4 Statut

**Validation exécutée le 30 novembre 2026.** Avec les credentials existants du
cluster local et la base nouvelle `elite_a4_test`, `mvnw -Ppostgres-test verify`
a réussi : **76 Failsafe exécutés, 0 échec, 0 erreur, 0 ignoré**. Flyway V1–V36 :
36 réussies, aucune en échec. Le cluster lancé pour cette passe a été arrêté
proprement ensuite ; les données de test restent conservées.
Le rôle local `et_test` est superutilisateur : validation avec privilèges minimaux
encore à effectuer. Les quatre classes legacy exclues et les 16 ignorés Surefire
restent non validés par cette exécution. E2E admin : credentials encore absents.

Continuation : `BookingAuditAtomicityPostgresIT` exécuté seul sur la base
existante avec **5 tests réussis**, dont le nouveau refus de départ en maintenance.
Ces tests créent leurs propres fixtures ; aucune base ni table n'a été réinitialisée.
La suite PostgreSQL entière n'a pas été relancée après ce dernier garde.

## 6. Synthèse des commandes

| Objectif | Commande | Dossier |
|---|---|---|
| Tests backend H2 | `.\mvnw.cmd -B -ntp test` | `backend` |
| Tests backend PostgreSQL | `.\mvnw.cmd -B -ntp -Ppostgres-test verify` | `backend` (cluster 15432 et variables requis) |
| Tests frontend | `npm test -- --watch=false` | `frontend` |
| Build production | `npx ng build --configuration production` | `frontend` |
| Audit npm | `npm audit --omit=dev` | `frontend` |
| E2E Playwright | `npm run e2e` (backend et frontend lancés) | `frontend` |

Le job CI `backend-postgres` ([ci.yml](.github/workflows/ci.yml)) exécute la commande PostgreSQL sur un service PostgreSQL 18 en conteneur ; ce job n'a jamais été exécuté sur GitHub à ce jour. Playwright n'est pas exécuté par la CI.
