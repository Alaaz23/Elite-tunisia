# Audit de sécurité

## Continuation du 30 novembre 2026

Référence des exécutions : [FINALIZATION_REPORT.md](FINALIZATION_REPORT.md).
Les résultats plus anciens ci-dessous sont historiques.

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| — | — | — | — | Aucune nouvelle vulnérabilité exploitable confirmée dans la revue statique ciblée | — |

- Revue restante : accès/isolation, fichiers, redirections et configuration
  production. Non exhaustive ; aucun pentest ni validation HTTPS du serveur réel.
- Le simulateur exclu de production a été corrigé/testé dans la passe précédente.
- Garde opérationnelle ajoutée : le départ ne peut pas convertir un véhicule
  MAINTENANCE, UNAVAILABLE, ARCHIVED, RENTED ou RESERVED en RENTED.
  Cinq cas unitaires et un scénario PostgreSQL dédié couvrent le refus sans écriture.
- Credentials E2E : pas de secret par défaut ; lecture à la demande,
  erreur explicite si absent. Le runner n'arrête pas de backend préexistant
  et restaure l'environnement même en cas d'échec de nettoyage.
- `npm audit` complet : zéro vulnérabilité.
- Maven : 111 dépendances runtime et 51 supplémentaires de test interrogées
  via OSV, zéro alerte. Seules les coordonnées publiques nom/version ont été
  transmises, pas le code, le module applicatif ni les credentials.
- `dependency-check-maven:13.0.0:check` : échec `NoDataException` avec mise à
  jour désactivée et aucune base locale. Ce scan NVD n'est pas une validation
  réussie ; OSV ne remplace pas une couverture exhaustive NVD et des plugins.
- Les fichiers SQL de comparaison de restauration ont été supprimés.
  Le dump vérifié reste hors dépôt dans le dossier de session.

Restent : serveur HTTPS/proxy réel, pentest, privilèges minimaux PostgreSQL,
politiques de notification/récupération de compte et fournisseur de paiement réel.

Date : 2026-11-18. Revue statique et tests existants. Aucun test d'intrusion n'a été mené.

Figures de référence (relance de cette session) : backend H2 410 tests exécutés, 0 échec, 0 erreur, 16 ignorés (tests PostgreSQL réels non activés) ; Angular 27 fichiers, 143 tests réussis ; build Angular production réussi. Les validations PostgreSQL réelles et E2E ne sont **pas validées**. Les tests H2 ne valent pas validation PostgreSQL.

## Vérifications effectuées

| Point | Constat | Preuve |
|---|---|---|
| Secrets dans le code | Aucun secret de production. Le secret JWT de test est explicitement de test. | `backend/src/main/resources/application-test.yml:28` |
| Secrets de prod | Injectés par variables d'environnement | `application.yml:7,42`, `application-prod.yml:8,13` |
| Messages d'erreur | Masqués en prod (`include-message: never`) | `application.yml` (revue du rapport technique) |
| JPA | `ddl-auto: validate`, `open-in-view: false` | `application.yml` |
| Contrôle des accès | Tests de balayage des endpoints réussis | `EndpointAuthorizationSweepTest` (suite backend) |
| Durcissement prod | Test de profil réussi | `ProductionProfileHardeningTest` |
| En-têtes HTTP | Test réussi | `SecurityHeadersTest` |
| Paiements | Verrouillage Booking→Quote, idempotence après verrou, statut inconnu conservé en `PENDING` | `PaymentService.java` (revue du rapport technique) |
| Dépendances frontend | `npm audit --omit=dev` : 0 vulnérabilité | `lot7-npm-audit-prod.log` |
| Dépendances frontend (dev) | Audit complet, à reprendre | `lot7-npm-audit-full.log` |
| Endpoints admin rapports/paiements | Permissions testées : 401 anonyme, 403 sans `reports:read` / `payments:read`, 403 client ; 404 `PAYMENT_NOT_FOUND` | `AdminReportControllerTest`, `AdminPaymentControllerTest` |
| Non-divulgation paiements admin | Réponse de liste sans `idempotency`, `rawPayload`, `providerPayload`, `passwordHash` (test sur le corps brut) | `AdminPaymentControllerTest.paymentResponsesDoNotDiscloseIdempotencyKeyOrProviderPayloads` ; `PaymentView` exclut `idempotencyKey` (`AdminPaymentService.java`) |
| `transactionRef` | Retiré de la réponse admin (`PaymentView`) : aucun écran administrateur ne l'affiche et il n'est pas nécessaire au rapprochement côté lecture seule. Il reste exposé dans le parcours client (`CustomerPaymentController`), inchangé. Test de non-divulgation : `AdminPaymentControllerTest`. Les payloads bruts du prestataire ne sont jamais exposés. | `AdminPaymentService.java` (`PaymentView`) |

| Accès anonymes publics | Seules règles `permitAll` métier : `GET /api/bookings/policy`, `POST /api/bookings/quote-preview`, `GET /api/services` (catalogue actif uniquement), `GET /api/vehicles/**`, `/api/brands/**`, `/api/categories/**`, `GET /api/files/**`, plus documentation et health. `GET /api/services` est limité à cette méthode et à ce chemin exact. | `SecurityConfig.java` (lignes 83 à 90) ; `PublicServiceControllerTest` |

Note : la non-divulgation des événements de paiement (`EventView.message`) n'est pas encore couverte par un test de contenu ; à vérifier avec les messages réels avant production.

## Risques restants

1. **HTTPS et CORS** : non vérifiés en environnement réel de production (pas de reverse proxy testé).
2. **Gestion des tokens** : durée de vie, rotation et révocation du JWT non validées par un test dédié.
3. **Fichiers et données sensibles** : aucun contrôle de téléversement de fichiers audité dans cette session.
4. **Logs et audit** : présence confirmée par le code, non vérifiée sur un volume réel ni pour l'absence de données personnelles dans les logs.
5. **Dépendances backend** : `mvn dependency-check` non exécuté.
6. **Pas de test d'intrusion**.
7. **Fichiers de mots de passe locaux** : des identifiants de test existent hors dépôt (`%USERPROFILE%`). Ne jamais les versionner.

## Mise à jour lot J (2026-11-19)
- Contrôle statique inchangé : aucune faille confirmée. Tests CSRF, CORS et autorisation endpoint par endpoint non encore ajoutés.
- CSP reste en Report-Only ; aucune activation sans analyse des ressources inline.
- Dépendances backend : analyse non exécutée (toujours ouvert).

## Actions correctives à réaliser avant production

- Exécuter une analyse de dépendances backend (OWASP dependency-check ou équivalent).
- Ajouter des tests de révocation et d'expiration JWT.
- Vérifier CORS et HTTPS sur l'environnement cible.
- Auditer la politique de logs (aucune donnée de paiement ou de carte).

Aucune vulnérabilité critique connue n'a été identifiée dans le code revu. Le statut sécurité reste **non démontré** pour les points 1 à 6.
