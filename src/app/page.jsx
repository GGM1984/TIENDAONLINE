'use client';

import { useState, useMemo, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Search,
  Sparkles,
  Tag,
  Truck,
  ShieldCheck,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import { useStore } from '@/context/StoreContext';
import ProductCard from '@/components/ProductCard';
import { getLowestTierPrice } from '@/lib/pricing';

function StorefrontContent() {
  const searchParams = useSearchParams();
  const {
    catalog,
    catalogLoading,
    catalogError,
    refreshCatalog,
    user,
    cartItemsDetailed,
    setCheckoutOpen,
  } = useStore();

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('TODAS');
  const [sortBy, setSortBy] = useState('featured');

  // If returning from Google OAuth with ?checkout=1, open checkout modal automatically
  useEffect(() => {
    if (searchParams.get('checkout') === '1' && user && cartItemsDetailed.length > 0) {
      setCheckoutOpen(true);
    }
  }, [searchParams, user, cartItemsDetailed.length, setCheckoutOpen]);

  const categories = catalog?.categories || [];
  const products = catalog?.products || [];
  const brandName = catalog?.brand?.company_name || 'HUEVO EXPRESS';

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();

    const list = products.filter((p) => {
      if (selectedCategory !== 'TODAS' && p.category !== selectedCategory) return false;
      if (q) {
        const hay = `${p.description || ''} ${p.code || ''} ${p.category || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') {
      return [...list].sort(
        (a, b) =>
          getLowestTierPrice(a.price, a.discounts) - getLowestTierPrice(b.price, b.discounts)
      );
    }
    if (sortBy === 'price_desc') {
      return [...list].sort(
        (a, b) =>
          getLowestTierPrice(b.price, b.discounts) - getLowestTierPrice(a.price, a.discounts)
      );
    }
    if (sortBy === 'discounts') {
      return [...list].sort((a, b) => (b.discounts?.length || 0) - (a.discounts?.length || 0));
    }
    return list;
  }, [products, selectedCategory, search, sortBy]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-stone-900 px-6 py-8 sm:px-10 sm:py-10 text-white shadow-lg">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-amber-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-orange-400/15 blur-3xl" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/20 border border-amber-400/30 px-3 py-1 text-xs font-bold text-amber-300 mb-3">
              <Sparkles className="h-3.5 w-3.5" />
              {catalog?.isCustomPriceList
                ? `Precios activos: Lista ${catalog.priceListName}`
                : 'Descuentos automáticos por cantidad'}
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              Hacé tu pedido en <span className="text-amber-400">{brandName}</span>
            </h1>
            <p className="mt-2.5 text-sm sm:text-base text-stone-300 leading-relaxed">
              Elegí tus productos, combiná cantidades para desbloquear mejores precios mayoristas y
              confirmá tu pedido en segundos. Ingresa directo a nuestra hoja de reparto.
            </p>
          </div>

          <div className="grid grid-cols-3 lg:grid-cols-1 gap-2.5 shrink-0">
            <div className="flex items-center gap-2.5 rounded-2xl bg-white/10 px-3.5 py-2.5 backdrop-blur-xs border border-white/10">
              <Tag className="h-4 w-4 text-amber-400 shrink-0" />
              <span className="text-xs font-semibold text-stone-100">
                Precios por volumen en vivo
              </span>
            </div>
            <div className="flex items-center gap-2.5 rounded-2xl bg-white/10 px-3.5 py-2.5 backdrop-blur-xs border border-white/10">
              <Truck className="h-4 w-4 text-emerald-400 shrink-0" />
              <span className="text-xs font-semibold text-stone-100">
                Envío a coordinar / reparto
              </span>
            </div>
            <div className="flex items-center gap-2.5 rounded-2xl bg-white/10 px-3.5 py-2.5 backdrop-blur-xs border border-white/10">
              <ShieldCheck className="h-4 w-4 text-sky-400 shrink-0" />
              <span className="text-xs font-semibold text-stone-100">
                Pago al entregar o transf.
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Filters & Search Bar */}
      <section className="mt-6 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
          <button
            type="button"
            onClick={() => setSelectedCategory('TODAS')}
            className={`shrink-0 rounded-full px-4 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              selectedCategory === 'TODAS'
                ? 'bg-stone-900 text-white shadow-xs'
                : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-100'
            }`}
          >
            Todos ({products.length})
          </button>
          {categories.map((cat) => {
            const count = products.filter((p) => p.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`shrink-0 rounded-full px-4 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-100'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>

        {/* Search + Sort */}
        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 md:w-64">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar producto o código..."
              className="w-full rounded-full border border-stone-200 bg-white py-2 pl-10 pr-4 text-sm text-stone-900 placeholder:text-stone-400 shadow-2xs focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
            />
          </div>

          <div className="relative">
            <SlidersHorizontal className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Ordenar productos"
              className="rounded-full border border-stone-200 bg-white py-2 pl-9 pr-7 text-xs sm:text-sm font-semibold text-stone-700 shadow-2xs focus:border-amber-500 focus:outline-none cursor-pointer"
            >
              <option value="featured">Destacados</option>
              <option value="discounts">Con descuentos</option>
              <option value="price_asc">Menor precio</option>
              <option value="price_desc">Mayor precio</option>
            </select>
          </div>
        </div>
      </section>

      {/* Catalog Grid */}
      <section className="mt-6">
        {catalogLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="h-96 animate-pulse rounded-2xl border border-stone-200 bg-white p-4"
              >
                <div className="h-40 rounded-xl bg-stone-200/70 mb-4" />
                <div className="h-4 w-3/4 rounded bg-stone-200/70 mb-2" />
                <div className="h-6 w-1/2 rounded bg-stone-200/70 mb-4" />
                <div className="h-16 rounded-xl bg-stone-100 mb-4" />
                <div className="h-10 rounded-xl bg-stone-200/70" />
              </div>
            ))}
          </div>
        ) : catalogError ? (
          <div className="rounded-3xl border border-rose-200 bg-white p-10 text-center">
            <p className="text-base font-bold text-rose-700">{catalogError}</p>
            <button
              type="button"
              onClick={refreshCatalog}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-amber-600 transition-colors cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              Reintentar
            </button>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="rounded-3xl border border-stone-200 bg-white p-12 text-center">
            <p className="text-3xl mb-3">🔍</p>
            <h3 className="text-base font-bold text-stone-800">No encontramos productos</h3>
            <p className="mt-1 text-sm text-stone-500">
              Probá limpiando los filtros o buscando con otro término.
            </p>
            {(search || selectedCategory !== 'TODAS') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setSelectedCategory('TODAS');
                }}
                className="mt-4 rounded-xl bg-amber-600 px-4 py-2 text-sm font-bold text-white hover:bg-amber-700 cursor-pointer"
              >
                Ver todos los productos
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-stone-500">Cargando tienda...</div>}>
      <StorefrontContent />
    </Suspense>
  );
}
