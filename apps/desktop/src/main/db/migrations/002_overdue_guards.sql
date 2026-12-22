DROP TRIGGER booking_no_overlap_insert;
DROP TRIGGER booking_no_overlap_update;
CREATE TRIGGER booking_no_overlap_insert BEFORE INSERT ON bookings WHEN NEW.active=1 BEGIN
 SELECT RAISE(ABORT,'booking_overlap') WHERE EXISTS(
 SELECT 1 FROM bookings b JOIN order_lines l ON l.id=b.order_line_id
 WHERE b.item_id=NEW.item_id AND b.active=1 AND b.block_start<=NEW.block_end
 AND MAX(b.block_end, CASE WHEN l.line_status='picked_up' AND l.due_date<cairo_today() THEN date(cairo_today(),'+'||b.cleaning_days||' days') ELSE b.block_end END)>=NEW.block_start);
END;
CREATE TRIGGER booking_no_overlap_update BEFORE UPDATE ON bookings WHEN NEW.active=1 BEGIN
 SELECT RAISE(ABORT,'booking_overlap') WHERE EXISTS(
 SELECT 1 FROM bookings b JOIN order_lines l ON l.id=b.order_line_id
 WHERE b.id<>NEW.id AND b.item_id=NEW.item_id AND b.active=1 AND b.block_start<=NEW.block_end
 AND MAX(b.block_end, CASE WHEN l.line_status='picked_up' AND l.due_date<cairo_today() THEN date(cairo_today(),'+'||b.cleaning_days||' days') ELSE b.block_end END)>=NEW.block_start);
END;
