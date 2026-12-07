ALTER TABLE ingredients DROP CONSTRAINT nonnegative_stock;--> statement-breakpoint
ALTER TABLE ingredients ADD CONSTRAINT basket_scoped_stock_deficit
  CHECK (quantity >= 0 OR COALESCE(data->>'basketStockDeficit', '') = 'true');--> statement-breakpoint
CREATE FUNCTION guard_basket_stock_deficit() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.quantity < 0 AND current_setting('app.basket_deficit_ingredient', true) IS DISTINCT FROM NEW.id THEN
    IF TG_OP = 'INSERT' OR NEW.quantity < OLD.quantity THEN
      RAISE EXCEPTION 'Basket production authorization is required to create or deepen a stock deficit.';
    END IF;
  END IF;
  RETURN NEW;
END $$;--> statement-breakpoint
CREATE TRIGGER basket_stock_deficit_write BEFORE INSERT OR UPDATE OF quantity ON ingredients
FOR EACH ROW EXECUTE FUNCTION guard_basket_stock_deficit();
