-- ============================================================================
-- INSTALADOR DE TIENDA ONLINE PARA APP-HUEVOS (MULTI-EMPRESA / MARCA BLANCA)
-- ============================================================================
-- Ejecutar este archivo UNA SOLA VEZ en el SQL Editor del proyecto Supabase
-- de cualquier empresa (ej: GM MAYORISTA SAS, HUEVO EXPRESS, HUEVOS NOA, etc.)
-- Es 100% seguro e idempotente: no borra datos ni rompe la app de gestión.
-- ============================================================================

-- 1. Asegurar columnas necesarias para la Tienda Online
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS show_in_store boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS show_stock_in_store boolean DEFAULT false;

ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS is_online_client boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS auth_user_id uuid REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS registration_source text DEFAULT 'manual';

ALTER TABLE public.sales
  ADD COLUMN IF NOT EXISTS delivery_date date DEFAULT CURRENT_DATE,
  ADD COLUMN IF NOT EXISTS order_source text DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS order_notes text;

CREATE INDEX IF NOT EXISTS idx_clients_auth_user_id
  ON public.clients (auth_user_id) WHERE auth_user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_sales_order_source
  ON public.sales (order_source);

-- 2. Separar usuarios internos del ERP vs clientes de la Tienda Online
CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND LOWER(COALESCE(role, '')) NOT IN ('cliente', 'customer')
      AND COALESCE(is_disabled, false) = false
      AND COALESCE(is_approved, true) = true
  );
$function$;

-- 3. Blindaje RLS: impedir que clientes online lean costos, clientes ajenos o finanzas
DO $$
DECLARE
  v_tbl text;
  v_core_tables text[] := ARRAY[
    'arqueo_categories', 'client_adjustments', 'clients', 'collection_sales',
    'collections', 'expenses', 'price_list_items', 'price_lists', 'products',
    'provider_adjustments', 'providers', 'purchase_items', 'purchases',
    'sale_items', 'sales', 'scheduled_price_changes', 'transfers', 'zones',
    'product_categories', 'product_units', 'employees', 'salary_accruals',
    'salary_payments', 'rep_collections', 'rep_companies', 'rep_order_items',
    'rep_orders', 'rep_products', 'rep_settlements'
  ];
BEGIN
  FOREACH v_tbl IN ARRAY v_core_tables LOOP
    IF to_regclass('public.' || v_tbl) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_tbl);
      EXECUTE format('DROP POLICY IF EXISTS "Allow authenticated users" ON public.%I', v_tbl);
      EXECUTE format('DROP POLICY IF EXISTS "Allow full access to authenticated users" ON public.%I', v_tbl);
      EXECUTE format('DROP POLICY IF EXISTS "Enable all for authenticated users" ON public.%I', v_tbl);
      EXECUTE format('DROP POLICY IF EXISTS "authenticated_full_access_%s" ON public.%I', v_tbl, v_tbl);
      EXECUTE format('DROP POLICY IF EXISTS "Enable all for %s" ON public.%I', v_tbl, v_tbl);
      EXECUTE format('DROP POLICY IF EXISTS "%s_all" ON public.%I', v_tbl, v_tbl);
      EXECUTE format('DROP POLICY IF EXISTS "active_users_access_%s" ON public.%I', v_tbl, v_tbl);
      EXECUTE format(
        'CREATE POLICY "active_users_access_%s" ON public.%I FOR ALL TO authenticated USING (public.is_active_user()) WITH CHECK (public.is_active_user())',
        v_tbl, v_tbl
      );
    END IF;
  END LOOP;
END $$;

-- 4. Trigger de alta automática de usuarios (clientes online + staff ERP)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_staff boolean;
  v_name text;
  v_phone text;
  v_address text;
  v_source text;
  v_venta_list_id bigint;
  v_existing_client_id bigint;
