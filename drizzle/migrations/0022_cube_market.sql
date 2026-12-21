
CREATE OR REPLACE FUNCTION public.is_market_moderator(_uid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _uid AND role IN ('admin', 'moderator'))
$$;
REVOKE ALL ON FUNCTION public.is_market_moderator(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_market_moderator(uuid) TO authenticated, service_role;

-- ===== Shops =====
CREATE TABLE public.shops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 60),
  username text NOT NULL CHECK (username ~ '^[a-z0-9_]{3,30}$'),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 2000),
  logo_path text,
  cover_path text,
  categories text[] NOT NULL DEFAULT '{}',
  contacts text NOT NULL DEFAULT '' CHECK (char_length(contacts) <= 500),
  working_hours text NOT NULL DEFAULT '' CHECK (char_length(working_hours) <= 300),
  delivery_terms text NOT NULL DEFAULT '' CHECK (char_length(delivery_terms) <= 1000),
  payment_terms text NOT NULL DEFAULT '' CHECK (char_length(payment_terms) <= 1000),
  theme jsonb NOT NULL DEFAULT '{}',
  settings jsonb NOT NULL DEFAULT '{}',
  community_id uuid REFERENCES public.conversations(id) ON DELETE SET NULL,
  rating_avg numeric NOT NULL DEFAULT 0,
  rating_count integer NOT NULL DEFAULT 0,
  is_blocked boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX shops_username_idx ON public.shops (username);
CREATE INDEX shops_community_idx ON public.shops (community_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shops TO authenticated;
GRANT ALL ON public.shops TO service_role;
ALTER TABLE public.shops ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.shop_staff (
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'operator' CHECK (role IN ('manager', 'operator')),
  can_products boolean NOT NULL DEFAULT false,
  can_orders boolean NOT NULL DEFAULT true,
  can_stock boolean NOT NULL DEFAULT false,
  can_finance boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (shop_id, user_id)
);
CREATE INDEX shop_staff_user_idx ON public.shop_staff (user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shop_staff TO authenticated;
GRANT ALL ON public.shop_staff TO service_role;
ALTER TABLE public.shop_staff ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.shop_can(_shop_id uuid, _uid uuid, _permission text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _uid IS NOT NULL AND (
    EXISTS (SELECT 1 FROM public.shops s WHERE s.id = _shop_id AND s.owner_id = _uid)
    OR EXISTS (SELECT 1 FROM public.shop_staff st WHERE st.shop_id = _shop_id AND st.user_id = _uid AND CASE _permission
      WHEN 'products' THEN st.can_products WHEN 'orders' THEN st.can_orders WHEN 'stock' THEN st.can_stock WHEN 'finance' THEN st.can_finance
      WHEN 'member' THEN true ELSE false END))
$$;
REVOKE ALL ON FUNCTION public.shop_can(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shop_can(uuid, uuid, text) TO authenticated, service_role;

CREATE POLICY "Signed-in users see shops" ON public.shops FOR SELECT TO authenticated USING (NOT is_blocked OR owner_id = (select auth.uid()));
CREATE POLICY "A user opens one own shop" ON public.shops FOR INSERT TO authenticated WITH CHECK (owner_id = (select auth.uid()));
CREATE POLICY "Owner edits own shop" ON public.shops FOR UPDATE TO authenticated USING (owner_id = (select auth.uid())) WITH CHECK (owner_id = (select auth.uid()));
CREATE POLICY "Owner deletes own shop" ON public.shops FOR DELETE TO authenticated USING (owner_id = (select auth.uid()));

CREATE POLICY "Staff member or owner sees staff" ON public.shop_staff FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR shop_id IN (SELECT id FROM public.shops WHERE owner_id = (select auth.uid())));
CREATE POLICY "Owner adds staff" ON public.shop_staff FOR INSERT TO authenticated
  WITH CHECK (shop_id IN (SELECT id FROM public.shops WHERE owner_id = (select auth.uid())) AND user_id <> (select auth.uid()));
CREATE POLICY "Owner changes staff" ON public.shop_staff FOR UPDATE TO authenticated
  USING (shop_id IN (SELECT id FROM public.shops WHERE owner_id = (select auth.uid())))
  WITH CHECK (shop_id IN (SELECT id FROM public.shops WHERE owner_id = (select auth.uid())) AND user_id <> (select auth.uid()));
CREATE POLICY "Owner removes staff or staff leaves" ON public.shop_staff FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()) OR shop_id IN (SELECT id FROM public.shops WHERE owner_id = (select auth.uid())));

CREATE OR REPLACE FUNCTION public.market_forbidden(_text text) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT lower(coalesce(_text, '')) ~ '(наркот|героин|кокаин|амфетамин|мефедрон|марихуан|гашиш|спайс|закладк|оружи|пистолет|автомат калаш|патрон|взрывчат|поддельн.*(паспорт|документ|диплом)|краден|контрафакт|порно|эскорт|интим.услуг|органы человека|narcotic|cocaine|heroin|firearm|explosive|fake passport|counterfeit|stolen)'
$$;

CREATE OR REPLACE FUNCTION public.guard_shop() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _rpc boolean := COALESCE(current_setting('cube.market_rpc', true), '') = '1';
BEGIN
  NEW.username := lower(btrim(NEW.username));
  NEW.updated_at := now();
  IF _uid IS NULL OR _rpc THEN RETURN NEW; END IF;
  IF public.market_forbidden(NEW.name || ' ' || NEW.description) THEN RAISE EXCEPTION 'MARKET_FORBIDDEN'; END IF;
  IF pg_column_size(NEW.theme) > 20000 OR pg_column_size(NEW.settings) > 4000 OR cardinality(NEW.categories) > 30 THEN RAISE EXCEPTION 'Shop data is too large'; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.rating_avg := 0; NEW.rating_count := 0; NEW.is_blocked := false;
    IF NEW.community_id IS NOT NULL THEN RAISE EXCEPTION 'Link the community after the shop is created'; END IF;
    RETURN NEW;
  END IF;
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id OR NEW.rating_avg IS DISTINCT FROM OLD.rating_avg OR NEW.rating_count IS DISTINCT FROM OLD.rating_count
     OR NEW.is_blocked IS DISTINCT FROM OLD.is_blocked THEN
    RAISE EXCEPTION 'Rating, owner and moderation state cannot be edited';
  END IF;
  IF NEW.community_id IS DISTINCT FROM OLD.community_id AND NEW.community_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM public.conversations c WHERE c.id = NEW.community_id AND c.type = 'community' AND c.created_by = _uid) THEN
    RAISE EXCEPTION 'Only your own community can be linked';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_shop BEFORE INSERT OR UPDATE ON public.shops FOR EACH ROW EXECUTE FUNCTION public.guard_shop();

