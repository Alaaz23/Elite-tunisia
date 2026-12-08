# Déploiement — Elite Tunisia

Ce document décrit une procédure de déploiement **reproductible à partir du dépôt**. Aucun déploiement n'a été effectué dans cette passe, et aucune base de production n'a été touchée. Tout déploiement réel exige une autorisation explicite du responsable du projet.

Voir aussi : [CONFIGURATION.md](CONFIGURATION.md), [DATABASE.md](DATABASE.md), [BACKUP_RESTORE.md](BACKUP_RESTORE.md), [TESTING.md](TESTING.md).

**Statut global : NOT READY.** PostgreSQL de test et restauration locale validés,
mais E2E administrateurs, paiement réel, environnement cible et décisions métier
restent bloquants ([BUSINESS_DECISIONS_PENDING.md](BUSINESS_DECISIONS_PENDING.md)).

**Paiements : blocage de production explicite.** Le seul fournisseur actuel est
`SimulatedPaymentProvider`, limite aux profils `dev`/`test` et toujours exclu si
`prod` est actif. Sans implementation reelle de `PaymentProvider`, le contexte
Spring de production ne peut pas demarrer. Ne pas activer un profil de
developpement pour contourner ce refus : un paiement simule n'est pas un
encaissement. Le choix du prestataire et ses credentials restent a fournir.

## 1. Prérequis serveur

- Windows Server ou Linux avec JDK 21.
- PostgreSQL 18 dédié (ne pas réutiliser le cluster de test).
- Un reverse proxy HTTPS (ex. IIS ARR, nginx ou Caddy) devant le backend et servant le frontend.
- Le frontend est un build statique ; le backend est un jar Spring Boot.

## 2. Build de production

Frontend (vérifié dans cette passe : exit 0) :

```powershell
cd frontend
npm ci
npx ng build --configuration production
```

Sortie : `frontend/dist/frontend/browser`. Le build émet un avertissement de budget CSS sur `home.component` (dépassement de 2,36 kB) : non bloquant, à traiter.

Backend :

```powershell
cd backend
.\mvnw.cmd -B -ntp -DskipTests package
```

Le jar produit est dans `backend/target/`. Le lancer avec le profil `prod` (voir §3). Cette commande de packaging n'a pas été exécutée dans cette passe ; la vérifier avant publication.

## 3. Configuration serveur

Le profil `prod` (source : [application-prod.yml](backend/src/main/resources/application-prod.yml)) impose :

| Variable | Rôle |
|---|---|
| `DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD` | Connexion PostgreSQL |
| `JWT_SECRET` | Secret de signature JWT, obligatoire, fourni par le coffre du serveur |
| `CORS_ALLOWED_ORIGINS` | Origine HTTPS du frontend, obligatoire |
| `STORAGE_LOCAL_PATH` | Dossier persistant des fichiers, obligatoire |

Effets du profil : `secure-cookies: true`, Swagger et la documentation API désactivés, `ddl-auto: validate` et Flyway activés (hérités de `application.yml`), détails d'erreur masqués (`include-message: never`, `include-stacktrace: never`).

Démarrage :

```powershell
$env:SPRING_PROFILES_ACTIVE = 'prod'
java -jar backend\target\<nom-du-jar>.jar
```

Ne pas écrire ces valeurs dans le dépôt. Aucun fichier `.env` n'est chargé automatiquement par Spring Boot : les variables doivent être présentes dans l'environnement du service.

## 4. Reverse proxy et HTTPS

- Terminer TLS sur le proxy ; le backend écoute en HTTP sur `SERVER_PORT` (8080 par défaut), accessible uniquement depuis le proxy.
- Le cookie de rafraîchissement `elite_refresh` (chemin `/api/auth`, SameSite=Strict) exige HTTPS en production.
- `SERVER_FORWARD_HEADERS_STRATEGY` reste à `none` par défaut. Ne le passer à `framework` que si le proxy est de confiance et réécrit les en-têtes `X-Forwarded-*`.
- Le frontend et `/api` doivent partager la même origine, ou `CORS_ALLOWED_ORIGINS` doit contenir l'origine exacte du frontend.
- Les uploads sont limités par `MAX_IMAGE_SIZE` (10 Mo) et `MAX_REQUEST_SIZE` (12 Mo) ; la limite du proxy doit être au moins équivalente.

