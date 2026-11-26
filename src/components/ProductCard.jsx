'use client';

import { useState, useMemo } from 'react';
import { Plus, Minus, ShoppingCart, Tag, Check, Sparkles, Package } from 'lucide-react';
import {
  calculateDiscountedPrice,
  getNextDiscountTier,
  supportsFractionalQty,
  formatCurrency,
  formatQty,
  formatTierRange,
} from '@/lib/pricing';
import { useStore } from '@/context/StoreContext';

export default function ProductCard({ product }) {
  const { addToCart, cart } = useStore();
  const hasFractional = useMemo(() => supportsFractionalQty(product.discounts), [product.discounts]);
  const [qty, setQty] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  const inCartEntry = cart.find((c) => Number(c.productId) === Number(product.id));
  const sortedTiers = useMemo(() => {
    return [...(product.discounts || [])].sort((a, b) => Number(a.minQty || 0) - Number(b.minQty || 0));
  }, [product.discounts]);

  const pricing = useMemo(
    () => calculateDiscountedPrice(product.price, qty, sortedTiers),
    [product.price, qty, sortedTiers]
  );

  const nextTier = useMemo(
    () => getNextDiscountTier(product.price, qty, sortedTiers),
    [product.price, qty, sortedTiers]
  );

  const isUrlImage = typeof product.image === 'string' && product.image.startsWith('http');
  const isAvailable = product.in_stock !== false;

  const stepDown = () => {
    setQty((prev) => {
      if (hasFractional && prev <= 1 && prev > 0.5) return 0.5;
      if (prev <= (hasFractional ? 0.5 : 1)) return hasFractional ? 0.5 : 1;
      return Math.round((prev - 1) * 100) / 100;
    });
  };

  const stepUp = () => {
    setQty((prev) => {
      if (hasFractional && prev < 1) return 1;
      return Math.round((prev + 1) * 100) / 100;
    });
  };

  const handleQtyInput = (e) => {
    const val = parseFloat(e.target.value);
    if (isNaN(val)) {
      setQty('');
      return;
    }
    setQty(val);
  };

  const handleQtyBlur = () => {
    const num = Number(qty);
    if (!num || num <= 0) {
      setQty(1);
    }
  };

  const handleAdd = () => {
    const safeQty = Number(qty) > 0 ? Number(qty) : 1;
    addToCart(product, safeQty);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1100);
  };

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-2xl border bg-white shadow-xs transition-all duration-200 hover:shadow-md hover:border-amber-300/80 ${
        !isAvailable ? 'opacity-70 border-stone-200' : 'border-stone-200/90'
      }`}
    >
      {/* Visual header */}
      <div className="relative flex h-44 w-full items-center justify-center overflow-hidden bg-gradient-to-br from-amber-50/90 via-stone-50 to-orange-50/60">
        {isUrlImage ? (
          <img
            src={product.image}
            alt={product.description}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-1 select-none">
            <span className="text-6xl drop-shadow-xs transition-transform duration-300 group-hover:scale-110">
              {product.image || '🥚'}
            </span>
          </div>
        )}

        {/* Top badges */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <span className="rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-stone-700 shadow-xs backdrop-blur-xs">
            {product.category}
          </span>
          {pricing.savingsPercent > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs">
              <Tag className="h-3 w-3" />
              -{pricing.savingsPercent}%
            </span>
          )}
        </div>

        {/* Code badge */}
        <span className="absolute top-3 right-3 rounded-lg bg-stone-900/75 px-2 py-0.5 font-mono text-[11px] font-semibold text-white backdrop-blur-xs">
          {product.code}
        </span>

        {/* In cart badge */}
        {inCartEntry && (
          <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
            <ShoppingCart className="h-3 w-3" />
            {formatQty(inCartEntry.quantity)} en carrito
          </span>
        )}
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col p-4">
        <div className="mb-2">
          <h3 className="line-clamp-2 text-base font-bold leading-snug text-stone-900">
            {product.description}
          </h3>
          <div className="mt-1 flex items-center gap-2 text-xs text-stone-500">
            <span className="inline-flex items-center gap-1 font-medium">
              <Package className="h-3.5 w-3.5 text-stone-400" />
              Por {product.unit}
            </span>
            {product.show_stock && (
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  Number(product.stock) > 0
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                Stock: {formatQty(product.stock)}
              </span>
            )}
          </div>
        </div>

        {/* Live price */}
        <div className="mt-1 mb-3">
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className="text-2xl font-extrabold tracking-tight text-stone-900">
              {formatCurrency(pricing.finalPrice)}
            </span>
            <span className="text-xs font-medium text-stone-500">/ {product.unit?.toLowerCase()}</span>
          </div>
          {pricing.savingsPerUnit > 0 ? (
            <div className="mt-0.5 flex items-center gap-2 text-xs">
              <span className="text-stone-400 line-through">
                {formatCurrency(pricing.basePrice)}
              </span>
              <span className="font-semibold text-emerald-700">
                Ahorrás {formatCurrency(pricing.savingsPerUnit)} c/u
              </span>
            </div>
          ) : (
            <div className="mt-0.5 text-xs text-stone-400">Precio de lista</div>
          )}
        </div>

        {/* Interactive Volume Discount Tiers */}
        {sortedTiers.length > 0 && (
          <div className="mb-3 rounded-xl bg-stone-50 p-2.5 border border-stone-200/70">
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-stone-500">
              <span className="inline-flex items-center gap-1">
                <Sparkles className="h-3 w-3 text-amber-500" />
                Descuentos por cantidad
              </span>
              <span className="font-normal normal-case text-stone-400">Tocá un tramo</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {sortedTiers.map((tier, idx) => {
                const tierPrice = calculateDiscountedPrice(
                  product.price,
                  Number(tier.minQty || 1),
                  sortedTiers
                ).finalPrice;
                const isActive =
                  pricing.discount &&
                  Number(pricing.discount.minQty) === Number(tier.minQty) &&
                  pricing.discount.maxQty === tier.maxQty;

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!isAvailable}
                    onClick={() => setQty(Number(tier.minQty) >= 0.5 ? Number(tier.minQty) : 1)}
                    className={`flex items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs transition-all cursor-pointer ${
                      isActive
                        ? 'bg-amber-600 text-white font-bold shadow-xs ring-2 ring-amber-200'
                        : 'bg-white text-stone-700 border border-stone-200 hover:border-amber-400'
                    }`}
                  >
                    <span className="truncate font-medium">{formatTierRange(tier)}</span>
                    <span className={`font-bold ${isActive ? 'text-amber-50' : 'text-stone-900'}`}>
                      {formatCurrency(tierPrice)}
                    </span>
                  </button>
                );
              })}
            </div>
            {nextTier && (
              <p className="mt-1.5 text-[11px] font-medium text-amber-800">
                💡 Llevando {formatQty(nextTier.minQty)}+ pagás{' '}
                <strong>{formatCurrency(nextTier.targetPrice)}</strong> c/u
              </p>
            )}
          </div>
        )}

        {/* Controls pushed to bottom */}
        <div className="mt-auto pt-2 flex flex-col gap-2">
          {!isAvailable ? (
            <div className="rounded-xl bg-stone-100 py-2.5 text-center text-xs font-bold text-stone-500">
              Sin stock por el momento
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <div className="flex items-center rounded-xl border border-stone-200 bg-stone-50 p-1">
                  <button
                    type="button"
                    onClick={stepDown}
                    aria-label="Disminuir cantidad"
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-stone-700 shadow-2xs hover:bg-stone-100 cursor-pointer"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <input
                    type="number"
                    step={hasFractional ? '0.5' : '1'}
                    min={hasFractional ? '0.5' : '1'}
                    value={qty}
                    onChange={handleQtyInput}
                    onBlur={handleQtyBlur}
                    aria-label="Cantidad"
                    className="w-12 bg-transparent text-center text-sm font-bold text-stone-900 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  <button
                    type="button"
                    onClick={stepUp}
                    aria-label="Aumentar cantidad"
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-stone-700 shadow-2xs hover:bg-stone-100 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                {hasFractional && (
                  <button
                    type="button"
                    onClick={() => setQty(0.5)}
                    className={`rounded-xl px-2.5 py-2 text-xs font-bold border transition-colors cursor-pointer ${
                      Number(qty) === 0.5
                        ? 'bg-amber-100 border-amber-400 text-amber-900'
                        : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
                    }`}
                  >
                    ½
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleAdd}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-bold text-white shadow-xs transition-all cursor-pointer active:scale-[0.98] ${
                    justAdded
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-stone-900 hover:bg-amber-600'
                  }`}
                >
                  {justAdded ? (
                    <>
                      <Check className="h-4 w-4" />
                      Agregado
                    </>
                  ) : (
                    <>
                      <ShoppingCart className="h-4 w-4" />
                      Agregar
                    </>
                  )}
                </button>
              </div>

              {Number(qty) > 0 && (
                <div className="flex items-center justify-between text-[11px] text-stone-500 px-0.5">
                  <span>
                    Subtotal ({formatQty(qty)} {product.unit?.toLowerCase()}):
                  </span>
                  <span className="font-bold text-stone-800">
                    {formatCurrency(pricing.finalPrice * Number(qty))}
                  </span>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </article>
  );
}