BEGIN
  v_is_staff := (
    LOWER(COALESCE(new.raw_user_meta_data->>'role', '')) IN ('user', 'admin', 'administrador', 'maestro')
    OR new.raw_user_meta_data ? 'username'
    OR new.raw_user_meta_data ? 'company_name'
    OR LOWER(COALESCE(new.email, '')) LIKE '%@example.com'
  );

  v_name := COALESCE(
    NULLIF(TRIM(new.raw_user_meta_data->>'full_name'), ''),
    NULLIF(TRIM(new.raw_user_meta_data->>'name'), ''),
    NULLIF(TRIM(new.raw_user_meta_data->>'username'), ''),
    split_part(COALESCE(new.email, 'cliente'), '@', 1)
  );
  v_phone := NULLIF(TRIM(COALESCE(new.raw_user_meta_data->>'phone', '')), '');
  v_address := NULLIF(TRIM(COALESCE(new.raw_user_meta_data->>'address', '')), '');
  v_source := CASE
    WHEN new.raw_app_meta_data->>'provider' = 'google' THEN 'google'
    ELSE 'tienda_online'
  END;

  IF NOT v_is_staff THEN
    INSERT INTO public.profiles (id, email, full_name, role, is_approved, is_disabled, permissions)
    VALUES (new.id, new.email, v_name, 'cliente', true, false, '{}'::jsonb)
    ON CONFLICT (id) DO UPDATE SET
      full_name = COALESCE(NULLIF(EXCLUDED.full_name, ''), profiles.full_name),
      email = COALESCE(EXCLUDED.email, profiles.email);

    SELECT id INTO v_venta_list_id
    FROM public.price_lists
    WHERE UPPER(TRIM(name)) = 'VENTA'
    ORDER BY id ASC
    LIMIT 1;

    SELECT id INTO v_existing_client_id
    FROM public.clients
    WHERE auth_user_id = new.id
    LIMIT 1;

    IF v_existing_client_id IS NULL AND new.email IS NOT NULL AND TRIM(new.email) <> '' THEN
      SELECT id INTO v_existing_client_id
      FROM public.clients
      WHERE auth_user_id IS NULL
        AND LOWER(TRIM(COALESCE(email, ''))) = LOWER(TRIM(new.email))
      ORDER BY id ASC
      LIMIT 1;

      IF v_existing_client_id IS NOT NULL THEN
        UPDATE public.clients
        SET
          auth_user_id = new.id,
          is_online_client = true,
          registration_source = CASE WHEN COALESCE(registration_source, 'manual') = 'manual' THEN v_source ELSE registration_source END,
          price_list_id = COALESCE(price_list_id, v_venta_list_id),
          legal_name = COALESCE(NULLIF(TRIM(legal_name), ''), NULLIF(TRIM(name), ''), v_name),
          phone = COALESCE(NULLIF(TRIM(phone), ''), v_phone),
          address = COALESCE(NULLIF(TRIM(address), ''), v_address)
        WHERE id = v_existing_client_id;
      END IF;
    END IF;

    IF v_existing_client_id IS NULL THEN
      INSERT INTO public.clients (
        name, legal_name, email, phone, address, sale_condition, price_list_id,
        is_online_client, auth_user_id, registration_source
      )
      VALUES (
        v_name, v_name, new.email, v_phone, v_address, 'contado', v_venta_list_id,
        true, new.id, v_source
      );
    END IF;
  ELSE
    INSERT INTO public.profiles (id, email, full_name, role, permissions, is_approved)
    VALUES (
      new.id,
      new.email,
      v_name,
      'user',
      '{"sales.create": true, "sales.edit": false, "prices.manage": false, "users.manage": false}'::jsonb,
      false
    )
    ON CONFLICT (id) DO NOTHING;
  END IF;

  RETURN new;
END;
$function$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 5. Motor de precios por tramos de cantidad (idéntico a app-huevos)
CREATE OR REPLACE FUNCTION public.calculate_store_unit_price(
  p_base_price numeric,
  p_quantity numeric,
  p_discounts jsonb
)
RETURNS TABLE(unit_price numeric, applied_discount jsonb)
LANGUAGE plpgsql
STABLE
SET search_path TO 'public'
AS $function$
DECLARE
  v_tier jsonb;
  v_min numeric;
  v_max numeric;
  v_type text;
  v_val numeric;
  v_final numeric;
