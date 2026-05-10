-- Curvystyle - Seed: Inventory Origins
-- Location: docs/db/inventory/seed_origins.sql
-- Run once after schema creation to populate initial origins.

INSERT INTO inventory.origins (name) VALUES
    ('AliExpress'),
    ('Temu'),
    ('Local'),
    ('Importado'),
    ('Shein')
ON CONFLICT DO NOTHING;
