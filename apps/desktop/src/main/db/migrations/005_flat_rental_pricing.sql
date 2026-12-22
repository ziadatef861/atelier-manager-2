-- Rental list prices now cover the entire booking interval.
-- Preserve saved order/ledger snapshots, including deliberate admin price overrides.
UPDATE items SET rental_basis='booking', updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE rental_basis='night';
