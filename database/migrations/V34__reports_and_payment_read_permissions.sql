-- V34 : permissions de consultation des rapports et des paiements (lecture seule).
-- Attribution : SUPER_ADMIN (toutes permissions), MANAGER et ACCOUNTANT pour les rapports,
-- ACCOUNTANT pour les paiements. À confirmer avec le métier si l'attribution doit changer ;
-- aucune écriture n'est associée à ces permissions.

INSERT INTO permissions (permission_key, description) VALUES
    ('reports:read', 'Consulter les rapports et statistiques'),
    ('payments:read', 'Consulter les paiements (lecture seule)');

INSERT INTO role_permissions (role_key, permission_key) VALUES
    ('SUPER_ADMIN', 'reports:read'),
    ('SUPER_ADMIN', 'payments:read'),
    ('MANAGER', 'reports:read'),
    ('ACCOUNTANT', 'reports:read'),
    ('ACCOUNTANT', 'payments:read');
