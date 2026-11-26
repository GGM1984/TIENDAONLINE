'use client';

import { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import {
  fetchStoreCatalog,
  fetchMyStoreProfile,
  updateMyStoreProfile,
} from '@/lib/storeApi';
import { calculateDiscountedPrice } from '@/lib/pricing';
import { toast } from 'sonner';

const CART_STORAGE_KEY = 'huevo_express_cart_v1';

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [customerProfile, setCustomerProfile] = useState(null);

  const [catalog, setCatalog] = useState({
    brand: { company_name: 'HUEVO EXPRESS' },
    priceListName: 'VENTA',
    isCustomPriceList: false,
    categories: [],
    products: [],
  });
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState(null);

  const [cart, setCart] = useState([]);
  const [cartHydrated, setCartHydrated] = useState(false);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  // Hydrate cart from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setCart(parsed.filter((item) => item && item.productId && Number(item.quantity) > 0));
        }
      }
    } catch (err) {
      console.warn('No se pudo leer el carrito guardado:', err);
    } finally {
      setCartHydrated(true);
    }
  }, []);

  // Persist cart
  useEffect(() => {
    if (!cartHydrated) return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch (err) {
      console.warn('No se pudo guardar el carrito:', err);
    }
  }, [cart, cartHydrated]);

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const data = await fetchStoreCatalog();
      setCatalog(data);
    } catch (err) {
      console.error('Error cargando catálogo:', err);
      setCatalogError('No pudimos cargar el catálogo en este momento. Intentá nuevamente.');
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    try {
      const data = await fetchMyStoreProfile();
      setCustomerProfile(data);
      return data;
    } catch (err) {
      console.error('Error cargando perfil del cliente:', err);
      return null;
    }
  }, []);

  // Auth listener
  useEffect(() => {
    let active = true;

    const init = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!active) return;
        setUser(session?.user ?? null);
      } catch (err) {
        console.error('Error inicializando sesión:', err);
      } finally {
        if (active) setAuthLoading(false);
      }
    };

    init();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  // Reload catalog & profile whenever user session changes
  useEffect(() => {
    if (authLoading) return;
    refreshCatalog();
    if (user) {
      refreshProfile();
    } else {
      setCustomerProfile(null);
    }
  }, [user?.id, authLoading, refreshCatalog, refreshProfile]);

  const signInWithEmail = async ({ email, password }) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) throw error;
    return data;
  };

  const signUpWithEmail = async ({ email, password, fullName, phone, address }) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        emailRedirectTo: `${origin}/auth/callback`,
        data: {
          role: 'cliente',
          full_name: fullName?.trim() || '',
          phone: phone?.trim() || '',
          address: address?.trim() || '',
        },
      },
    });
    if (error) throw error;
    return data;
  };

  const signInWithGoogle = async (nextPath = '/') => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const redirectTo = `${origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        queryParams: {
          prompt: 'select_account',
        },
      },
    });
    if (error) throw error;
    return data;
  };

  const resetPassword = async (email) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${origin}/ingresar?mode=reset`,
    });
    if (error) throw error;
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setCustomerProfile(null);
    toast.success('Cerraste sesión correctamente');
  };

  const saveProfile = async (updates) => {
    const updated = await updateMyStoreProfile(updates);
    setCustomerProfile(updated);
    return updated;
  };

  // Cart operations
  const addToCart = useCallback((product, qty = 1) => {
    const addQty = Math.round(Number(qty) * 100) / 100;
    if (!product?.id || addQty <= 0) return;

    setCart((prev) => {
      const idx = prev.findIndex((item) => Number(item.productId) === Number(product.id));
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          quantity: Math.round((Number(next[idx].quantity) + addQty) * 100) / 100,
        };
        return next;
      }
      return [...prev, { productId: Number(product.id), quantity: addQty }];
    });
    toast.success(`Agregaste ${addQty} × ${product.description}`, {
      action: {
        label: 'Ver carrito',
        onClick: () => setCartDrawerOpen(true),
      },
    });
  }, []);

  const updateQuantity = useCallback((productId, newQty) => {
    const parsed = Math.round(Number(newQty) * 100) / 100;
    if (isNaN(parsed) || parsed <= 0) {
      setCart((prev) => prev.filter((item) => Number(item.productId) !== Number(productId)));
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        Number(item.productId) === Number(productId) ? { ...item, quantity: parsed } : item
      )
    );
  }, []);

  const removeFromCart = useCallback((productId) => {
    setCart((prev) => prev.filter((item) => Number(item.productId) !== Number(productId)));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const replaceCartFromOrder = useCallback((orderItems = []) => {
    const valid = orderItems
      .filter((i) => i.productId && Number(i.quantity) > 0)
      .map((i) => ({ productId: Number(i.productId), quantity: Number(i.quantity) }));
    if (valid.length === 0) return;
    setCart(valid);
    setCartDrawerOpen(true);
    toast.success('Cargamos los productos del pedido en tu carrito');
  }, []);

  // Detailed cart items with live catalog pricing & volume discounts
  const productsMap = useMemo(() => {
    const map = new Map();
    for (const p of catalog.products || []) {
      map.set(Number(p.id), p);
    }
    return map;
  }, [catalog.products]);

  const cartItemsDetailed = useMemo(() => {
    return cart
      .map((entry) => {
        const product = productsMap.get(Number(entry.productId));
        if (!product) return null;
        const pricing = calculateDiscountedPrice(product.price, entry.quantity, product.discounts);
        const lineTotal = Math.round(pricing.finalPrice * entry.quantity * 100) / 100;
        const lineBaseTotal = Math.round(pricing.basePrice * entry.quantity * 100) / 100;
        const lineSavings = Math.max(0, Math.round((lineBaseTotal - lineTotal) * 100) / 100);
        return {
          productId: product.id,
          quantity: entry.quantity,
          product,
          ...pricing,
          lineTotal,
          lineBaseTotal,
          lineSavings,
        };
      })
      .filter(Boolean);
  }, [cart, productsMap]);

  const cartSubtotal = useMemo(
    () => Math.round(cartItemsDetailed.reduce((sum, i) => sum + i.lineTotal, 0) * 100) / 100,
    [cartItemsDetailed]
  );

  const cartBaseSubtotal = useMemo(
    () => Math.round(cartItemsDetailed.reduce((sum, i) => sum + i.lineBaseTotal, 0) * 100) / 100,
    [cartItemsDetailed]
  );

  const cartTotalSavings = useMemo(
    () => Math.max(0, Math.round((cartBaseSubtotal - cartSubtotal) * 100) / 100),
    [cartBaseSubtotal, cartSubtotal]
  );

  const cartItemCount = useMemo(() => cartItemsDetailed.length, [cartItemsDetailed]);

  const value = {
    user,
    authLoading,
    customerProfile,
    refreshProfile,
    saveProfile,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    resetPassword,
    signOut,
    catalog,
    catalogLoading,
    catalogError,
    refreshCatalog,
    cart,
    cartItemsDetailed,
    cartSubtotal,
    cartBaseSubtotal,
    cartTotalSavings,
    cartItemCount,
    addToCart,
    updateQuantity,
    removeFromCart,
    clearCart,
    replaceCartFromOrder,
    cartDrawerOpen,
    setCartDrawerOpen,
    checkoutOpen,
    setCheckoutOpen,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore debe usarse dentro de StoreProvider');
  return ctx;
}
