# Base de données — Elite Tunisia

Ce document décrit la base PostgreSQL, les migrations Flyway et leur état de validation. **PostgreSQL n'est pas validé dans l'état actuel du projet** : les migrations V1 à V36 n'ont pas été exécutées sur un cluster PostgreSQL accessible (voir [FINALIZATION_REPORT.md](FINALIZATION_REPORT.md)).

Voir aussi : [CONFIGURATION.md](CONFIGURATION.md), [BACKUP_RESTORE.md](BACKUP_RESTORE.md), [TESTING.md](TESTING.md).

## 1. Création de la base et des rôles

Les commandes ci-dessous sont des modèles à exécuter avec `psql` par un administrateur de l'instance. Remplacer les noms par ceux de votre environnement et saisir les mots de passe à l'invite (ne jamais les écrire en clair dans un script ou un fichier du dépôt).

```powershell
$psql = 'C:\Program Files\PostgreSQL\18\bin\psql.exe'
& $psql -h 127.0.0.1 -p <port-autorise> -U <admin-cluster> -d postgres
```

Dans `psql` :

```sql
CREATE ROLE <role-applicatif> LOGIN PASSWORD '<saisie-a-l-invite>';
CREATE DATABASE elite_tunisia OWNER <role-applicatif>;
```

Règles :

- Le port **5432** correspond à l'instance principale : il est interdit pour les tests et les procédures de sauvegarde du projet. Utiliser un port dédié (ex. 15432 pour le cluster de test).
- Les bases de test doivent avoir un nom suffixé `_test` (contrainte de `PostgresTestGuard`).
- Le rôle applicatif ne doit pas être superutilisateur.

## 2. Migrations Flyway

- Les scripts sont dans [database/migrations/migrations/](database/migrations/migrations/) (V1 à V36).
- [backend/pom.xml](backend/pom.xml) copie ce dossier dans le classpath (`db/migration`) au moment du build. Les scripts ne sont donc pas dupliqués dans `backend/src/main/resources`.
- Flyway est activé par défaut (`spring.flyway.enabled: true` dans [application.yml](backend/src/main/resources/application.yml)). Il est désactivé uniquement en profil `test` (H2).
- Au démarrage du backend (profils par défaut, `dev`, `prod`), Flyway applique les migrations non encore appliquées, puis Hibernate valide le schéma (`ddl-auto: validate`).

Liste des migrations présentes (36 fichiers, numérotation continue V1 à V36) :

| Lot | Migrations | Contenu (nom du fichier) |
|---|---|---|
| Fondations | V1 à V2 | schéma initial ; utilisateurs, rôles, permissions, audit |
| Catalogue et réservations | V3 à V9 | catalogue véhicules ; moteur de réservation ; devis ; paiements ; factures ; opérations de réservation ; type de devise des factures |
| Permissions et chauffeurs | V10 à V18 | permissions client (paiement, facturation, annuaire) ; affectations chauffeurs ; champs chauffeur ; permissions gestion chauffeurs ; transferts ; alignements de nullabilité ; permission facturation SUPER_ADMIN |
| Transferts et services | V19 à V20 | cycle de vie des transferts ; permissions du catalogue de services |
| Paiements et véhicules | V21 à V26 | un paiement capturé par devis ; restriction devis ; fondations partenaires ; statut archivé des véhicules ; garanties ; réservations provisoires (holds) |
| Idempotence et factures | V27 à V33 | portée d'idempotence des paiements ; factures uniques par devis et par réservation ; outbox de facturation ; backfill et verrous ; demandes en attente non bloquantes ; FK de paiement vers devis |
| Lecture et remboursements | V34 à V36 | permissions de rapports et de lecture des paiements ; historique des remboursements ; périodes d'indisponibilité de maintenance |

### Statut de validation

