ALTER TABLE items ADD COLUMN rental_basis TEXT NOT NULL DEFAULT 'booking' CHECK(rental_basis IN ('booking','night'));
ALTER TABLE items ADD COLUMN cancellation_fee INTEGER CHECK(cancellation_fee IS NULL OR cancellation_fee>=0);
ALTER TABLE items ADD COLUMN damage_fee INTEGER CHECK(damage_fee IS NULL OR damage_fee>=0);
ALTER TABLE order_lines ADD COLUMN rental_nights INTEGER NOT NULL DEFAULT 1 CHECK(rental_nights>=1);
ALTER TABLE order_lines ADD COLUMN cancellation_fee INTEGER CHECK(cancellation_fee IS NULL OR cancellation_fee>=0);
ALTER TABLE order_lines ADD COLUMN damage_fee INTEGER CHECK(damage_fee IS NULL OR damage_fee>=0);
