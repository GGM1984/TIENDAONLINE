'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShoppingBag, User, LogIn, Package, LogOut, Sparkles } from 'lucide-react';
import { useStore } from '@/context/StoreContext';
import { formatCurrency } from '@/lib/pricing';

export default function Navbar() {
  const pathname = usePathname();
  const {
    user,
    customerProfile,
    catalog,
    cartItemCount,
    cartSubtotal,
    setCartDrawerOpen,
    signOut,
  } = useStore();

  const brandName = catalog?.brand?.company_name || 'HUEVO EXPRESS';
  const brandLogo = catalog?.brand?.company_logo_url;
  const displayName =
    customerProfile?.name ||
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'Mi cuenta';

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-[#faf8f4]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-3 min-w-0 group">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-amber-100 border border-amber-200/80 shadow-xs group-hover:scale-105 transition-transform">
            {brandLogo ? (
              <img
                src={brandLogo}
                alt={brandName}
                className="h-full w-full object-contain p-1"
              />
            ) : (
              <span className="text-xl" role="img" aria-label="logo">
                🥚
              </span>
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate text-base font-extrabold tracking-tight text-stone-900">
              {brandName}
            </p>
            <p className="hidden sm:block text-[11px] font-medium text-stone-500">
              Tienda Online Oficial
            </p>
          </div>
        </Link>

        {/* Right actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          {catalog?.isCustomPriceList && (
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900 border border-amber-200">
              <Sparkles className="h-3.5 w-3.5 text-amber-600" />
              Lista {catalog.priceListName}
            </span>
          )}

          {user ? (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <Link
                href="/cuenta"
                className={`inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs sm:text-sm font-semibold transition-colors ${
                  pathname === '/cuenta'
                    ? 'bg-stone-900 text-white'
                    : 'bg-white text-stone-700 border border-stone-200 hover:bg-stone-100'
                }`}
              >
                <Package className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline max-w-[140px] truncate">{displayName}</span>
                <span className="sm:hidden">Pedidos</span>
              </Link>
              <button
                type="button"
                onClick={signOut}
                title="Cerrar sesión"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-500 hover:bg-stone-100 hover:text-stone-900 transition-colors cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link
              href="/ingresar"
              className={`inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors ${
                pathname === '/ingresar'
                  ? 'bg-stone-900 text-white'
                  : 'bg-white text-stone-800 border border-stone-200 hover:bg-stone-100'
              }`}
            >
              <LogIn className="h-4 w-4" />
              <span>Ingresar</span>
            </Link>
          )}

          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            className="relative inline-flex items-center gap-2 rounded-full bg-amber-600 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-amber-700 active:scale-[0.98] transition-all cursor-pointer"
          >
            <ShoppingBag className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">
              {cartItemCount > 0 ? formatCurrency(cartSubtotal) : 'Carrito'}
            </span>
            {cartItemCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-stone-950 px-1.5 text-[11px] font-bold text-amber-300">
                {cartItemCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
