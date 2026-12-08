-- V35 : historique des remboursements (plusieurs remboursements partiels par paiement).
-- NON APPLIQUÉE : doit être exécutée après V34, uniquement sur autorisation explicite.
-- payments.refunded_amount / refunded_at restent des caches : cumul et date du dernier remboursement,
-- maintenus par PaymentRefundService dans la même transaction que payment_refunds.

CREATE TABLE payment_refunds (
    id            uuid PRIMARY KEY,
    payment_id    uuid NOT NULL,
    amount        numeric(12,3) NOT NULL,
    currency      varchar(3) NOT NULL,
    refunded_at   timestamptz NOT NULL,
    created_at    timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT fk_payment_refunds_payment FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE RESTRICT,
    CONSTRAINT ck_payment_refunds_amount CHECK (amount > 0)
);

CREATE INDEX ix_payment_refunds_payment ON payment_refunds (payment_id);
CREATE INDEX ix_payment_refunds_refunded_at ON payment_refunds (refunded_at);

-- Reprise des données historiques. Aucune date n'est inventée : un paiement avec un montant remboursé
-- sans date de remboursement, ou dont le cumul dépasse le montant, interrompt la migration pour arbitrage manuel.
-- Limite : l'historique antérieur à V35 n'a qu'un seul total et une seule date ; il est repris en une ligne par paiement.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM payments WHERE refunded_amount > 0 AND refunded_at IS NULL) THEN
        RAISE EXCEPTION 'V35: des paiements ont refunded_amount > 0 sans refunded_at ; renseigner la date avant de migrer';
    END IF;
    IF EXISTS (SELECT 1 FROM payments WHERE refunded_amount > amount) THEN
        RAISE EXCEPTION 'V35: des paiements ont un remboursement cumulé supérieur au montant ; corriger avant de migrer';
    END IF;
END $$;

INSERT INTO payment_refunds (id, payment_id, amount, currency, refunded_at)
SELECT gen_random_uuid(), p.id, p.refunded_amount, p.currency, p.refunded_at
FROM payments p
WHERE p.refunded_amount > 0;
