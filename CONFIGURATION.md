# Configuration — Elite Tunisia

Ce document liste les variables d'environnement et les profils Spring Boot réellement lus par le backend, ainsi que la configuration du frontend. Aucun secret ne doit figurer dans le dépôt : toutes les valeurs sensibles sont fournies par l'environnement du processus.

> Règle : ne jamais écrire un mot de passe, un secret JWT ou un token dans un fichier versionné, un script, un journal ou une capture d'écran.

## 1. Profils Spring Boot

Source : [application.yml](backend/src/main/resources/application.yml), [application-dev.yml](backend/src/main/resources/application-dev.yml), [application-prod.yml](backend/src/main/resources/application-prod.yml), [application-test.yml](backend/src/main/resources/application-test.yml).

| Profil | Activation | Base de données | Particularités |
|---|---|---|---|
| (aucun) | par défaut | PostgreSQL, via `DATABASE_*` obligatoires | Cookies `Secure` ; Swagger désactivé ; `JWT_SECRET` obligatoire |
| `dev` | `SPRING_PROFILES_ACTIVE=dev` | PostgreSQL, via `DATABASE_*` | `SECURE_COOKIES` vaut `false` par défaut ; Swagger / api-docs activés ; `ddl-auto: validate` ; Flyway actif |
| `prod` | `SPRING_PROFILES_ACTIVE=prod` | PostgreSQL, via `DATABASE_*` | Cookies `Secure` ; Swagger et api-docs désactivés ; `DATABASE_*`, `JWT_SECRET`, `CORS_ALLOWED_ORIGINS` et `STORAGE_LOCAL_PATH` obligatoires |
| `test` | `SPRING_PROFILES_ACTIVE=test` | **H2 en mémoire** (`MODE=PostgreSQL`), Flyway désactivé, `create-drop` | Réservé aux tests et au E2E local. **Ce n'est pas une validation PostgreSQL.** Création optionnelle du superadmin de test (voir §5) |

Le profil `test` est aussi activé par les tests unitaires et d'intégration H2 (`mvn test`).

## 2. Variables d'environnement du backend

Source : [application.yml](backend/src/main/resources/application.yml).

| Variable | Obligatoire | Défaut | Rôle |
|---|---|---|---|
| `DATABASE_URL` | Oui (hors `test`) | aucun | URL JDBC, ex. `jdbc:postgresql://127.0.0.1:15432/et_test_db` |
| `DATABASE_USERNAME` | Oui (hors `test`) | aucun | Rôle PostgreSQL applicatif |
| `DATABASE_PASSWORD` | Oui (hors `test`) | aucun | Mot de passe du rôle — ne pas l'écrire dans le dépôt |
| `JWT_SECRET` | Oui | aucun | Clé de signature des access tokens. Doit être une valeur longue et aléatoire, propre à chaque environnement |
| `SERVER_PORT` | Non | `8080` | Port HTTP du backend |
| `SERVER_FORWARD_HEADERS_STRATEGY` | Non | `none` | Mettre `framework` uniquement derrière un reverse proxy de confiance |
| `CORS_ALLOWED_ORIGINS` | Oui en `prod` | `http://localhost:4200,http://127.0.0.1:4200` | Origines autorisées, séparées par des virgules |
| `SECURE_COOKIES` | Non | `false` en `dev`, `true` sinon | Indicateur `Secure` du cookie de refresh. Garder `true` en HTTPS |
| `STORAGE_LOCAL_PATH` | Oui en `prod` | `${user.home}/.elite-tunisia/uploads` | Répertoire des fichiers uploadés |
| `SPRING_PROFILES_ACTIVE` | Non | aucun | Profil actif (`dev`, `prod`, `test`) |

Valeurs fixes utiles à connaître (non configurables par variable) :

- Access token : 15 minutes.
- Refresh token : 30 jours, cookie httpOnly `elite_refresh`, chemin `/api/auth`, `SameSite=Strict`.
- Upload multipart : 10 Mo par fichier, 12 Mo par requête.
- Actuator : seuls `health` et `info` sont exposés ; probes de santé activées.
- Verrouillage de connexion : 5 échecs par 15 minutes pour un couple e-mail + IP, réponse 429 avec `Retry-After`.
- Erreurs 500 : message générique ; `server.error.include-message` vaut `never`.