-- ===== Listings: one record is both a catalogue product and an ad =====
CREATE TABLE public.listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  shop_id uuid REFERENCES public.shops(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 3 AND 120),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 5000),
  category text NOT NULL,
  shop_category text NOT NULL DEFAULT '' CHECK (char_length(shop_category) <= 60),
  price numeric NOT NULL CHECK (price >= 0 AND price <= 1000000000),
  discount_price numeric CHECK (discount_price IS NULL OR (discount_price >= 0 AND discount_price < price)),
  condition text NOT NULL DEFAULT 'new' CHECK (condition IN ('new', 'used')),
  attributes jsonb NOT NULL DEFAULT '[]',
  sizes text[] NOT NULL DEFAULT '{}',
  colors text[] NOT NULL DEFAULT '{}',
  stock integer CHECK (stock IS NULL OR stock >= 0),
  delivery text NOT NULL DEFAULT '' CHECK (char_length(delivery) <= 500),
  region text NOT NULL DEFAULT '' CHECK (char_length(region) <= 80),
  photos text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'hidden', 'archived', 'blocked')),
  in_feed boolean NOT NULL DEFAULT true,
  views_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX listings_feed_idx ON public.listings (status, in_feed, created_at DESC, id);
CREATE INDEX listings_seller_idx ON public.listings (seller_id, created_at DESC);
CREATE INDEX listings_shop_idx ON public.listings (shop_id, created_at DESC);
CREATE INDEX listings_category_idx ON public.listings (category);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.listings TO authenticated;
GRANT ALL ON public.listings TO service_role;
ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Active listings are visible, hidden ones to their seller" ON public.listings FOR SELECT TO authenticated
  USING (status = 'active' OR seller_id = (select auth.uid()) OR (shop_id IS NOT NULL AND public.shop_can(shop_id, (select auth.uid()), 'products')));
CREATE POLICY "Seller or shop staff adds listings" ON public.listings FOR INSERT TO authenticated
  WITH CHECK ((shop_id IS NULL AND seller_id = (select auth.uid())) OR (shop_id IS NOT NULL AND public.shop_can(shop_id, (select auth.uid()), 'products')));
CREATE POLICY "Seller or shop staff edits listings" ON public.listings FOR UPDATE TO authenticated
  USING ((shop_id IS NULL AND seller_id = (select auth.uid())) OR (shop_id IS NOT NULL AND public.shop_can(shop_id, (select auth.uid()), 'products')))
  WITH CHECK ((shop_id IS NULL AND seller_id = (select auth.uid())) OR (shop_id IS NOT NULL AND public.shop_can(shop_id, (select auth.uid()), 'products')));
CREATE POLICY "Seller or shop staff deletes listings" ON public.listings FOR DELETE TO authenticated
  USING ((shop_id IS NULL AND seller_id = (select auth.uid())) OR (shop_id IS NOT NULL AND public.shop_can(shop_id, (select auth.uid()), 'products')));

CREATE TABLE public.listing_private (
  listing_id uuid PRIMARY KEY REFERENCES public.listings(id) ON DELETE CASCADE,
  cost_price numeric CHECK (cost_price IS NULL OR cost_price >= 0)
);
GRANT SELECT, INSERT, UPDATE ON public.listing_private TO authenticated;
GRANT ALL ON public.listing_private TO service_role;
ALTER TABLE public.listing_private ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Shop reads own cost" ON public.listing_private FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.listings l WHERE l.id = listing_id AND l.shop_id IS NOT NULL AND public.shop_can(l.shop_id, (select auth.uid()), 'products')));
CREATE POLICY "Shop sets own cost" ON public.listing_private FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.listings l WHERE l.id = listing_id AND l.shop_id IS NOT NULL AND public.shop_can(l.shop_id, (select auth.uid()), 'products')));
CREATE POLICY "Shop changes own cost" ON public.listing_private FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.listings l WHERE l.id = listing_id AND l.shop_id IS NOT NULL AND public.shop_can(l.shop_id, (select auth.uid()), 'products')))
  WITH CHECK (EXISTS (SELECT 1 FROM public.listings l WHERE l.id = listing_id AND l.shop_id IS NOT NULL AND public.shop_can(l.shop_id, (select auth.uid()), 'products')));

CREATE TABLE public.stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  listing_id uuid REFERENCES public.listings(id) ON DELETE SET NULL,
  listing_title text NOT NULL DEFAULT '',
  kind text NOT NULL CHECK (kind IN ('receipt', 'writeoff', 'sale', 'return', 'adjust')),
  quantity integer NOT NULL,
  unit_cost numeric,
  note text NOT NULL DEFAULT '',
  order_id uuid,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX stock_movements_shop_idx ON public.stock_movements (shop_id, created_at DESC);
CREATE INDEX stock_movements_listing_idx ON public.stock_movements (listing_id);
GRANT SELECT ON public.stock_movements TO authenticated;
GRANT ALL ON public.stock_movements TO service_role;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Shop reads own stock journal" ON public.stock_movements FOR SELECT TO authenticated USING (public.shop_can(shop_id, (select auth.uid()), 'stock'));