BEGIN
  IF p_discounts IS NULL OR jsonb_typeof(p_discounts) <> 'array' OR jsonb_array_length(p_discounts) = 0 THEN
    RETURN QUERY SELECT GREATEST(0::numeric, COALESCE(p_base_price, 0)), NULL::jsonb;
    RETURN;
  END IF;

  FOR v_tier IN
    SELECT elem
    FROM jsonb_array_elements(p_discounts) elem
    ORDER BY COALESCE((elem->>'minQty')::numeric, 0) ASC
  LOOP
    v_min := COALESCE((v_tier->>'minQty')::numeric, 0);
    v_max := CASE
      WHEN v_tier->>'maxQty' IS NULL OR TRIM(v_tier->>'maxQty') = '' THEN NULL
      ELSE (v_tier->>'maxQty')::numeric
    END;

    IF p_quantity >= v_min AND (v_max IS NULL OR p_quantity <= v_max) THEN
      IF v_tier->>'targetPrice' IS NOT NULL AND TRIM(v_tier->>'targetPrice') <> '' THEN
        v_final := GREATEST(0::numeric, (v_tier->>'targetPrice')::numeric);
      ELSE
        v_type := COALESCE(v_tier->>'type', 'fixed');
        v_val := COALESCE((v_tier->>'value')::numeric, 0);
        IF v_val = 0 THEN
          v_final := GREATEST(0::numeric, COALESCE(p_base_price, 0));
        ELSIF v_type = 'percent' THEN
          v_final := GREATEST(0::numeric, ROUND(COALESCE(p_base_price, 0) * (1 - v_val / 100.0), 2));
        ELSE
          v_final := GREATEST(0::numeric, COALESCE(p_base_price, 0) - v_val);
        END IF;
      END IF;

      RETURN QUERY SELECT
        v_final,
        jsonb_build_object(
          'minQty', v_min,
          'maxQty', v_max,
          'type', COALESCE(v_tier->>'type', 'fixed'),
          'value', COALESCE((v_tier->>'value')::numeric, GREATEST(0::numeric, COALESCE(p_base_price, 0) - v_final)),
          'targetPrice', v_final
        );
      RETURN;
    END IF;
  END LOOP;

  RETURN QUERY SELECT GREATEST(0::numeric, COALESCE(p_base_price, 0)), NULL::jsonb;
END;
$function$;

-- 6. RPC Catálogo público / personalizado (sin costos ni márgenes)
CREATE OR REPLACE FUNCTION public.get_store_catalog_rpc()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_venta_list_id bigint;
  v_effective_list_id bigint;
  v_effective_list_name text;
  v_is_custom_list boolean := false;
  v_brand jsonb;
  v_products jsonb;
  v_categories jsonb;
