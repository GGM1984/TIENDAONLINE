import { Toaster } from 'sonner';
import { StoreProvider } from '@/context/StoreContext';
import Navbar from '@/components/Navbar';
import CartDrawer from '@/components/CartDrawer';
import CheckoutModal from '@/components/CheckoutModal';
import './globals.css';

const storeName = process.env.NEXT_PUBLIC_STORE_NAME || 'Tienda Online';
const storeTheme = process.env.NEXT_PUBLIC_STORE_THEME || 'amber';

export const metadata = {
  title: `${storeName} — Tienda Online`,
  description:
    'Hacé tu pedido online con precios actualizados y descuentos automáticos por cantidad.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="es" data-theme={storeTheme}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen flex flex-col bg-[#faf8f4] text-stone-900">
        <StoreProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <footer className="mt-16 border-t border-stone-200 bg-white/80 py-8">
            <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 text-xs text-stone-500">
              <p className="font-semibold text-stone-700">
                {storeName} · Pedidos Online conectados en tiempo real
              </p>
              <p>Precios expresados en Pesos Argentinos (ARS). Descuentos automáticos por volumen.</p>
            </div>
          </footer>
          <CartDrawer />
          <CheckoutModal />
          <Toaster position="bottom-right" richColors closeButton />
        </StoreProvider>
      </body>
    </html>
  );
}