CREATE OR REPLACE FUNCTION public.guard_listing() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _rpc boolean := COALESCE(current_setting('cube.market_rpc', true), '') = '1'; _owner uuid;
BEGIN
  NEW.updated_at := now();
  IF NEW.shop_id IS NOT NULL THEN
    SELECT owner_id INTO _owner FROM public.shops WHERE id = NEW.shop_id;
    NEW.seller_id := _owner;
  ELSE
    NEW.stock := NULL;
  END IF;
  IF _uid IS NULL OR _rpc THEN RETURN NEW; END IF;
  IF public.market_forbidden(NEW.title || ' ' || NEW.description) THEN RAISE EXCEPTION 'MARKET_FORBIDDEN'; END IF;
  IF cardinality(NEW.photos) > 10 OR cardinality(NEW.sizes) > 30 OR cardinality(NEW.colors) > 30 OR pg_column_size(NEW.attributes) > 6000 THEN RAISE EXCEPTION 'Listing data is too large'; END IF;
  IF EXISTS (SELECT 1 FROM unnest(NEW.photos) p WHERE p NOT LIKE _uid::text || '/%' AND (TG_OP = 'INSERT' OR NOT (p = ANY (OLD.photos)))) THEN RAISE EXCEPTION 'Photos must be your own uploads'; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.views_count := 0;
    IF NEW.status = 'blocked' THEN RAISE EXCEPTION 'Not allowed'; END IF;
    IF (SELECT count(*) FROM public.listings WHERE seller_id = NEW.seller_id AND created_at > now() - interval '1 hour') >= 40 THEN RAISE EXCEPTION 'MARKET_TOO_MANY'; END IF;
    RETURN NEW;
  END IF;
  IF NEW.shop_id IS DISTINCT FROM OLD.shop_id OR NEW.seller_id IS DISTINCT FROM OLD.seller_id OR NEW.views_count IS DISTINCT FROM OLD.views_count
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Seller, shop and view count cannot be edited';
  END IF;
  IF (OLD.status = 'blocked' OR NEW.status = 'blocked') AND NEW.status IS DISTINCT FROM OLD.status THEN RAISE EXCEPTION 'MARKET_BLOCKED'; END IF;
  IF NEW.shop_id IS NOT NULL AND NEW.stock IS DISTINCT FROM OLD.stock THEN RAISE EXCEPTION 'Stock changes go through the stock journal'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_listing BEFORE INSERT OR UPDATE ON public.listings FOR EACH ROW EXECUTE FUNCTION public.guard_listing();

CREATE OR REPLACE FUNCTION public.log_initial_stock() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.shop_id IS NOT NULL AND COALESCE(NEW.stock, 0) > 0 THEN
    INSERT INTO public.stock_movements (shop_id, listing_id, listing_title, kind, quantity, created_by) VALUES (NEW.shop_id, NEW.id, NEW.title, 'receipt', NEW.stock, auth.uid());
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER log_initial_stock AFTER INSERT ON public.listings FOR EACH ROW EXECUTE FUNCTION public.log_initial_stock();

CREATE TABLE public.listing_favorites (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, listing_id)
);
CREATE INDEX listing_favorites_listing_idx ON public.listing_favorites (listing_id);
GRANT SELECT, INSERT, DELETE ON public.listing_favorites TO authenticated;
GRANT ALL ON public.listing_favorites TO service_role;
ALTER TABLE public.listing_favorites ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own favourites: read" ON public.listing_favorites FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Own favourites: add" ON public.listing_favorites FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Own favourites: remove" ON public.listing_favorites FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.listing_views (
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  viewed_on date NOT NULL DEFAULT current_date,
  PRIMARY KEY (listing_id, user_id, viewed_on)
);
CREATE INDEX listing_views_user_idx ON public.listing_views (user_id);
GRANT ALL ON public.listing_views TO service_role;
ALTER TABLE public.listing_views ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.cart_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity BETWEEN 1 AND 99),
  size text NOT NULL DEFAULT '',
  color text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, listing_id, size, color)
);
CREATE INDEX cart_items_listing_idx ON public.cart_items (listing_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cart_items TO authenticated;
GRANT ALL ON public.cart_items TO service_role;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own cart: read" ON public.cart_items FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Own cart: add shop products" ON public.cart_items FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()) AND EXISTS (SELECT 1 FROM public.listings l WHERE l.id = listing_id AND l.shop_id IS NOT NULL AND l.status = 'active' AND l.seller_id <> (select auth.uid())));
CREATE POLICY "Own cart: change" ON public.cart_items FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Own cart: remove" ON public.cart_items FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

-- ===== Orders =====
CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  number bigint GENERATED ALWAYS AS IDENTITY (START WITH 1001),
  buyer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'confirmed', 'assembling', 'ready', 'shipped', 'completed', 'cancelled')),
  total numeric NOT NULL CHECK (total >= 0),
  comment text NOT NULL DEFAULT '' CHECK (char_length(comment) <= 1000),
  client_id uuid NOT NULL,
  conversation_id uuid REFERENCES public.conversations(id) ON DELETE SET NULL,
  payment_received boolean NOT NULL DEFAULT false,
  payment_confirmed_at timestamptz,
  refunded boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  cancelled_at timestamptz,
  cancelled_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (buyer_id, client_id)
);
CREATE INDEX orders_shop_idx ON public.orders (shop_id, created_at DESC);
CREATE INDEX orders_buyer_idx ON public.orders (buyer_id, created_at DESC);
CREATE INDEX orders_conversation_idx ON public.orders (conversation_id);
GRANT SELECT ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Buyer and the shop read the order" ON public.orders FOR SELECT TO authenticated
  USING (buyer_id = (select auth.uid()) OR public.shop_can(shop_id, (select auth.uid()), 'orders'));

CREATE TABLE public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  listing_id uuid REFERENCES public.listings(id) ON DELETE SET NULL,
  title text NOT NULL,
  photo text,
  price numeric NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  size text NOT NULL DEFAULT '',
  color text NOT NULL DEFAULT ''
);
CREATE INDEX order_items_order_idx ON public.order_items (order_id);
CREATE INDEX order_items_listing_idx ON public.order_items (listing_id);
GRANT SELECT ON public.order_items TO authenticated;
GRANT ALL ON public.order_items TO service_role;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Order items follow the order" ON public.order_items FOR SELECT TO authenticated USING (order_id IN (SELECT id FROM public.orders));

