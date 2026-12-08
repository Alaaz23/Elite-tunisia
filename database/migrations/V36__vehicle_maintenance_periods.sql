-- V36 : historique des périodes de maintenance des véhicules.
-- NON APPLIQUÉE : doit être exécutée après V35, uniquement sur autorisation explicite.
-- Une période est ouverte lorsque le véhicule passe au statut MAINTENANCE et fermée à la sortie de ce statut.
-- Append-only côté applicatif : aucune ligne n'est supprimée ; un véhicule avec historique ne peut pas être supprimé.

CREATE TABLE vehicle_maintenance_periods (
    id                  uuid PRIMARY KEY,
    vehicle_id          uuid NOT NULL,
    started_at          timestamptz NOT NULL DEFAULT now(),
    started_by_user_id  uuid NOT NULL,
    ended_at            timestamptz,
    ended_by_user_id    uuid,
    CONSTRAINT fk_vmp_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE RESTRICT,
    CONSTRAINT fk_vmp_started_by FOREIGN KEY (started_by_user_id) REFERENCES users(id) ON DELETE RESTRICT,
    CONSTRAINT fk_vmp_ended_by FOREIGN KEY (ended_by_user_id) REFERENCES users(id) ON DELETE RESTRICT,
    CONSTRAINT ck_vmp_period CHECK (ended_at IS NULL OR ended_at >= started_at),
    CONSTRAINT ck_vmp_end_consistency CHECK ((ended_at IS NULL) = (ended_by_user_id IS NULL))
);

CREATE INDEX ix_vmp_vehicle ON vehicle_maintenance_periods (vehicle_id, started_at);

-- Une seule période ouverte par véhicule.
CREATE UNIQUE INDEX ux_vmp_open_period ON vehicle_maintenance_periods (vehicle_id) WHERE ended_at IS NULL;
