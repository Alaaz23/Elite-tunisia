# Installation — Elite Tunisia (Windows)

Ce guide décrit l'installation locale sous Windows, à partir des fichiers réellement présents dans le dépôt. Les commandes PowerShell sont données telles qu'elles s'exécutent depuis la racine du dépôt.

Voir aussi : [CONFIGURATION.md](CONFIGURATION.md), [DATABASE.md](DATABASE.md), [TESTING.md](TESTING.md).

## 1. Prérequis

| Outil | Version | Vérification |
|---|---|---|
| JDK | **21** (obligatoire : l'enforcer Maven exige Java 21) | `& "$env:JAVA_HOME\bin\java.exe" -version` |
| Node.js | `^22.22.3`, `^24.15.0` ou `>=26` (voir `engines` de [package.json](frontend/package.json)) | `node -v` |
| npm | fourni avec Node (le projet déclare `npm@10.9.4`) | `npm -v` |
| PostgreSQL | 18 (client `psql`, `pg_dump`, `pg_restore` inclus) pour les bases réelles | `& "C:\Program Files\PostgreSQL\18\bin\psql.exe" --version` |
| Git | récent | `git --version` |

Points d'attention :

- Le JAVA_HOME système peut pointer vers un JDK 8. Définir JAVA_HOME pour la session courante avant toute commande Maven :

  ```powershell
  $env:JAVA_HOME = 'C:\Program Files\Eclipse Adoptium\jdk-21.0.2.13-hotspot'
  $env:Path = "$env:JAVA_HOME\bin;$env:Path"
  ```

  Adapter le chemin à votre installation JDK 21.
- Le wrapper Maven [mvnw.cmd](backend/mvnw.cmd) est fourni : Maven n'a pas besoin d'être installé.
- Docker n'est pas requis pour l'exécution locale. Le [docker-compose.yml](docker-compose.yml) est une option pour lancer PostgreSQL en conteneur ; il exige la variable `POSTGRES_PASSWORD` dans le shell et n'est pas utilisé dans ce guide.

## 2. Récupérer le dépôt

```powershell
git clone <url-du-depot> elite-tunisia
cd elite-tunisia
git --no-pager status
```

`git --no-pager` évite que le terminal se bloque sur le pager.

## 3. Installer PostgreSQL et créer la base

Suivre [DATABASE.md](DATABASE.md) : création du rôle et de la base, puis application des migrations Flyway V1 à V36 (exécutées automatiquement au démarrage du backend en profil `dev` ou sans profil).

## 4. Configurer les variables d'environnement

Les variables doivent être présentes **dans le processus** qui lance le backend. Spring Boot ne lit pas le fichier `.env` tout seul. Voir [CONFIGURATION.md](CONFIGURATION.md) pour la liste complète.

Exemple de session (valeurs à remplacer ; ne jamais enregistrer les mots de passe dans un fichier du dépôt) :

```powershell
$env:SPRING_PROFILES_ACTIVE = 'dev'
$env:DATABASE_URL = 'jdbc:postgresql://127.0.0.1:15432/elite_tunisia'
$env:DATABASE_USERNAME = '<role-applicatif>'
$env:DATABASE_PASSWORD = Read-Host 'Mot de passe PostgreSQL' -AsSecureString | ForEach-Object { [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($_)) }
$env:JWT_SECRET = Read-Host 'JWT_SECRET (au moins 32 caractères aléatoires)' -AsSecureString | ForEach-Object { [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($_)) }
```

Le profil `dev` active les cookies non sécurisés (`SECURE_COOKIES=false`) pour un usage local en HTTP. Ne pas utiliser `dev` en production.

## 5. Lancer le backend

```powershell
cd backend
.\mvnw.cmd -B -ntp spring-boot:run
```

Le backend écoute sur `http://localhost:8080`. Vérification :

```powershell
curl.exe -s http://localhost:8080/api/health
```

Le endpoint `/api/health` est public (voir `SecurityConfig`).

## 6. Lancer le frontend

Dans un second terminal :

```powershell
cd frontend
npm ci
npm start
```

`npm start` lance `ng serve` sur `http://localhost:4200`. Les appels `/api` sont relayés vers le backend par [proxy.conf.json](frontend/proxy.conf.json).

Pour Node 26 installé hors du PATH par défaut, ajouter son dossier au PATH pour la session. Dans l'environnement de validation, le chemin utilisé est `%LOCALAPPDATA%\EliteTunisiaTools\node-v26.12.1-win-x64`.

## 7. Premier compte administrateur

Il n'existe aucun endpoint public pour créer un administrateur. Le premier SUPER_ADMIN se crée avec [create-first-admin.sql](database/admin/create-first-admin.sql), décrit dans [docs/first-admin.md](docs/first-admin.md). Le script refuse de s'exécuter si un SUPER_ADMIN existe déjà.

## 8. Build de production

Voir [DEPLOYMENT.md](DEPLOYMENT.md).

```powershell
cd frontend
npx ng build --configuration production
```

Le résultat est écrit dans `frontend/dist/frontend/browser/`.

## 9. Vérifier l'installation

1. `curl.exe -s http://localhost:8080/api/health` répond.
2. `http://localhost:4200` affiche l'accueil.
3. La connexion d'un compte existant fonctionne (les comptes de démonstration dépendent de la base utilisée ; voir [DATABASE.md](DATABASE.md)).

## 10. Problèmes fréquents

| Symptôme | Cause probable | Action |
|---|---|---|
| Maven refuse de démarrer, version Java | JAVA_HOME pointe vers JDK 8 | Définir JAVA_HOME sur JDK 21 (§1) |
| Backend s'arrête sur `DATABASE_URL` ou `JWT_SECRET` manquant | Variable non exportée dans ce processus | Exporter dans la même session (§4) |
| Erreur de connexion PostgreSQL | Service arrêté, mauvais port ou identifiants | Vérifier le port et le rôle (voir [DATABASE.md](DATABASE.md)) |
| `npm start` : `Node.js version ... not supported` | Version Node hors `engines` | Installer Node 22.22.3+, 24.15.0+ ou 26+ |
| Appels `/api` en 404 ou erreur réseau | Backend non démarré sur 8080 | Lancer le backend (§5) |