BEGIN
  SELECT id INTO v_venta_list_id
  FROM public.price_lists
  WHERE UPPER(TRIM(name)) = 'VENTA'
  ORDER BY id ASC
  LIMIT 1;

  v_effective_list_id := v_venta_list_id;

  IF auth.uid() IS NOT NULL THEN
    SELECT c.price_list_id INTO v_effective_list_id
    FROM public.clients c
    WHERE c.auth_user_id = auth.uid()
    LIMIT 1;

    IF v_effective_list_id IS NULL THEN
      v_effective_list_id := v_venta_list_id;
    END IF;
  END IF;

  IF v_effective_list_id IS NOT NULL THEN
    SELECT name INTO v_effective_list_name
    FROM public.price_lists
    WHERE id = v_effective_list_id;
  END IF;

  v_is_custom_list := (v_effective_list_id IS NOT NULL AND v_venta_list_id IS NOT NULL AND v_effective_list_id <> v_venta_list_id);

  SELECT jsonb_build_object(
    'company_name', COALESCE(a.company_name, 'TIENDA ONLINE'),
    'company_logo_url', a.company_logo_url,
    'company_address', a.company_address,
    'company_phone', a.company_phone,
    'company_email', a.company_email
  )
  INTO v_brand
  FROM public.app_settings a
  WHERE a.id = 1
  LIMIT 1;

  WITH visible_products AS (
    SELECT
      p.id,
      p.code,
      p.description,
      p.unit,
      COALESCE(NULLIF(TRIM(p.category), ''), 'GENERAL') AS category,
      p.image,
      COALESCE(p.units_per_bulk, 1) AS units_per_bulk,
      COALESCE(pli.price, p.base_price, 0)::numeric AS price,
      COALESCE(
        (
          SELECT jsonb_agg(
            jsonb_build_object(
              'minQty', COALESCE((d->>'minQty')::numeric, 0),
              'maxQty', CASE WHEN d->>'maxQty' IS NULL OR TRIM(d->>'maxQty') = '' THEN NULL ELSE (d->>'maxQty')::numeric END,
              'type', COALESCE(d->>'type', 'fixed'),
              'value', COALESCE((d->>'value')::numeric, 0),
              'targetPrice', CASE
                WHEN d->>'targetPrice' IS NOT NULL AND TRIM(d->>'targetPrice') <> '' THEN (d->>'targetPrice')::numeric
                WHEN COALESCE(d->>'type', 'fixed') = 'percent' THEN GREATEST(0, ROUND(COALESCE(pli.price, p.base_price, 0) * (1 - COALESCE((d->>'value')::numeric, 0) / 100.0), 2))
                ELSE GREATEST(0, COALESCE(pli.price, p.base_price, 0) - COALESCE((d->>'value')::numeric, 0))
              END
            )
            ORDER BY COALESCE((d->>'minQty')::numeric, 0) ASC
          )
          FROM jsonb_array_elements(COALESCE(pli.discounts, '[]'::jsonb)) d
        ),
        '[]'::jsonb
      ) AS discounts,
      COALESCE(p.show_stock_in_store, false) AS show_stock,
      CASE
        WHEN COALESCE(p.show_stock_in_store, false) THEN COALESCE(p.current_stock, 0)::numeric
        ELSE NULL
      END AS stock,
      COALESCE(p.allow_negative_stock, false) AS allow_negative_stock,
      (COALESCE(p.allow_negative_stock, false) OR COALESCE(p.current_stock, 0) > 0) AS in_stock
    FROM public.products p
    LEFT JOIN public.price_list_items pli
      ON pli.product_id = p.id AND pli.price_list_id = v_effective_list_id
    WHERE COALESCE(p.show_in_store, false) = true
    ORDER BY COALESCE(NULLIF(TRIM(p.category), ''), 'GENERAL') ASC, p.description ASC
  )
  SELECT
    COALESCE(jsonb_agg(to_jsonb(vp)), '[]'::jsonb),
    COALESCE((SELECT jsonb_agg(DISTINCT vp2.category ORDER BY vp2.category) FROM visible_products vp2), '[]'::jsonb)
  INTO v_products, v_categories
  FROM visible_products vp;

  RETURN jsonb_build_object(
    'brand', COALESCE(v_brand, jsonb_build_object('company_name', 'TIENDA ONLINE')),
    'priceListId', v_effective_list_id,
    'priceListName', COALESCE(v_effective_list_name, 'VENTA'),
    'isCustomPriceList', v_is_custom_list,
    'categories', v_categories,
    'products', v_products
  );
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_store_catalog_rpc() TO anon, authenticated;

-- 7. RPC Perfil del cliente
CREATE OR REPLACE FUNCTION public.get_my_store_profile_rpc()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_user record;
  v_client public.clients%ROWTYPE;
  v_venta_list_id bigint;
  v_list_name text;
  v_resolved_name text;
