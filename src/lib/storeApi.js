import { supabase } from './supabase';

export async function fetchStoreCatalog() {
  const { data, error } = await supabase.rpc('get_store_catalog_rpc');
  if (error) throw error;
  return data || {
    brand: { company_name: 'HUEVO EXPRESS' },
    priceListName: 'VENTA',
    isCustomPriceList: false,
    categories: [],
    products: [],
  };
}

export async function fetchMyStoreProfile() {
  const { data, error } = await supabase.rpc('get_my_store_profile_rpc');
  if (error) throw error;
  return data;
}

export async function updateMyStoreProfile(profile) {
  const { data, error } = await supabase.rpc('update_my_store_profile_rpc', {
    p_name: profile.name ?? null,
    p_phone: profile.phone ?? null,
    p_address: profile.address ?? null,
    p_google_maps_url: profile.googleMapsUrl ?? null,
    p_delivery_window_start: profile.deliveryWindowStart ?? null,
    p_delivery_window_end: profile.deliveryWindowEnd ?? null,
    p_delivery_notes: profile.deliveryNotes ?? null,
    p_cuit: profile.cuit ?? null,
  });
  if (error) throw error;
  return data;
}

export async function createOnlineOrder({
  items,
  deliveryDate,
  paymentPreference,
  orderNotes,
  contactName,
  contactPhone,
  deliveryAddress,
  googleMapsUrl,
}) {
  const payload = items.map((item) => ({
    productId: Number(item.productId),
    quantity: Number(item.quantity),
  }));

  const { data, error } = await supabase.rpc('create_online_order_tx', {
    p_items: payload,
    p_delivery_date: deliveryDate || null,
    p_payment_preference: paymentPreference || 'efectivo',
    p_order_notes: orderNotes || null,
    p_contact_name: contactName || null,
    p_contact_phone: contactPhone || null,
    p_delivery_address: deliveryAddress || null,
    p_google_maps_url: googleMapsUrl || null,
  });

  if (error) throw error;
  return data;
}

export async function fetchMyOnlineOrders() {
  const { data, error } = await supabase.rpc('get_my_online_orders_rpc');
  if (error) throw error;
  return Array.isArray(data) ? data : [];
}
