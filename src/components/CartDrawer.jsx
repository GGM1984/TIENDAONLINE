'use client';

import { X, Plus, Minus, Trash2, ShoppingBag, ArrowRight, Sparkles } from 'lucide-react';
import { useStore } from '@/context/StoreContext';
import {
  formatCurrency,
  formatQty,
  getNextDiscountTier,
  supportsFractionalQty,
} from '@/lib/pricing';

export default function CartDrawer() {
  const {
    cartDrawerOpen,
    setCartDrawerOpen,
    setCheckoutOpen,
    cartItemsDetailed,
    cartSubtotal,
    cartTotalSavings,
    updateQuantity,
    removeFromCart,
    clearCart,
  } = useStore();

  if (!cartDrawerOpen) return null;

  const handleCheckout = () => {
    setCartDrawerOpen(false);
    setCheckoutOpen(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-stone-950/50 backdrop-blur-[2px] transition-opacity"
        onClick={() => setCartDrawerOpen(false)}
      />

      {/* Drawer */}
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-stone-900">Tu Carrito</h2>
              <p className="text-xs text-stone-500">
                {cartItemsDetailed.length}{' '}
                {cartItemsDetailed.length === 1 ? 'producto' : 'productos'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCartDrawerOpen(false)}
            className="flex h-9 w-9 items-center justify-center rounded-full text-stone-500 hover:bg-stone-100 hover:text-stone-900 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {cartItemsDetailed.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center py-12">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-stone-100 text-3xl">
                🛒
              </div>
              <h3 className="text-base font-bold text-stone-800">Tu carrito está vacío</h3>
              <p className="mt-1 max-w-xs text-sm text-stone-500">
                Elegí productos del catálogo para ver automáticamente tus descuentos por cantidad.
              </p>
              <button
                type="button"
                onClick={() => setCartDrawerOpen(false)}
                className="mt-5 rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-amber-600 transition-colors cursor-pointer"
              >
                Explorar productos
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {cartItemsDetailed.map((item) => {
                const { product } = item;
                const isUrlImage =
                  typeof product.image === 'string' && product.image.startsWith('http');
                const hasFrac = supportsFractionalQty(product.discounts);
                const nextTier = getNextDiscountTier(
                  product.price,
                  item.quantity,
                  product.discounts
                );

                return (
                  <div
                    key={item.productId}
                    className="rounded-2xl border border-stone-200 bg-stone-50/60 p-3.5"
                  >
                    <div className="flex gap-3">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-amber-50 border border-stone-200/70">
                        {isUrlImage ? (
                          <img
                            src={product.image}
                            alt={product.description}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span className="text-2xl">{product.image || '🥚'}</span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-sm font-bold text-stone-900 leading-snug">
                            {product.description}
                          </h4>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.productId)}
                            className="text-stone-400 hover:text-rose-600 transition-colors cursor-pointer"
                            title="Quitar"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="mt-1 flex items-baseline gap-2">
                          <span className="text-sm font-bold text-stone-800">
                            {formatCurrency(item.finalPrice)}
                          </span>
                          <span className="text-[11px] text-stone-500">
                            / {product.unit?.toLowerCase()}
                          </span>
                          {item.savingsPerUnit > 0 && (
                            <span className="text-[11px] text-stone-400 line-through">
                              {formatCurrency(item.basePrice)}
                            </span>
                          )}
                        </div>

                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <div className="flex items-center rounded-lg border border-stone-200 bg-white p-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                const step = hasFrac && item.quantity <= 1 ? 0.5 : 1;
                                updateQuantity(item.productId, item.quantity - step);
                              }}
                              className="flex h-7 w-7 items-center justify-center rounded-md text-stone-600 hover:bg-stone-100 cursor-pointer"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="min-w-10 text-center text-xs font-bold text-stone-900">
                              {formatQty(item.quantity)}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                const next =
                                  hasFrac && item.quantity < 1 ? 1 : item.quantity + 1;
                                updateQuantity(item.productId, next);
                              }}
                              className="flex h-7 w-7 items-center justify-center rounded-md text-stone-600 hover:bg-stone-100 cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <div className="text-right">
                            <p className="text-sm font-extrabold text-stone-900">
                              {formatCurrency(item.lineTotal)}
                            </p>
                            {item.lineSavings > 0 && (
                              <p className="text-[11px] font-semibold text-emerald-700">
                                Ahorrás {formatCurrency(item.lineSavings)}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    {nextTier && (
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.productId, nextTier.minQty)}
                        className="mt-2.5 flex w-full items-center justify-between rounded-xl bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-900 border border-amber-200/80 hover:bg-amber-100 transition-colors cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1">
                          <Sparkles className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                          Sumá {formatQty(nextTier.needed)} más y pagá{' '}
                          {formatCurrency(nextTier.targetPrice)} c/u
                        </span>
                        <span className="font-bold underline ml-1">Aplicar</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        {cartItemsDetailed.length > 0 && (
          <div className="border-t border-stone-200 bg-stone-50/90 px-5 py-4 space-y-3">
            {cartTotalSavings > 0 && (
              <div className="flex items-center justify-between rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 border border-emerald-200">
                <span>Ahorro por descuentos por cantidad</span>
                <span>-{formatCurrency(cartTotalSavings)}</span>
              </div>
            )}

            <div className="flex items-baseline justify-between">
              <span className="text-sm font-semibold text-stone-600">Total estimado</span>
              <span className="text-2xl font-extrabold text-stone-900">
                {formatCurrency(cartSubtotal)}
              </span>
            </div>

            <button
              type="button"
              onClick={handleCheckout}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-5 py-3.5 text-sm font-extrabold text-white shadow-sm hover:bg-amber-700 active:scale-[0.99] transition-all cursor-pointer"
            >
              Confirmar pedido
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={clearCart}
              className="w-full py-1 text-xs font-semibold text-stone-500 hover:text-rose-600 transition-colors cursor-pointer"
            >
              Vaciar carrito
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
