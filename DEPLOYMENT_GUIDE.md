# Guide de déploiement

> Guide historique : ses mentions de migrations non appliquées et de
> restauration indisponible ne représentent plus l'état courant.
> Utiliser [DEPLOYMENT.md](DEPLOYMENT.md), [BACKUP_RESTORE.md](BACKUP_RESTORE.md)
> et [FINALIZATION_REPORT.md](FINALIZATION_REPORT.md). Aucun déploiement réel
> n'est validé ; le prestataire de paiement production reste absent.

Ce guide décrit la procédure. Elle n'a pas encore été rejouée de bout en bout sur un environnement propre.

## 1. Prérequis

- JDK 21, Maven (wrapper `backend\mvnw.cmd`), Node.js et npm (frontend).
- PostgreSQL 15 ou plus, base dédiée, rôle applicatif sans `SUPERUSER` ni `CREATEDB`.

## 2. Variables d'environnement (profil `prod`)

| Variable | Rôle |
|---|---|
| `DATABASE_URL` | URL JDBC PostgreSQL |
| `DATABASE_USERNAME` | Rôle applicatif |
| `DATABASE_PASSWORD` | Mot de passe (jamais dans le dépôt) |
| `JWT_SECRET` | Secret JWT, au moins 32 octets |
| `CORS_ALLOWED_ORIGINS` | Origine du frontend en HTTPS (`application-prod.yml:16`) |
| `STORAGE_LOCAL_PATH` | Dossier de stockage des fichiers, hors dépôt (`application-prod.yml:19`) |

Ne jamais versionner ces valeurs. Utiliser le coffre de secrets de l'hébergeur.

## 3. Base de données

1. Créer la base vide et le rôle applicatif (action d'administrateur).
2. Au démarrage, Flyway applique `db/migration` (copie de `database/migrations`, V1 à V35). `ddl-auto` vaut `validate` : le démarrage échoue si le schéma ne correspond pas aux entités.
3. **Avant déploiement** : V34 (permissions de rapports) et V35 (table `payment_refunds`) doivent être appliquées par un administrateur, après autorisation explicite. Elles ne sont **pas appliquées** à ce jour. V35 échoue volontairement (`RAISE EXCEPTION`) si des paiements legacy ont un remboursement ambigu ; corriger les données par un administrateur, puis relancer. Elle requiert PostgreSQL 13 ou supérieur (`gen_random_uuid()`). Le garde et le backfill n'ont été exécutés sur aucune base : validation PostgreSQL requise sur une base jetable.
4. Vérifier : `SELECT version, description, success FROM flyway_schema_history ORDER BY installed_rank;` (toutes à `success = t`, V34 et V35 présentes).

## 4. Backend

```powershell
cd backend
.\mvnw.cmd -B -ntp clean package -DskipTests
java -jar target\*.jar --spring.profiles.active=prod
```

Vérifier la santé : `GET /actuator/health` doit renvoyer `UP`.

## 5. Frontend

```powershell
cd frontend
npm ci
npx ng build --configuration production
```

Servir `frontend/dist/frontend` derrière un reverse proxy HTTPS. Le proxy doit router `/api` vers le backend.

## 6. Sauvegarde et restauration

Procédure à exécuter par un administrateur PostgreSQL. Statut : **non rejouée** (aucune base jetable disponible à ce jour).

1. Sauvegarde (avant chaque déploiement) :
   `pg_dump --format=custom --file=elite_YYYYMMDD.dump <base>`
2. Contrôle de la sauvegarde : `pg_restore --list elite_YYYYMMDD.dump` doit lister les tables (dont `payments`, `payment_refunds` après V35).
3. Restauration de test sur une base jetable (jamais sur la base de production) :
   `createdb <base_jetable>` puis `pg_restore --dbname=<base_jetable> elite_YYYYMMDD.dump`.
4. Démarrer le backend sur la base jetable et vérifier `GET /actuator/health` (`UP`) et le contrôle Flyway de la section 3.
5. Consigner la date, la version et le résultat de ce test dans `FINAL_TEST_REPORT.md`.

## 7. Retour arrière

1. Arrêter la nouvelle version.
2. Redéployer le JAR et le build frontend précédents.
3. Ne pas inverser les migrations Flyway. En cas de problème de schéma, restaurer la sauvegarde pré-déploiement sur une base neuve puis rebasculer.
4. Les remboursements enregistrés dans `payment_refunds` (V35) doivent figurer dans la sauvegarde pré-déploiement : ne pas déployer sans sauvegarde valide.

## 8. Tests à exécuter avant déploiement

```powershell
backend\mvnw.cmd -B -ntp verify
cd frontend; npx ng test --watch=false
npx ng build --configuration production
```

Ajouter les tests PostgreSQL réels et E2E une fois les blocages de `REMAINING_BLOCKERS.md` levés.
