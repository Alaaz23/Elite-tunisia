# Sauvegarde et restauration — Elite Tunisia

Ce document décrit la sauvegarde et la restauration PostgreSQL à partir des scripts présents dans [scripts/](scripts/). **Validation locale exécutée le 30 novembre 2026** sur 127.0.0.1:15432 : sauvegarde de `elite_a4_test`, SHA-256 valide, restauration dans une base nouvelle, V36 et 47 tables vérifiées. Aucune base existante réinitialisée. Voir [FINALIZATION_REPORT.md](FINALIZATION_REPORT.md). La récupération sur le serveur de production reste non exécutée.

Voir aussi : [DATABASE.md](DATABASE.md), [DEPLOYMENT.md](DEPLOYMENT.md).

## 1. Règles

- Le port **5432** (instance principale) est refusé par les deux scripts. Utiliser le port du cluster autorisé (15432 pour le cluster de test).
- Le mot de passe n'est jamais passé en paramètre : il provient de `PGPASSWORD` ou d'un fichier `pgpass` de l'utilisateur. Ne pas l'écrire dans les journaux ni dans le dépôt.
- Une sauvegarde est inutile sans restauration testée : tester la restauration sur une base neuve avant toute opération réelle.
- Ne jamais restaurer par-dessus une base existante : `db-restore.ps1` refuse une cible existante.

## 2. Sauvegarde : `scripts/db-backup.ps1`

Paramètres (source : [db-backup.ps1](scripts/db-backup.ps1)) :

| Paramètre | Obligatoire | Défaut | Rôle |
|---|---|---|---|
| `-Database` | Oui | | Base à sauvegarder |
| `-User` | Oui | | Rôle PostgreSQL |
| `-OutDir` | Oui | | Dossier de sortie (créé si absent) |
| `-HostName` | Non | `127.0.0.1` | Hôte |
| `-Port` | Non | `5432` (refusé par le script) | **Fournir explicitement un port autorisé** |
| `-PgBin` | Non | `C:\Program Files\PostgreSQL\18\bin` | Dossier des outils PostgreSQL |

Exemple (cluster de test) :

```powershell
$env:PGPASSWORD = ''   # NE PAS renseigner en clair : utiliser pgpass ou une saisie sécurisée
.\scripts\db-backup.ps1 -Database et_test_db -User et_test -OutDir D:\sauvegardes -Port 15432
```

Le script :

1. exécute `pg_dump --format=custom --no-owner --no-privileges` ;
2. vérifie le fichier avec `pg_restore --list` ;
3. écrit un fichier `<nom>.sha256` à côté du dump.

Conserver le `.dump` et son `.sha256` ensemble. Une version équivalente en Bash existe dans [db-backup.sh](scripts/db-backup.sh) (`-d`, `-u`, `-o`, `-h`, `-p`).

**Statut : validation locale réussie.** Le dump et son SHA-256 sont conservés hors dépôt.

## 3. Restauration : `scripts/db-restore.ps1`

Paramètres (source : [db-restore.ps1](scripts/db-restore.ps1)) :

| Paramètre | Obligatoire | Rôle |
|---|---|---|
| `-BackupFile` | Oui | Fichier `.dump` |
| `-TargetDatabase` | Oui | Nouvelle base, identifiant ASCII valide de 63 caractères maximum ; casse conservée |
| `-User` | Oui | Rôle PostgreSQL |
| `-Port` | Oui | Port autorisé (pas 5432) |
| `-HostName` | Non | Défaut `127.0.0.1` ; hôte distant refusé sans `-AllowRemote` |
| `-CompareWith` | Non | Base source pour comparer les effectifs de lignes |
| `-DropAfter` | Non | Supprime la base de contrôle après vérification |
| `-PgBin` | Non | Dossier des outils PostgreSQL |

Exemple de test de restauration (base de contrôle jetable) :

```powershell
.\scripts\db-restore.ps1 -BackupFile D:\sauvegardes\et_test_db.dump -TargetDatabase et_restore_check -User et_test -Port 15432 -CompareWith et_test_db -DropAfter
```

Le script :

1. vérifie le SHA-256 si le fichier `.sha256` existe ;
2. refuse une base cible existante ;
3. exécute `pg_restore --no-owner --no-privileges --exit-on-error` ;
4. affiche la dernière version Flyway appliquée (doit être `36` pour un schéma à jour) ;
5. compare les effectifs de lignes si `-CompareWith` est fourni ;
6. supprime la base de contrôle si `-DropAfter` est fourni.

La commande SQL est transmise à psql par entrée standard pour préserver les
guillemets des identifiants sous Windows PowerShell. Un nom à casse mixte a été
restauré avec succès ; une seconde tentative sur cette même cible a été refusée.
Les noms de plus de 63 caractères sont refusés avant toute connexion.
Pendant la validation, `-DropAfter` n'a jamais été utilisé.

Restauration réelle en production : ne jamais restaurer sur la base de production sans autorisation explicite et sans sauvegarde préalable de l'état courant.

## 4. Vérification d'intégrité

1. Le `.sha256` correspond au dump (contrôlé par le script).
2. `pg_restore --list` liste les objets sans erreur (contrôlé par le script à la sauvegarde).
3. Après restauration : `flyway_schema_history` contient les versions attendues et aucune ligne `success = false`.
4. Les effectifs de `-CompareWith` sont identiques.
5. L'application démarre sur la base restaurée (`ddl-auto: validate` ne signale aucune incohérence).

Validation réalisée : effectifs identiques sur 47 tables ; dumps de données
et valeurs de séquences exactement identiques. Les dumps de schéma diffèrent
textuellement par la représentation PostgreSQL des casts varchar[] vers text[] ;
après canonicalisation de ces casts équivalents, le schéma est identique.
Le démarrage applicatif sur la base restaurée n'a pas été exécuté : ne pas le
confondre avec la réussite de pg_restore et des comparaisons.

## 5. Procédure de récupération

1. Arrêter le backend qui pointe vers la base défaillante.
2. Conserver l'état défaillant (copie ou dump) avant toute action.
3. Restaurer le dernier dump valide dans une base neuve (§3), vérifier (§4).
4. Si la restauration est validée et qu'une bascule est autorisée, pointer `DATABASE_URL` vers la base restaurée et redémarrer le backend.
5. Consigner la date, le fichier utilisé, la version Flyway et le résultat dans [FINALIZATION_REPORT.md](FINALIZATION_REPORT.md).

## 6. Sauvegardes Docker et cluster à froid

- [docker-compose.yml](docker-compose.yml) utilise un volume persistant : ne jamais lancer `docker compose down -v` sur un environnement contenant des données.
- [scripts/pg-test-cluster-cold-backup.ps1](scripts/pg-test-cluster-cold-backup.ps1) existe pour le cluster de test. Il n'a pas été validé dans cette passe ; le lire et le tester sur une copie avant usage.

## 7. Journal et stockage

- Les dumps contiennent des données personnelles : les stocker hors dépôt, avec accès restreint.
- Ne pas versionner de `.dump`, de `.sha256` produit à partir de données réelles, ni de `pgpass`.