CREATE TABLE public.order_item_costs (
  order_item_id uuid PRIMARY KEY REFERENCES public.order_items(id) ON DELETE CASCADE,
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  cost_price numeric
);
CREATE INDEX order_item_costs_shop_idx ON public.order_item_costs (shop_id);
GRANT SELECT ON public.order_item_costs TO authenticated;
GRANT ALL ON public.order_item_costs TO service_role;
ALTER TABLE public.order_item_costs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Shop finance reads sold cost" ON public.order_item_costs FOR SELECT TO authenticated USING (public.shop_can(shop_id, (select auth.uid()), 'finance'));

CREATE TABLE public.shop_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
  amount numeric NOT NULL CHECK (amount > 0),
  spent_on date NOT NULL DEFAULT current_date,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX shop_expenses_shop_idx ON public.shop_expenses (shop_id, spent_on DESC);
GRANT SELECT, INSERT, DELETE ON public.shop_expenses TO authenticated;
GRANT ALL ON public.shop_expenses TO service_role;
ALTER TABLE public.shop_expenses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Shop finance reads expenses" ON public.shop_expenses FOR SELECT TO authenticated USING (public.shop_can(shop_id, (select auth.uid()), 'finance'));
CREATE POLICY "Shop finance adds expenses" ON public.shop_expenses FOR INSERT TO authenticated WITH CHECK (public.shop_can(shop_id, (select auth.uid()), 'finance') AND created_by = (select auth.uid()));
CREATE POLICY "Shop finance removes expenses" ON public.shop_expenses FOR DELETE TO authenticated USING (public.shop_can(shop_id, (select auth.uid()), 'finance'));

-- ===== Reviews and reports =====
CREATE TABLE public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  buyer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  quality integer NOT NULL CHECK (quality BETWEEN 1 AND 5),
  service integer NOT NULL CHECK (service BETWEEN 1 AND 5),
  body text NOT NULL DEFAULT '' CHECK (char_length(body) <= 3000),
  photos text[] NOT NULL DEFAULT '{}',
  reply text,
  replied_at timestamptz,
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'hidden')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reviews_shop_idx ON public.reviews (shop_id, created_at DESC);
CREATE INDEX reviews_buyer_idx ON public.reviews (buyer_id);
GRANT SELECT ON public.reviews TO authenticated;
GRANT ALL ON public.reviews TO service_role;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Published reviews are visible" ON public.reviews FOR SELECT TO authenticated
  USING (status = 'published' OR buyer_id = (select auth.uid()) OR (select public.is_market_moderator((select auth.uid()))));

CREATE TABLE public.market_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  listing_id uuid REFERENCES public.listings(id) ON DELETE CASCADE,
  shop_id uuid REFERENCES public.shops(id) ON DELETE CASCADE,
  review_id uuid REFERENCES public.reviews(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 1 AND 80),
  details text NOT NULL DEFAULT '' CHECK (char_length(details) <= 1000),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(listing_id, shop_id, review_id) = 1)
);
CREATE INDEX market_reports_status_idx ON public.market_reports (status, created_at DESC);
CREATE INDEX market_reports_reporter_idx ON public.market_reports (reporter_id);
CREATE INDEX market_reports_listing_idx ON public.market_reports (listing_id);
CREATE INDEX market_reports_shop_idx ON public.market_reports (shop_id);
CREATE INDEX market_reports_review_idx ON public.market_reports (review_id);
GRANT SELECT, INSERT ON public.market_reports TO authenticated;
GRANT ALL ON public.market_reports TO service_role;
ALTER TABLE public.market_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Reporter and moderators read reports" ON public.market_reports FOR SELECT TO authenticated
  USING (reporter_id = (select auth.uid()) OR (select public.is_market_moderator((select auth.uid()))));
CREATE POLICY "Signed-in users report" ON public.market_reports FOR INSERT TO authenticated
  WITH CHECK (reporter_id = (select auth.uid()) AND status = 'open');

CREATE OR REPLACE FUNCTION public.limit_market_reports() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF (SELECT count(*) FROM public.market_reports WHERE reporter_id = NEW.reporter_id AND created_at > now() - interval '1 hour') >= 15 THEN RAISE EXCEPTION 'MARKET_TOO_MANY'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER limit_market_reports BEFORE INSERT ON public.market_reports FOR EACH ROW EXECUTE FUNCTION public.limit_market_reports();

-- ===== Chat cards =====
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS messages_order_idx ON public.messages (order_id) WHERE order_id IS NOT NULL;
ALTER TABLE public.messages DROP CONSTRAINT messages_message_type_check;
ALTER TABLE public.messages ADD CONSTRAINT messages_message_type_check CHECK (message_type = ANY (ARRAY['text', 'image', 'video', 'audio', 'voice', 'file', 'result', 'post', 'listing', 'order']));

CREATE TABLE public.message_listings (
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  position integer NOT NULL DEFAULT 0,
  PRIMARY KEY (message_id, listing_id)
);
CREATE INDEX message_listings_listing_idx ON public.message_listings (listing_id);
GRANT SELECT, INSERT ON public.message_listings TO authenticated;
GRANT ALL ON public.message_listings TO service_role;
ALTER TABLE public.message_listings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Readers of the message see its products" ON public.message_listings FOR SELECT TO authenticated USING (message_id IN (SELECT id FROM public.messages));
CREATE POLICY "Sender attaches a visible product to an own chat message" ON public.message_listings FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.messages m JOIN public.conversations c ON c.id = m.conversation_id
                      WHERE m.id = message_id AND m.sender_id = (select auth.uid()) AND c.type <> 'community' AND m.created_at > now() - interval '5 minutes')
              AND listing_id IN (SELECT id FROM public.listings));