| Élément | Statut |
|---|---|
| Présence et numérotation V1 à V36 | PASS (vérifié par listage) |
| Audit statique V34, V35, V36 | PASS (statique, voir [FINALIZATION_REPORT.md](FINALIZATION_REPORT.md)) |
| Exécution Flyway V1 à V36 sur PostgreSQL réel | **BLOCKED** — identifiants `ELITE_POSTGRES_*` absents |
| Cohérence avec les entités JPA sur PostgreSQL réel (`ddl-auto: validate`) | **BLOCKED** — même cause |
| Tests H2 des migrations | Non équivalents à une validation PostgreSQL |

Statut définitif de V35 et V36 : **décision métier en attente** (voir [BUSINESS_DECISIONS_PENDING.md](BUSINESS_DECISIONS_PENDING.md)).

### Règles de modification des migrations

- Ne jamais modifier une migration déjà appliquée sur un environnement réel. Ajouter une nouvelle migration `V37__...sql`.
- Ne pas réutiliser un numéro de version.
- Les fichiers `_DISABLED_V4/V5/V6` et `V11__create_booking_driver_assignments.sql` sous `backend/src/main/resources/db/migration/` sont **hors** du classpath actif : ne pas les considérer comme migrations appliquées. La source de vérité est `database/migrations/migrations/`.

## 3. Initialisation et premier administrateur

1. Le backend applique les migrations au premier démarrage sur une base vide.
2. Le fichier de migration initial ne crée que le catalogue de rôles et de permissions nécessaire à l'authentification.
3. Le premier SUPER_ADMIN se crée avec [database/admin/create-first-admin.sql](database/admin/create-first-admin.sql), procédure décrite dans [docs/first-admin.md](docs/first-admin.md). Le script lit `ELITE_ADMIN_EMAIL` et `ELITE_ADMIN_BCRYPT` dans l'environnement et sort avec le code 3 si un SUPER_ADMIN existe déjà.

Le hash BCrypt doit être généré hors dépôt ; ne pas le versionner avec l'e-mail réel.

## 4. Données de démonstration

- [database/seed/README.md](database/seed/README.md) indique que les scripts de seed de développement ne sont pas encore livrés : seul le catalogue de rôles est créé par les migrations.
- Les données de démonstration H2 sont générées par [seed-h2-demo.mjs](backend/scripts/seed-h2-demo.mjs) pour un usage local. Ce script ne cible pas PostgreSQL.
- Le superadmin de test (`superadmin@example.test`) n'existe que sur le profil `test` (H2), voir [CONFIGURATION.md](CONFIGURATION.md) §5.
- **Aucun compte de démonstration PostgreSQL n'est documenté** : il n'en existe pas dans le dépôt. Ne pas en inventer.

## 5. Connexion à PostgreSQL depuis le backend

Variables (voir [CONFIGURATION.md](CONFIGURATION.md)) :

```powershell
$env:DATABASE_URL = 'jdbc:postgresql://127.0.0.1:<port-autorise>/elite_tunisia'
$env:DATABASE_USERNAME = '<role-applicatif>'
$env:DATABASE_PASSWORD = '<fourni-hors-depot>'
```

## 6. Tests PostgreSQL réels

Commande prévue (Maven, profil `postgres-test`) :

```powershell
cd backend
.\mvnw.cmd -B -ntp -Ppostgres-test verify
```

Prérequis : `ELITE_POSTGRES_TEST=true`, `ELITE_POSTGRES_URL`, `ELITE_POSTGRES_USERNAME`, `ELITE_POSTGRES_PASSWORD`, cluster joignable sur `127.0.0.1:15432`. Détail dans [TESTING.md](TESTING.md).

**Statut : BLOCKED.** Aucun résultat PostgreSQL ne doit être présenté comme validé tant que cette commande n'a pas été exécutée avec succès.

## 7. Contrôles de cohérence

- Vérifier que la dernière version appliquée est V36 : `SELECT version, description, success FROM flyway_schema_history ORDER BY installed_rank DESC LIMIT 5;` (table créée par Flyway).
- En cas d'échec d'une migration (`success = false`), ne pas relancer à l'aveugle : analyser la cause, corriger par une nouvelle migration, puis appliquer `flyway repair` uniquement après validation.