BEGIN
  IF v_uid IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT u.id, u.email, u.raw_user_meta_data, u.raw_app_meta_data
  INTO v_user
  FROM auth.users u
  WHERE u.id = v_uid;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  v_resolved_name := COALESCE(
    NULLIF(TRIM(v_user.raw_user_meta_data->>'full_name'), ''),
    NULLIF(TRIM(v_user.raw_user_meta_data->>'name'), ''),
    split_part(COALESCE(v_user.email, 'Cliente'), '@', 1)
  );

  SELECT * INTO v_client
  FROM public.clients
  WHERE auth_user_id = v_uid
  LIMIT 1;

  IF NOT FOUND THEN
    SELECT id INTO v_venta_list_id
    FROM public.price_lists
    WHERE UPPER(TRIM(name)) = 'VENTA'
    ORDER BY id ASC
    LIMIT 1;

    IF v_user.email IS NOT NULL AND TRIM(v_user.email) <> '' THEN
      SELECT * INTO v_client
      FROM public.clients
      WHERE auth_user_id IS NULL
        AND LOWER(TRIM(COALESCE(email, ''))) = LOWER(TRIM(v_user.email))
      ORDER BY id ASC
      LIMIT 1;

      IF FOUND THEN
        UPDATE public.clients
        SET
          auth_user_id = v_uid,
          is_online_client = true,
          legal_name = COALESCE(NULLIF(TRIM(legal_name), ''), NULLIF(TRIM(name), ''), v_resolved_name),
          price_list_id = COALESCE(price_list_id, v_venta_list_id)
        WHERE id = v_client.id
        RETURNING * INTO v_client;
      END IF;
    END IF;

    IF v_client.id IS NULL THEN
      INSERT INTO public.clients (
        name, legal_name, email, phone, address, sale_condition, price_list_id,
        is_online_client, auth_user_id, registration_source
      )
      VALUES (
        v_resolved_name,
        v_resolved_name,
        v_user.email,
        NULLIF(TRIM(COALESCE(v_user.raw_user_meta_data->>'phone', '')), ''),
        NULLIF(TRIM(COALESCE(v_user.raw_user_meta_data->>'address', '')), ''),
        'contado',
        v_venta_list_id,
        true,
        v_uid,
        CASE WHEN v_user.raw_app_meta_data->>'provider' = 'google' THEN 'google' ELSE 'tienda_online' END
      )
      RETURNING * INTO v_client;
    END IF;
  END IF;

  SELECT name INTO v_list_name
  FROM public.price_lists
  WHERE id = v_client.price_list_id;

  RETURN jsonb_build_object(
    'clientId', v_client.id,
    'name', v_client.name,
    'legalName', COALESCE(v_client.legal_name, v_client.name),
    'fantasyName', v_client.fantasy_name,
    'cuit', v_client.cuit,
    'email', COALESCE(v_client.email, v_user.email),
    'phone', COALESCE(v_client.phone, ''),
    'address', COALESCE(v_client.address, ''),
    'googleMapsUrl', COALESCE(v_client.google_maps_url, ''),
    'deliveryWindowStart', COALESCE(v_client.delivery_window_start, ''),
    'deliveryWindowEnd', COALESCE(v_client.delivery_window_end, ''),
    'deliveryNotes', COALESCE(v_client.delivery_notes, ''),
    'priceListId', v_client.price_list_id,
    'priceListName', COALESCE(v_list_name, 'VENTA'),
    'registrationSource', v_client.registration_source
  );
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_my_store_profile_rpc() TO authenticated;