-- ===== Server operations =====
CREATE OR REPLACE FUNCTION public.record_listing_view(_listing_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _n integer;
BEGIN
  IF _uid IS NULL THEN RETURN; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.listings WHERE id = _listing_id AND status = 'active' AND seller_id <> _uid) THEN RETURN; END IF;
  INSERT INTO public.listing_views (listing_id, user_id) VALUES (_listing_id, _uid) ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS _n = ROW_COUNT;
  IF _n > 0 THEN
    PERFORM set_config('cube.market_rpc', '1', true);
    UPDATE public.listings SET views_count = views_count + 1 WHERE id = _listing_id;
    PERFORM set_config('cube.market_rpc', '', true);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.place_order(_shop_id uuid, _comment text, _client_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _shop public.shops; _id uuid; _number bigint; _total numeric := 0; _count integer := 0; _r record; _item uuid; _conv uuid; _price numeric;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF _client_id IS NULL THEN RAISE EXCEPTION 'Missing request id'; END IF;
  SELECT id INTO _id FROM public.orders WHERE buyer_id = _uid AND client_id = _client_id;
  IF _id IS NOT NULL THEN RETURN _id; END IF;
  SELECT * INTO _shop FROM public.shops WHERE id = _shop_id AND NOT is_blocked;
  IF NOT FOUND THEN RAISE EXCEPTION 'MARKET_SHOP_UNAVAILABLE'; END IF;
  IF _shop.owner_id = _uid THEN RAISE EXCEPTION 'MARKET_OWN_SHOP'; END IF;
  IF char_length(COALESCE(_comment, '')) > 1000 THEN RAISE EXCEPTION 'Comment is too long'; END IF;
  IF (SELECT count(*) FROM public.orders WHERE buyer_id = _uid AND created_at > now() - interval '1 hour') >= 20 THEN RAISE EXCEPTION 'MARKET_TOO_MANY'; END IF;

  -- Lock the products first: prices and stock are read from the database, never from the request.
  FOR _r IN SELECT c.quantity, c.size, c.color, l.id, l.title, l.status, l.stock, l.sizes, l.colors
            FROM public.cart_items c JOIN public.listings l ON l.id = c.listing_id
            WHERE c.user_id = _uid AND l.shop_id = _shop_id ORDER BY l.id FOR UPDATE OF l LOOP
    IF _r.status <> 'active' THEN RAISE EXCEPTION 'MARKET_UNAVAILABLE:%', _r.title; END IF;
    IF cardinality(_r.sizes) > 0 AND NOT (_r.size = ANY (_r.sizes)) THEN RAISE EXCEPTION 'MARKET_CHOOSE_SIZE:%', _r.title; END IF;
    IF cardinality(_r.colors) > 0 AND NOT (_r.color = ANY (_r.colors)) THEN RAISE EXCEPTION 'MARKET_CHOOSE_COLOR:%', _r.title; END IF;
    _count := _count + 1;
  END LOOP;
  IF _count = 0 THEN RAISE EXCEPTION 'MARKET_EMPTY_CART'; END IF;
  FOR _r IN SELECT l.id, l.title, l.stock, sum(c.quantity) AS wanted FROM public.cart_items c JOIN public.listings l ON l.id = c.listing_id
            WHERE c.user_id = _uid AND l.shop_id = _shop_id GROUP BY l.id, l.title, l.stock LOOP
    IF _r.stock IS NOT NULL AND _r.stock < _r.wanted THEN RAISE EXCEPTION 'MARKET_OUT_OF_STOCK:%', _r.title; END IF;
  END LOOP;

  INSERT INTO public.orders (buyer_id, shop_id, total, comment, client_id) VALUES (_uid, _shop_id, 0, btrim(COALESCE(_comment, '')), _client_id) RETURNING id, number INTO _id, _number;
  PERFORM set_config('cube.market_rpc', '1', true);
  FOR _r IN SELECT c.quantity, c.size, c.color, l.id, l.title, l.price, l.discount_price, l.stock, l.photos, p.cost_price
            FROM public.cart_items c JOIN public.listings l ON l.id = c.listing_id LEFT JOIN public.listing_private p ON p.listing_id = l.id
            WHERE c.user_id = _uid AND l.shop_id = _shop_id ORDER BY l.id LOOP
    _price := COALESCE(_r.discount_price, _r.price);
    _total := _total + _price * _r.quantity;
    INSERT INTO public.order_items (order_id, listing_id, title, photo, price, quantity, size, color)
    VALUES (_id, _r.id, _r.title, _r.photos[1], _price, _r.quantity, _r.size, _r.color) RETURNING id INTO _item;
    INSERT INTO public.order_item_costs (order_item_id, shop_id, cost_price) VALUES (_item, _shop_id, _r.cost_price);
    IF _r.stock IS NOT NULL THEN
      UPDATE public.listings SET stock = stock - _r.quantity WHERE id = _r.id;
      INSERT INTO public.stock_movements (shop_id, listing_id, listing_title, kind, quantity, unit_cost, order_id, created_by)
      VALUES (_shop_id, _r.id, _r.title, 'sale', -_r.quantity, _r.cost_price, _id, _uid);
    END IF;
  END LOOP;
  PERFORM set_config('cube.market_rpc', '', true);
  UPDATE public.orders SET total = _total WHERE id = _id;
  DELETE FROM public.cart_items c USING public.listings l WHERE l.id = c.listing_id AND c.user_id = _uid AND l.shop_id = _shop_id;

  -- The order goes to the seller as a chat message; a closed chat does not cancel the order.
  BEGIN
    _conv := public.create_direct_conversation(_shop.owner_id);
    INSERT INTO public.messages (client_id, conversation_id, sender_id, content, message_type, order_id)
    VALUES (gen_random_uuid(), _conv, _uid, 'Заказ №' || _number || ' · ' || _shop.name || ' · ' || round(_total) || CASE WHEN btrim(COALESCE(_comment, '')) <> '' THEN E'\n' || btrim(_comment) ELSE '' END, 'order', _id);
    UPDATE public.orders SET conversation_id = _conv WHERE id = _id;
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
  RETURN _id;
END $$;

CREATE OR REPLACE FUNCTION public.update_order_status(_order_id uuid, _status text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _o public.orders; _seller boolean; _r record; _ok boolean;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO _o FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  _seller := public.shop_can(_o.shop_id, _uid, 'orders');
  IF NOT _seller AND _o.buyer_id <> _uid THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF _seller THEN
    _ok := CASE _o.status
      WHEN 'new' THEN _status IN ('confirmed', 'cancelled')
      WHEN 'confirmed' THEN _status IN ('assembling', 'cancelled')
      WHEN 'assembling' THEN _status IN ('ready', 'shipped', 'cancelled')
      WHEN 'ready' THEN _status IN ('shipped', 'completed', 'cancelled')
      WHEN 'shipped' THEN _status IN ('completed', 'cancelled')
      ELSE false END;
  ELSE
    _ok := _o.status IN ('new', 'confirmed') AND _status = 'cancelled';
  END IF;
  IF NOT _ok THEN RAISE EXCEPTION 'MARKET_BAD_STATUS'; END IF;
  IF _status = 'cancelled' THEN
    PERFORM set_config('cube.market_rpc', '1', true);
    FOR _r IN SELECT i.listing_id, i.title, i.quantity FROM public.order_items i JOIN public.listings l ON l.id = i.listing_id WHERE i.order_id = _order_id AND l.stock IS NOT NULL ORDER BY l.id FOR UPDATE OF l LOOP
      UPDATE public.listings SET stock = stock + _r.quantity WHERE id = _r.listing_id;
      INSERT INTO public.stock_movements (shop_id, listing_id, listing_title, kind, quantity, order_id, created_by) VALUES (_o.shop_id, _r.listing_id, _r.title, 'return', _r.quantity, _order_id, _uid);
    END LOOP;
    PERFORM set_config('cube.market_rpc', '', true);
    UPDATE public.orders SET status = 'cancelled', cancelled_at = now(), cancelled_by = _uid, refunded = payment_received, updated_at = now() WHERE id = _order_id;
  ELSE
    UPDATE public.orders SET status = _status, completed_at = CASE WHEN _status = 'completed' THEN now() ELSE completed_at END, updated_at = now() WHERE id = _order_id;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.set_order_payment(_order_id uuid, _received boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _o public.orders;
BEGIN
  SELECT * INTO _o FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND OR NOT (public.shop_can(_o.shop_id, _uid, 'finance') OR public.shop_can(_o.shop_id, _uid, 'orders')) THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF _o.status = 'cancelled' THEN RAISE EXCEPTION 'MARKET_BAD_STATUS'; END IF;
  UPDATE public.orders SET payment_received = _received, payment_confirmed_at = CASE WHEN _received THEN COALESCE(payment_confirmed_at, now()) ELSE NULL END, updated_at = now() WHERE id = _order_id;
END $$;

CREATE OR REPLACE FUNCTION public.adjust_stock(_listing_id uuid, _kind text, _quantity integer, _unit_cost numeric, _note text) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _l public.listings; _delta integer; _new integer;
BEGIN
  SELECT * INTO _l FROM public.listings WHERE id = _listing_id FOR UPDATE;
  IF NOT FOUND OR _l.shop_id IS NULL OR NOT public.shop_can(_l.shop_id, _uid, 'stock') THEN RAISE EXCEPTION 'Product not found'; END IF;
  IF _quantity IS NULL OR _quantity < 0 OR _quantity > 1000000 THEN RAISE EXCEPTION 'Invalid quantity'; END IF;
  _delta := CASE _kind WHEN 'receipt' THEN _quantity WHEN 'writeoff' THEN -_quantity WHEN 'adjust' THEN _quantity - COALESCE(_l.stock, 0) ELSE NULL END;
  IF _delta IS NULL OR (_kind <> 'adjust' AND _quantity = 0) THEN RAISE EXCEPTION 'Invalid operation'; END IF;
  _new := COALESCE(_l.stock, 0) + _delta;
  IF _new < 0 THEN RAISE EXCEPTION 'MARKET_OUT_OF_STOCK:%', _l.title; END IF;
  PERFORM set_config('cube.market_rpc', '1', true);
  UPDATE public.listings SET stock = _new WHERE id = _listing_id;
  PERFORM set_config('cube.market_rpc', '', true);
  INSERT INTO public.stock_movements (shop_id, listing_id, listing_title, kind, quantity, unit_cost, note, created_by)
  VALUES (_l.shop_id, _listing_id, _l.title, _kind, _delta, _unit_cost, left(COALESCE(_note, ''), 300), _uid);
  RETURN _new;
END $$;

CREATE OR REPLACE FUNCTION public.refresh_shop_rating(_shop_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM set_config('cube.market_rpc', '1', true);
  UPDATE public.shops s SET rating_avg = COALESCE(r.avg, 0), rating_count = COALESCE(r.n, 0)
  FROM (SELECT round(avg(rating)::numeric, 2) AS avg, count(*) AS n FROM public.reviews WHERE shop_id = _shop_id AND status = 'published') r WHERE s.id = _shop_id;
  PERFORM set_config('cube.market_rpc', '', true);
END $$;
REVOKE ALL ON FUNCTION public.refresh_shop_rating(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.submit_review(_order_id uuid, _rating integer, _quality integer, _service integer, _body text, _photos text[]) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _o public.orders; _id uuid;
BEGIN
  SELECT * INTO _o FROM public.orders WHERE id = _order_id;
  IF NOT FOUND OR _o.buyer_id <> _uid THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF _o.status <> 'completed' THEN RAISE EXCEPTION 'MARKET_REVIEW_NOT_COMPLETED'; END IF;
  IF EXISTS (SELECT 1 FROM public.reviews WHERE order_id = _order_id) THEN RAISE EXCEPTION 'MARKET_REVIEW_EXISTS'; END IF;
  IF cardinality(COALESCE(_photos, '{}')) > 5 OR EXISTS (SELECT 1 FROM unnest(COALESCE(_photos, '{}')) p WHERE p NOT LIKE _uid::text || '/%') THEN RAISE EXCEPTION 'Invalid photos'; END IF;
  INSERT INTO public.reviews (order_id, shop_id, buyer_id, rating, quality, service, body, photos)
  VALUES (_order_id, _o.shop_id, _uid, _rating, _quality, _service, btrim(COALESCE(_body, '')), COALESCE(_photos, '{}')) RETURNING id INTO _id;
  PERFORM public.refresh_shop_rating(_o.shop_id);
  RETURN _id;
END $$;

CREATE OR REPLACE FUNCTION public.reply_review(_review_id uuid, _reply text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _shop uuid;
BEGIN
  SELECT shop_id INTO _shop FROM public.reviews WHERE id = _review_id;
  IF _shop IS NULL OR NOT public.shop_can(_shop, _uid, 'orders') THEN RAISE EXCEPTION 'Review not found'; END IF;
  IF char_length(btrim(COALESCE(_reply, ''))) NOT BETWEEN 1 AND 2000 THEN RAISE EXCEPTION 'Reply is required'; END IF;
  UPDATE public.reviews SET reply = btrim(_reply), replied_at = now() WHERE id = _review_id;
END $$;

CREATE OR REPLACE FUNCTION public.moderate_market(_kind text, _id uuid, _block boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _shop uuid;
BEGIN
  IF NOT public.is_market_moderator(_uid) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  PERFORM set_config('cube.market_rpc', '1', true);
  IF _kind = 'listing' THEN
    UPDATE public.listings SET status = CASE WHEN _block THEN 'blocked' ELSE 'hidden' END WHERE id = _id AND (_block OR status = 'blocked');
    UPDATE public.market_reports SET status = 'resolved' WHERE listing_id = _id;
  ELSIF _kind = 'shop' THEN
    UPDATE public.shops SET is_blocked = _block WHERE id = _id;
    IF _block THEN UPDATE public.listings SET status = 'blocked' WHERE shop_id = _id AND status = 'active'; END IF;
    UPDATE public.market_reports SET status = 'resolved' WHERE shop_id = _id;
  ELSIF _kind = 'review' THEN
    UPDATE public.reviews SET status = CASE WHEN _block THEN 'hidden' ELSE 'published' END WHERE id = _id RETURNING shop_id INTO _shop;
    UPDATE public.market_reports SET status = 'resolved' WHERE review_id = _id;
  ELSIF _kind = 'report' THEN
    UPDATE public.market_reports SET status = 'resolved' WHERE id = _id;
  ELSE
    RAISE EXCEPTION 'Unknown kind';
  END IF;
  PERFORM set_config('cube.market_rpc', '', true);
  IF _shop IS NOT NULL THEN PERFORM public.refresh_shop_rating(_shop); END IF;
END $$;

CREATE OR REPLACE FUNCTION public.publish_community_listings(_conversation_id uuid, _content text, _listing_ids uuid[], _client_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _id uuid; _cid uuid := COALESCE(_client_id, gen_random_uuid()); _n integer;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.conversations WHERE id = _conversation_id AND type = 'community') THEN RAISE EXCEPTION 'Community unavailable'; END IF;
  IF NOT public.community_can(_conversation_id, _uid, 'post') THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF char_length(COALESCE(_content, '')) > 10000 THEN RAISE EXCEPTION 'Post is too long'; END IF;
  _n := cardinality(COALESCE(_listing_ids, '{}'));
  IF _n NOT BETWEEN 1 AND 10 THEN RAISE EXCEPTION 'Choose from 1 to 10 products'; END IF;
  -- Only products of the shop linked to this community can be posted in it.
  IF (SELECT count(DISTINCT l.id) FROM public.listings l JOIN public.shops s ON s.id = l.shop_id
      WHERE l.id = ANY (_listing_ids) AND l.status = 'active' AND s.community_id = _conversation_id) <> (SELECT count(DISTINCT x) FROM unnest(_listing_ids) x) THEN
    RAISE EXCEPTION 'MARKET_UNAVAILABLE:';
  END IF;
  SELECT id INTO _id FROM public.messages WHERE sender_id = _uid AND client_id = _cid;
  IF _id IS NOT NULL THEN RETURN _id; END IF;
  INSERT INTO public.messages (client_id, conversation_id, sender_id, content, message_type) VALUES (_cid, _conversation_id, _uid, COALESCE(_content, ''), 'post') RETURNING id INTO _id;
  INSERT INTO public.message_listings (message_id, listing_id, position)
  SELECT _id, x.id, min(x.n)::integer FROM unnest(_listing_ids) WITH ORDINALITY AS x(id, n) GROUP BY x.id;
  PERFORM public.log_community_action(_conversation_id, 'post_published', NULL, _id);
  PERFORM public.ring_community(_conversation_id, _id);
  RETURN _id;
END $$;

CREATE OR REPLACE FUNCTION public.shop_analytics(_shop_id uuid, _days integer) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _d integer := LEAST(GREATEST(COALESCE(_days, 30), 1), 365); _since timestamptz; _tz text; _res jsonb;
  _revenue numeric; _cost numeric; _unknown integer; _expenses numeric; _paid integer; _orders integer; _cancelled integer; _customers integer; _repeat integer; _views integer; _refunds numeric;
BEGIN
  IF NOT public.shop_can(_shop_id, _uid, 'finance') THEN RAISE EXCEPTION 'Not allowed'; END IF;
  SELECT COALESCE(NULLIF(p.timezone, ''), 'UTC') INTO _tz FROM public.shops s JOIN public.profiles p ON p.id = s.owner_id WHERE s.id = _shop_id;
  IF NOT EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = _tz) THEN _tz := 'UTC'; END IF;
  _since := date_trunc('day', now() AT TIME ZONE _tz) AT TIME ZONE _tz - make_interval(days => _d - 1);

  -- Revenue is money the seller marked as actually received; cancelled and refunded orders are excluded.
  SELECT COALESCE(sum(total), 0), count(*) INTO _revenue, _paid FROM public.orders
    WHERE shop_id = _shop_id AND payment_received AND NOT refunded AND status <> 'cancelled' AND payment_confirmed_at >= _since;
  SELECT COALESCE(sum(c.cost_price * i.quantity), 0), count(*) FILTER (WHERE c.cost_price IS NULL) INTO _cost, _unknown
    FROM public.orders o JOIN public.order_items i ON i.order_id = o.id LEFT JOIN public.order_item_costs c ON c.order_item_id = i.id
    WHERE o.shop_id = _shop_id AND o.payment_received AND NOT o.refunded AND o.status <> 'cancelled' AND o.payment_confirmed_at >= _since;
  SELECT COALESCE(sum(total), 0) INTO _refunds FROM public.orders WHERE shop_id = _shop_id AND refunded AND cancelled_at >= _since;
  SELECT COALESCE(sum(amount), 0) INTO _expenses FROM public.shop_expenses WHERE shop_id = _shop_id AND spent_on >= (_since AT TIME ZONE _tz)::date;
  SELECT count(*) FILTER (WHERE status <> 'cancelled'), count(*) FILTER (WHERE status = 'cancelled'), count(DISTINCT buyer_id) FILTER (WHERE status <> 'cancelled')
    INTO _orders, _cancelled, _customers FROM public.orders WHERE shop_id = _shop_id AND created_at >= _since;
  SELECT count(*) INTO _repeat FROM (
    SELECT buyer_id FROM public.orders WHERE shop_id = _shop_id AND status <> 'cancelled' GROUP BY buyer_id
    HAVING count(*) >= 2 AND max(created_at) >= _since) r;
  SELECT count(*) INTO _views FROM public.listing_views v JOIN public.listings l ON l.id = v.listing_id WHERE l.shop_id = _shop_id AND v.viewed_on >= (_since AT TIME ZONE _tz)::date;

  _res := jsonb_build_object(
    'days', _d, 'revenue', _revenue, 'cost', _cost, 'cost_known', _unknown = 0, 'expenses', _expenses, 'refunds', _refunds,
    'profit', CASE WHEN _unknown = 0 THEN _revenue - _cost - _expenses END,
    'paid_orders', _paid, 'orders', _orders, 'cancelled', _cancelled, 'customers', _customers, 'repeat_customers', _repeat,
    'avg_check', CASE WHEN _paid > 0 THEN round(_revenue / _paid) END, 'views', _views,
    'conversion', CASE WHEN _views > 0 THEN round(_orders::numeric / _views * 100, 1) END,
    'daily', (SELECT COALESCE(jsonb_agg(jsonb_build_object('date', d.day, 'revenue', COALESCE(r.revenue, 0), 'orders', COALESCE(n.orders, 0)) ORDER BY d.day), '[]'::jsonb)
      FROM (SELECT generate_series((_since AT TIME ZONE _tz)::date, (now() AT TIME ZONE _tz)::date, interval '1 day')::date AS day) d
      LEFT JOIN (SELECT (payment_confirmed_at AT TIME ZONE _tz)::date AS day, sum(total) AS revenue FROM public.orders
                 WHERE shop_id = _shop_id AND payment_received AND NOT refunded AND status <> 'cancelled' AND payment_confirmed_at >= _since GROUP BY 1) r ON r.day = d.day
      LEFT JOIN (SELECT (created_at AT TIME ZONE _tz)::date AS day, count(*) AS orders FROM public.orders
                 WHERE shop_id = _shop_id AND status <> 'cancelled' AND created_at >= _since GROUP BY 1) n ON n.day = d.day),
    'products', (SELECT COALESCE(jsonb_agg(to_jsonb(t) ORDER BY t.quantity DESC, t.title), '[]'::jsonb) FROM (
      SELECT i.title, sum(i.quantity) AS quantity, sum(i.price * i.quantity) AS revenue,
        CASE WHEN bool_and(c.cost_price IS NOT NULL) THEN sum(c.cost_price * i.quantity) END AS cost,
        CASE WHEN bool_and(c.cost_price IS NOT NULL) THEN sum((i.price - c.cost_price) * i.quantity) END AS profit
      FROM public.orders o JOIN public.order_items i ON i.order_id = o.id LEFT JOIN public.order_item_costs c ON c.order_item_id = i.id
      WHERE o.shop_id = _shop_id AND o.status <> 'cancelled' AND o.created_at >= _since GROUP BY i.title ORDER BY sum(i.quantity) DESC LIMIT 20) t),
    'heatmap', (SELECT COALESCE(jsonb_agg(jsonb_build_object('dow', h.dow, 'hour', h.hour, 'orders', h.n)), '[]'::jsonb) FROM (
      SELECT extract(isodow FROM created_at AT TIME ZONE _tz)::integer AS dow, extract(hour FROM created_at AT TIME ZONE _tz)::integer AS hour, count(*) AS n
      FROM public.orders WHERE shop_id = _shop_id AND status <> 'cancelled' AND created_at >= _since GROUP BY 1, 2) h));
  RETURN _res;
END $$;

REVOKE ALL ON FUNCTION public.record_listing_view(uuid), public.place_order(uuid, text, uuid), public.update_order_status(uuid, text), public.set_order_payment(uuid, boolean),
  public.adjust_stock(uuid, text, integer, numeric, text), public.submit_review(uuid, integer, integer, integer, text, text[]), public.reply_review(uuid, text),
  public.moderate_market(text, uuid, boolean), public.publish_community_listings(uuid, text, uuid[], uuid), public.shop_analytics(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_listing_view(uuid), public.place_order(uuid, text, uuid), public.update_order_status(uuid, text), public.set_order_payment(uuid, boolean),
  public.adjust_stock(uuid, text, integer, numeric, text), public.submit_review(uuid, integer, integer, integer, text, text[]), public.reply_review(uuid, text),
  public.moderate_market(text, uuid, boolean), public.publish_community_listings(uuid, text, uuid[], uuid), public.shop_analytics(uuid, integer) TO authenticated;

ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;

-- ===== Photos =====
CREATE POLICY "Signed-in users view market photos" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'market-photos');
CREATE POLICY "Users upload own market photos" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'market-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Users replace own market photos" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'market-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text)
  WITH CHECK (bucket_id = 'market-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Users delete own market photos" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'market-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);
