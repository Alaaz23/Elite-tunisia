# Décisions métier en attente — Elite Tunisia

Statut : NEEDS BUSINESS DECISION. Aucune règle n'a été inventée : pour chaque sujet, le comportement actuel du code est conservé et documenté.

| # | Sujet | Comportement actuel | Conséquences techniques | Décision attendue |
|---|---|---|---|---|
| 1 | Politique de remboursement | Historique et service techniques présents, mais aucun appelant de production de `PaymentRefundService.record` ni flux fournisseur de remboursement. | Ne pas présenter le stockage comme un remboursement réel ou une saisie back-office disponible. | Montants, délais, conditions, droits de déclenchement et contrat fournisseur. |
| 2 | Retours tardifs et anticipés | `extraCharges` est saisi à la main lors du retour (`BookingOperationService.recordReturn`, `InvoiceService.createReturnChargeInvoice`). Aucun recalcul automatique. | Pas de tarification automatique ; risque d'erreur de saisie. | Grille tarifaire et déclencheurs (heure limite, délai d'anticipation). |
| 3 | Idempotence R5 / R7 | Les opérations rejouées renvoient 200 (idempotent). | Un rejeu ne produit pas d'erreur mais aucun signal de doublon non plus. | Confirmer 200 idempotent ou 409 explicite. |
| 4 | Annulation client vs administrateur | Client : 409 `BOOKING_ALREADY_CANCELLED` si déjà annulée. Administrateur : 200. | Comportement asymétrique entre les deux rôles. | Aligner ou conserver l'asymétrie. |
| 5 | Statut définitif de V35 et V36 | Appliquées avec succès sur PostgreSQL de test le 30 novembre 2026, non suivies par Git. Historique des autres environnements inconnu. V35 contient des garde-fous `DO $$` qui interrompent sur montants incohérents. | Ne jamais modifier ces fichiers après application (checksum Flyway). | Confirmer le statut dans les autres environnements et valider la migration des données existantes avant déploiement. |
| 6 | Redirection après connexion AGENT | Redirection vers `/admin/bookings` (`defaultTargetFor` dans `login.component.ts`). | Un test couvre cette cible (`auth-forms.spec.ts`). | Confirmer la cible définitive. |
| 7 | Prestataire de paiement réel | Seul le simulateur existe ; il est limité à `dev`/`test` et exclu lorsque `prod` est actif. | Démarrage production bloqué sans implémentation réelle de `PaymentProvider` ; aucun encaissement réel ni remboursement fournisseur validé. | Choisir le prestataire, fournir son contrat/API et les secrets hors dépôt, puis valider les parcours réels en environnement sandbox. |
| 8 | Retour endommagé avec réservation confirmée suivante | Le retour ouvre une maintenance ; la réservation suivante peut rester CONFIRMED. Le départ est désormais refusé si le véhicule n'est pas AVAILABLE. | Aucun départ ne doit contourner la maintenance. Aucune annulation, substitution de véhicule ou replanification automatique n'a été ajoutée. | Définir le traitement de la réservation suivante et la procédure de remise en service. |
| 9 | Canaux de notification (D14) et récupération de compte | Notifications client et mot de passe oublié restent des pages non implémentées. Aucun canal d'envoi opérationnel n'est configuré. | Ne pas simuler un e-mail envoyé ou une récupération réussie. | Valider les canaux, le prestataire d'envoi et fournir sa configuration hors dépôt. |

## Décisions déjà actées (non concernées)

- PENDING ne bloque pas les disponibilités et n'expire pas automatiquement.
- La concurrence est contrôlée à la confirmation.
- Un véhicule avec historique de réservations ne peut pas être supprimé (`VEHICLE_HAS_BOOKINGS`).
- UNAVAILABLE est distinct de l'archivage.
- La facturation intervient après le retour ; chaque période de 24 heures commencée est facturée.
- Le client paie le montant total au moment du paiement (D5).

## Points sécurité à arbitrer (non bloquants)

- `POST /api/auth/register` renvoie 409 si l'e-mail existe : énumération possible de comptes. Choix UX à confirmer.
- Rate limiting (`LoginThrottle`) appliqué à la connexion uniquement, pas à `/register` ni `/refresh`.
- Les access tokens JWT (15 min) ne sont pas révocables côté serveur avant expiration.