-- 8. RPC Actualizar datos de entrega del cliente
CREATE OR REPLACE FUNCTION public.update_my_store_profile_rpc(
  p_name text DEFAULT NULL,
  p_phone text DEFAULT NULL,
  p_address text DEFAULT NULL,
  p_google_maps_url text DEFAULT NULL,
  p_delivery_window_start text DEFAULT NULL,
  p_delivery_window_end text DEFAULT NULL,
  p_delivery_notes text DEFAULT NULL,
  p_cuit text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_client public.clients%ROWTYPE;
  v_clean_name text := NULLIF(TRIM(COALESCE(p_name, '')), '');
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión para actualizar tu perfil.';
  END IF;

  PERFORM public.get_my_store_profile_rpc();

  SELECT * INTO v_client
  FROM public.clients
  WHERE auth_user_id = v_uid
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No se encontró el perfil del cliente.';
  END IF;

  UPDATE public.clients
  SET
    name = COALESCE(v_clean_name, name),
    legal_name = CASE
      WHEN v_clean_name IS NOT NULL AND (legal_name IS NULL OR TRIM(legal_name) = '' OR legal_name = v_client.name)
        THEN v_clean_name
      ELSE COALESCE(NULLIF(TRIM(legal_name), ''), name)
    END,
    phone = CASE WHEN p_phone IS NOT NULL THEN NULLIF(TRIM(p_phone), '') ELSE phone END,
    address = CASE WHEN p_address IS NOT NULL THEN NULLIF(TRIM(p_address), '') ELSE address END,
    google_maps_url = CASE WHEN p_google_maps_url IS NOT NULL THEN NULLIF(TRIM(p_google_maps_url), '') ELSE google_maps_url END,
    delivery_window_start = CASE WHEN p_delivery_window_start IS NOT NULL THEN NULLIF(TRIM(p_delivery_window_start), '') ELSE delivery_window_start END,
    delivery_window_end = CASE WHEN p_delivery_window_end IS NOT NULL THEN NULLIF(TRIM(p_delivery_window_end), '') ELSE delivery_window_end END,
    delivery_notes = CASE WHEN p_delivery_notes IS NOT NULL THEN NULLIF(TRIM(p_delivery_notes), '') ELSE delivery_notes END,
    cuit = CASE WHEN p_cuit IS NOT NULL THEN NULLIF(TRIM(p_cuit), '') ELSE cuit END
  WHERE id = v_client.id;

  IF v_clean_name IS NOT NULL THEN
    UPDATE public.profiles
    SET full_name = v_clean_name
    WHERE id = v_uid;
  END IF;

  RETURN public.get_my_store_profile_rpc();
END;
$function$;

GRANT EXECUTE ON FUNCTION public.update_my_store_profile_rpc(text, text, text, text, text, text, text, text) TO authenticated;

-- 9. RPC Creación atómica de pedido online
CREATE OR REPLACE FUNCTION public.create_online_order_tx(
  p_items jsonb,
  p_delivery_date date DEFAULT NULL,
  p_payment_preference text DEFAULT 'efectivo',
  p_order_notes text DEFAULT NULL,
  p_contact_name text DEFAULT NULL,
  p_contact_phone text DEFAULT NULL,
  p_delivery_address text DEFAULT NULL,
  p_google_maps_url text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_client public.clients%ROWTYPE;
  v_venta_list_id bigint;
  v_effective_list_id bigint;
  v_product_ids bigint[];
  v_elem record;
  v_prod record;
  v_pli_price numeric;
  v_pli_discounts jsonb;
  v_qty numeric;
  v_base_price numeric;
  v_unit_price numeric;
  v_applied_discount jsonb;
  v_line_total numeric;
  v_order_total numeric := 0;
  v_today_ar date := (NOW() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date;
  v_delivery_date date;
  v_payment_label text;
  v_full_notes text;
  v_sale public.sales%ROWTYPE;
  v_saved_items jsonb := '[]'::jsonb;
  v_clean_contact_name text := NULLIF(TRIM(COALESCE(p_contact_name, '')), '');
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión para confirmar un pedido.';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'El carrito está vacío.';
  END IF;

  PERFORM public.get_my_store_profile_rpc();

  SELECT * INTO v_client
  FROM public.clients
  WHERE auth_user_id = v_uid
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No se pudo vincular tu cuenta de cliente.';
  END IF;

  UPDATE public.clients
  SET
    name = COALESCE(v_clean_contact_name, name),
    legal_name = CASE
      WHEN v_clean_contact_name IS NOT NULL AND (legal_name IS NULL OR TRIM(legal_name) = '' OR legal_name = v_client.name)
        THEN v_clean_contact_name
      ELSE COALESCE(NULLIF(TRIM(legal_name), ''), name)
    END,
    phone = COALESCE(NULLIF(TRIM(p_contact_phone), ''), phone),
    address = COALESCE(NULLIF(TRIM(p_delivery_address), ''), address),
    google_maps_url = COALESCE(NULLIF(TRIM(p_google_maps_url), ''), google_maps_url)
  WHERE id = v_client.id
  RETURNING * INTO v_client;

  SELECT id INTO v_venta_list_id
  FROM public.price_lists
  WHERE UPPER(TRIM(name)) = 'VENTA'
  ORDER BY id ASC
  LIMIT 1;

  v_effective_list_id := COALESCE(v_client.price_list_id, v_venta_list_id);

  SELECT ARRAY_AGG(DISTINCT (elem->>'productId')::bigint ORDER BY (elem->>'productId')::bigint)
  INTO v_product_ids
  FROM jsonb_array_elements(p_items) elem
  WHERE elem->>'productId' IS NOT NULL;

  IF v_product_ids IS NULL OR array_length(v_product_ids, 1) IS NULL THEN
    RAISE EXCEPTION 'Los artículos del pedido no son válidos.';
  END IF;

  PERFORM 1 FROM public.products WHERE id = ANY(v_product_ids) ORDER BY id FOR UPDATE;

  CREATE TEMP TABLE IF NOT EXISTS _tmp_online_order_items (
    product_id bigint,
    description text,
    unit text,
    quantity numeric,
    unit_price numeric,
    unit_cost numeric,
    line_total numeric,
    discount_applied jsonb
  ) ON COMMIT DROP;
  TRUNCATE _tmp_online_order_items;

  FOR v_elem IN
    SELECT
      (elem->>'productId')::bigint AS product_id,
      SUM(COALESCE((elem->>'quantity')::numeric, 0)) AS total_qty
    FROM jsonb_array_elements(p_items) elem
    WHERE elem->>'productId' IS NOT NULL
    GROUP BY (elem->>'productId')::bigint
    ORDER BY (elem->>'productId')::bigint
  LOOP
    v_qty := v_elem.total_qty;
    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'La cantidad de cada producto debe ser mayor a 0.';
    END IF;

    SELECT id, description, unit, cost, base_price, current_stock, allow_negative_stock, show_in_store
    INTO v_prod
    FROM public.products
    WHERE id = v_elem.product_id;

    IF NOT FOUND OR COALESCE(v_prod.show_in_store, false) = false THEN
      RAISE EXCEPTION 'Uno de los productos seleccionados ya no está disponible en la tienda.';
    END IF;

    IF NOT COALESCE(v_prod.allow_negative_stock, false) AND COALESCE(v_prod.current_stock, 0) < v_qty THEN
      RAISE EXCEPTION 'Stock insuficiente para % (disponible: %).', v_prod.description, COALESCE(v_prod.current_stock, 0);
    END IF;

    v_pli_price := NULL;
    v_pli_discounts := NULL;

    SELECT pli.price, pli.discounts
    INTO v_pli_price, v_pli_discounts
    FROM public.price_list_items pli
    WHERE pli.price_list_id = v_effective_list_id AND pli.product_id = v_prod.id
    LIMIT 1;

    v_base_price := COALESCE(v_pli_price, v_prod.base_price, 0);

    SELECT c.unit_price, c.applied_discount
    INTO v_unit_price, v_applied_discount
    FROM public.calculate_store_unit_price(v_base_price, v_qty, v_pli_discounts) c;

    v_line_total := ROUND(v_qty * COALESCE(v_unit_price, v_base_price), 2);
    v_order_total := ROUND(v_order_total + v_line_total, 2);

    INSERT INTO _tmp_online_order_items (
      product_id, description, unit, quantity, unit_price, unit_cost, line_total, discount_applied
    )
    VALUES (
      v_prod.id,
      v_prod.description,
      v_prod.unit,
      v_qty,
      COALESCE(v_unit_price, v_base_price),
      COALESCE(v_prod.cost, 0),
      v_line_total,
      CASE WHEN v_applied_discount IS NOT NULL THEN jsonb_build_array(v_applied_discount) ELSE NULL END
    );
  END LOOP;

  v_delivery_date := GREATEST(v_today_ar, COALESCE(p_delivery_date, v_today_ar));
  v_payment_label := CASE LOWER(COALESCE(p_payment_preference, 'efectivo'))
    WHEN 'transferencia' THEN 'Transferencia bancaria'
    WHEN 'efectivo' THEN 'Efectivo al entregar'
    ELSE COALESCE(NULLIF(TRIM(p_payment_preference), ''), 'A coordinar')
  END;

  v_full_notes := CONCAT_WS(
    ' | ',
    'Pago: ' || v_payment_label,
    CASE WHEN COALESCE(TRIM(v_client.phone), '') <> '' THEN 'Tel: ' || TRIM(v_client.phone) END,
    CASE WHEN COALESCE(TRIM(v_client.address), '') <> '' THEN 'Dir: ' || TRIM(v_client.address) END,
    NULLIF(TRIM(COALESCE(p_order_notes, '')), '')
  );

  INSERT INTO public.sales (
    client_id,
    date,
    delivery_date,
    sale_type,
    status,
    total,
    is_delivered,
    user_id,
    created_by,
    order_source,
    order_notes
  )
  VALUES (
    v_client.id,
    v_delivery_date,
    v_delivery_date,
    'contado',
    'pending',
    v_order_total,
    false,
    v_uid,
    v_uid,
    'tienda_online',
    v_full_notes
  )
  RETURNING * INTO v_sale;

  INSERT INTO public.sale_items (
    sale_id, product_id, quantity, unit_price, unit_cost, total, discount_applied
  )
  SELECT
    v_sale.id,
    t.product_id,
    t.quantity,
    t.unit_price,
    t.unit_cost,
    t.line_total,
    t.discount_applied
  FROM _tmp_online_order_items t;

  UPDATE public.products prod
  SET current_stock = COALESCE(prod.current_stock, 0) - t.quantity
  FROM _tmp_online_order_items t
  WHERE prod.id = t.product_id;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'productId', t.product_id,
    'description', t.description,
    'unit', t.unit,
    'quantity', t.quantity,
    'unitPrice', t.unit_price,
    'total', t.line_total,
    'discountApplied', t.discount_applied
  )), '[]'::jsonb)
  INTO v_saved_items
  FROM _tmp_online_order_items t;

  RETURN jsonb_build_object(
    'id', v_sale.id,
    'date', v_sale.date,
    'deliveryDate', v_sale.delivery_date,
    'status', v_sale.status,
    'isDelivered', v_sale.is_delivered,
    'total', v_sale.total,
    'orderNotes', v_sale.order_notes,
    'createdAt', v_sale.created_at,
    'items', v_saved_items
  );