## 5. Base de données

1. Créer la base et le rôle de production selon [DATABASE.md](DATABASE.md) §1, avec des mots de passe générés et conservés hors dépôt.
2. Sauvegarder l'état existant avant toute migration ([BACKUP_RESTORE.md](BACKUP_RESTORE.md)).
3. Au premier démarrage, Flyway applique V1 à V36. Les migrations déjà appliquées ne doivent pas être modifiées.
4. Le statut définitif de V35/V36 reste une décision métier en attente : voir [BUSINESS_DECISIONS_PENDING.md](BUSINESS_DECISIONS_PENDING.md).
5. Aucun script de données de démonstration ne doit être exécuté en production. Le superadmin initial se crée par [database/admin/create-first-admin.sql](database/admin/create-first-admin.sql) selon [docs/first-admin.md](docs/first-admin.md).

## 6. Procédure de déploiement

1. Vérifier que les validations sont à jour (voir [TESTING.md](TESTING.md) §8).
2. Sauvegarder la base et conserver le jar et le build frontend précédents.
3. Publier le build frontend dans le dossier servi par le proxy.
4. Arrêter le backend, remplacer le jar, démarrer avec le profil `prod`.
5. Contrôler (§7).

## 7. Contrôles après déploiement

- `curl.exe -s -o NUL -w "%{http_code}" https://<domaine>/api/health` doit renvoyer `200`. `/api/health` est public (voir `SecurityConfig`) ; les sondes de santé sont aussi actives (`management.endpoint.health.probes`).
- `https://<domaine>/swagger-ui.html` et `https://<domaine>/api-docs` doivent renvoyer `404` en production (Swagger désactivé par `prod`).
- `https://<domaine>/actuator/health` est exposé (`management.endpoints.web.exposure.include: health,info`) ; ne pas l'exposer publiquement sans filtrage du proxy si ce n'est pas voulu.
- Les réponses d'erreur ne doivent contenir ni trace ni message technique.
- Connexion d'un compte de test, consultation d'un véhicule, puis déconnexion.
- Vérifier les journaux du backend : aucune erreur de démarrage Flyway ni d'exception répétée.

## 8. Retour arrière (rollback)

1. Arrêter le backend.
2. Restaurer le jar précédent et le build frontend précédent.
3. Si une migration a été appliquée et doit être annulée : ne jamais modifier une migration Flyway déjà appliquée. Restaurer la sauvegarde pré-déploiement dans une base neuve ([BACKUP_RESTORE.md](BACKUP_RESTORE.md) §3), puis basculer avec autorisation.
4. Redémarrer le backend avec le jar précédent et vérifier le §7.
5. Consigner l'incident et la cause dans [FINALIZATION_REPORT.md](FINALIZATION_REPORT.md).

## 9. Points non vérifiés

- Aucun Dockerfile applicatif présent ; Compose ne déploie que PostgreSQL.
  La commande Docker est indisponible dans l'environnement de validation :
  `docker compose config`, images et déploiement conteneurisé non exécutés.
- Audit Maven OSV : 162 dépendances, aucune alerte. Le scan OWASP/NVD n'a pas
  de base locale et n'est pas validé ; les plugins de build restent hors audit OSV.
- Restauration locale testée, mais aucune bascule, restauration du serveur réel,
  validation des privilèges minimaux ou du reverse proxy HTTPS effectuée.

- Aucune exécution réelle de déploiement, de reverse proxy ou de restauration sur un serveur.
- L'environnement Docker n'est pas installé sur la machine de travail ; [docker-compose.yml](docker-compose.yml) n'a pas été testé.
- La CI GitHub n'a jamais été exécutée sur le dépôt distant.