## 3. Variables du profil PostgreSQL de test (Maven)

Source : profil `postgres-test` de [pom.xml](backend/pom.xml) et [PostgresTestGuard.java](backend/src/test/java/tn/elitetunisia/PostgresTestGuard.java).

| Variable | Valeur attendue | Rôle |
|---|---|---|
| `ELITE_POSTGRES_TEST` | `true` | Active les tests PostgreSQL réels. Sans elle, les tests retombent sur H2 |
| `ELITE_POSTGRES_URL` | `jdbc:postgresql://127.0.0.1:15432/<base>_test` | URL du cluster de test isolé |
| `ELITE_POSTGRES_USERNAME` | rôle de test fourni par l'administrateur | Utilisateur du cluster de test |
| `ELITE_POSTGRES_PASSWORD` | fourni par l'administrateur | Mot de passe (jamais affiché ni journalisé) |

Contraintes appliquées par `PostgresTestGuard` : hôte `127.0.0.1` ou `localhost` uniquement, **port 15432 uniquement**, nom de base suffixé `_test`. Le port 5432 (instance principale) est interdit par la procédure.

**Statut actuel : BLOCKED.** Les trois identifiants ne sont pas disponibles dans l'environnement de travail. Aucun identifiant n'a été inventé.

## 4. Configuration du frontend

Sources : [proxy.conf.json](frontend/proxy.conf.json), [package.json](frontend/package.json), [angular.json](frontend/angular.json).

- En développement, `npm start` lance `ng serve` sur `http://localhost:4200`. Le fichier `proxy.conf.json` redirige `/api` vers `http://localhost:8080`. Le backend doit donc tourner sur 8080.
- En production, le build génère `frontend/dist/frontend/browser/`. Ce dossier doit être servi par un serveur statique HTTPS. Pour que les routes Angular fonctionnent, le serveur doit renvoyer `index.html` pour les routes inconnues.
- Les appels API utilisent des chemins relatifs `/api/...` : le frontend et l'API doivent être servis sous le même domaine (reverse proxy) ou l'origine du frontend doit figurer dans `CORS_ALLOWED_ORIGINS`.
- Le frontend exige Node.js compatible avec `engines` de `package.json` : `^22.22.3 || ^24.15.0 || >=26`.

## 5. Comptes et secrets de test

- Le superadmin de test (`superadmin@example.test`) n'existe que sur le profil `test`, lorsque `app.test-seed.admin=true`. Son mot de passe vient de la variable `TEST_ADMIN_PASSWORD` du processus backend (voir [TestProfileAdminSeeder.java](backend/src/main/java/tn/elitetunisia/common/config/TestProfileAdminSeeder.java)).
- Côté Playwright, `E2E_ADMIN_PASSWORD` doit contenir **la même valeur** que `TEST_ADMIN_PASSWORD`. `E2E_ADMIN_EMAIL` est optionnel (défaut `superadmin@example.test`). Voir [admin-credentials.ts](frontend/e2e/admin-credentials.ts).
- Si `E2E_ADMIN_PASSWORD` est absent, les scénarios administrateurs échouent : c'est un blocage de configuration, pas un test réussi.

## 6. Fichiers d'exemple

- [.env.example](.env.example) contient des valeurs locales non secrètes. Spring Boot **ne charge pas** ce fichier automatiquement : les variables doivent être exportées dans le processus qui lance le backend (voir [INSTALLATION.md](INSTALLATION.md)).
- Ne pas copier de secret réel dans `.env.example`.

## 7. Règles de sécurité de configuration

- `JWT_SECRET`, `DATABASE_PASSWORD`, `ELITE_POSTGRES_PASSWORD`, `TEST_ADMIN_PASSWORD` et `E2E_ADMIN_PASSWORD` ne sont jamais versionnés.
- En `prod` : HTTPS obligatoire, `SECURE_COOKIES=true`, `CORS_ALLOWED_ORIGINS` limité aux origines réelles, Swagger désactivé.
- Ne pas utiliser le profil `test` ni `SECURE_COOKIES=false` en production.