END;
$function$;

GRANT EXECUTE ON FUNCTION public.create_online_order_tx(jsonb, date, text, text, text, text, text, text) TO authenticated;

-- 10. RPC Historial de pedidos del cliente
CREATE OR REPLACE FUNCTION public.get_my_online_orders_rpc()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_client_id bigint;
  v_orders jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT id INTO v_client_id
  FROM public.clients
  WHERE auth_user_id = v_uid
  LIMIT 1;

  IF v_client_id IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT COALESCE(jsonb_agg(order_obj ORDER BY id DESC), '[]'::jsonb)
  INTO v_orders
  FROM (
    SELECT
      s.id,
      jsonb_build_object(
        'id', s.id,
        'date', s.date,
        'deliveryDate', COALESCE(s.delivery_date, s.date),
        'status', s.status,
        'isDelivered', COALESCE(s.is_delivered, false),
        'paymentStatus', COALESCE(s.payment_status, 'pending'),
        'total', COALESCE(s.total, 0),
        'orderSource', COALESCE(s.order_source, 'manual'),
        'orderNotes', s.order_notes,
        'createdAt', s.created_at,
        'items', COALESCE((
          SELECT jsonb_agg(jsonb_build_object(
            'id', si.id,
            'productId', si.product_id,
            'description', COALESCE(p.description, 'Producto #' || si.product_id::text),
            'unit', p.unit,
            'image', p.image,
            'quantity', si.quantity,
            'unitPrice', si.unit_price,
            'total', si.total,
            'discountApplied', si.discount_applied
          ) ORDER BY si.id ASC)
          FROM public.sale_items si
          LEFT JOIN public.products p ON p.id = si.product_id
          WHERE si.sale_id = s.id
        ), '[]'::jsonb)
      ) AS order_obj
    FROM public.sales s
    WHERE s.client_id = v_client_id
    ORDER BY s.id DESC
    LIMIT 100
  ) sub;

  RETURN v_orders;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_my_online_orders_rpc() TO authenticated;

-- Opcional: descomentar la siguiente línea si querés habilitar TODOS los productos existentes en la tienda de una vez:
-- UPDATE public.products SET show_in_store = true;
