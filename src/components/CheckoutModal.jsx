'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  X,
  CheckCircle2,
  Calendar,
  MapPin,
  Phone,
  User,
  Banknote,
  Landmark,
  FileText,
  Loader2,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';
import { useStore } from '@/context/StoreContext';
import { createOnlineOrder } from '@/lib/storeApi';
import { formatCurrency, formatQty, getTodayArgentina, formatDateAR } from '@/lib/pricing';
import AuthCard from './AuthCard';
import { toast } from 'sonner';

export default function CheckoutModal() {
  const {
    checkoutOpen,
    setCheckoutOpen,
    user,
    customerProfile,
    refreshProfile,
    catalog,
    cartItemsDetailed,
    cartSubtotal,
    cartTotalSavings,
    clearCart,
  } = useStore();

  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [googleMapsUrl, setGoogleMapsUrl] = useState('');
  const [deliveryDate, setDeliveryDate] = useState(getTodayArgentina());
  const [paymentPreference, setPaymentPreference] = useState('efectivo');
  const [orderNotes, setOrderNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  useEffect(() => {
    if (customerProfile) {
      setContactName((prev) => prev || customerProfile.name || '');
      setContactPhone((prev) => prev || customerProfile.phone || '');
      setDeliveryAddress((prev) => prev || customerProfile.address || '');
      setGoogleMapsUrl((prev) => prev || customerProfile.googleMapsUrl || '');
    } else if (user) {
      setContactName(
        (prev) =>
          prev ||
          user.user_metadata?.full_name ||
          user.user_metadata?.name ||
          user.email?.split('@')[0] ||
          ''
      );
    }
  }, [customerProfile, user, checkoutOpen]);

  if (!checkoutOpen) return null;

  const handleClose = () => {
    setCheckoutOpen(false);
    if (confirmedOrder) {
      setConfirmedOrder(null);
    }
  };

  const handleConfirmOrder = async (e) => {
    e.preventDefault();
    if (cartItemsDetailed.length === 0) {
      toast.error('Tu carrito está vacío.');
      return;
    }
    if (!contactName.trim() || !contactPhone.trim() || !deliveryAddress.trim()) {
      toast.warning('Completá tu nombre, teléfono y dirección de entrega.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createOnlineOrder({
        items: cartItemsDetailed.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
        })),
        deliveryDate,
        paymentPreference,
        orderNotes: orderNotes.trim(),
        contactName: contactName.trim(),
        contactPhone: contactPhone.trim(),
        deliveryAddress: deliveryAddress.trim(),
        googleMapsUrl: googleMapsUrl.trim(),
      });

      clearCart();
      refreshProfile();
      setOrderNotes('');
      setConfirmedOrder(created);
      toast.success(`¡Pedido #${created.id} enviado con éxito!`);
    } catch (err) {
      console.error('Error creando pedido online:', err);
      toast.error(err.message || 'No pudimos confirmar tu pedido. Intentá nuevamente.');
    } finally {
      setSubmitting(false);
    }
  };

  const companyPhone = catalog?.brand?.company_phone;
  const whatsappLink =
    confirmedOrder && companyPhone
      ? `https://wa.me/${String(companyPhone).replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
          `Hola! Acabo de realizar el pedido #${confirmedOrder.id} desde la Tienda Online por ${formatCurrency(
            confirmedOrder.total
          )} para el ${formatDateAR(confirmedOrder.deliveryDate)}.`
        )}`
      : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div
        className="fixed inset-0 bg-stone-950/60 backdrop-blur-[2px]"
        onClick={handleClose}
      />

      <div className="relative z-10 my-auto w-full max-w-2xl overflow-hidden rounded-3xl bg-[#faf8f4] shadow-2xl border border-stone-200 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-200 bg-white px-6 py-4">
          <div>
            <h2 className="text-lg font-extrabold text-stone-900">
              {confirmedOrder
                ? `¡Pedido #${confirmedOrder.id} confirmado!`
                : user
                ? 'Finalizar pedido'
                : 'Ingresá para confirmar tu pedido'}
            </h2>
            <p className="text-xs text-stone-500">
              {confirmedOrder
                ? 'Ya ingresó en nuestro sistema de gestión y reparto.'
                : user
                ? 'Tu pedido se enviará directo a nuestro sistema como pendiente de entrega.'
                : 'Guardamos tu carrito para que no pierdas ningún producto.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="flex h-9 w-9 items-center justify-center rounded-full text-stone-500 hover:bg-stone-100 hover:text-stone-900 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="overflow-y-auto p-5 sm:p-6">
          {confirmedOrder ? (
            <div className="text-center space-y-5 py-2">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <CheckCircle2 className="h-9 w-9" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Pedido recibido
                </p>
                <h3 className="mt-1 text-2xl font-extrabold text-stone-900">
                  Pedido #{confirmedOrder.id}
                </h3>
                <p className="mt-1 text-sm text-stone-600">
                  Fecha de entrega solicitada:{' '}
                  <strong>{formatDateAR(confirmedOrder.deliveryDate)}</strong>
                </p>
              </div>

              <div className="rounded-2xl border border-stone-200 bg-white p-4 text-left space-y-2">
                {(confirmedOrder.items || []).map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between text-sm border-b border-stone-100 pb-2 last:border-b-0 last:pb-0"
                  >
                    <div>
                      <p className="font-bold text-stone-800">{item.description}</p>
                      <p className="text-xs text-stone-500">
                        {formatQty(item.quantity)} × {formatCurrency(item.unitPrice)}
                      </p>
                    </div>
                    <span className="font-extrabold text-stone-900">
                      {formatCurrency(item.total)}
                    </span>
                  </div>
                ))}
                <div className="flex items-center justify-between border-t border-stone-200 pt-3">
                  <span className="text-sm font-bold text-stone-700">Total del pedido</span>
                  <span className="text-xl font-extrabold text-amber-700">
                    {formatCurrency(confirmedOrder.total)}
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                <Link
                  href="/cuenta"
                  onClick={handleClose}
                  className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-stone-900 px-5 py-3 text-sm font-bold text-white hover:bg-amber-600 transition-colors"
                >
                  Ver mis pedidos
                  <ArrowRight className="h-4 w-4" />
                </Link>
                {whatsappLink && (
                  <a
                    href={whatsappLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-700 transition-colors"
                  >
                    Avisar por WhatsApp
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={handleClose}
                  className="w-full sm:w-auto rounded-xl border border-stone-300 bg-white px-5 py-3 text-sm font-bold text-stone-700 hover:bg-stone-50 cursor-pointer"
                >
                  Seguir comprando
                </button>
              </div>
            </div>
          ) : !user ? (
            <div className="mx-auto max-w-md">
              <AuthCard initialMode="login" nextPath="/?checkout=1" />
            </div>
          ) : (
            <form onSubmit={handleConfirmOrder} className="space-y-5">
              {/* Order Summary Box */}
              <div className="rounded-2xl border border-stone-200 bg-white p-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-stone-500">
                    Resumen ({cartItemsDetailed.length} artículos)
                  </h3>
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                    Lista {catalog?.priceListName || 'VENTA'}
                  </span>
                </div>
                <div className="max-h-40 overflow-y-auto space-y-2 pr-1">
                  {cartItemsDetailed.map((item) => (
                    <div
                      key={item.productId}
                      className="flex items-center justify-between text-sm"
                    >
                      <span className="text-stone-700 truncate pr-3">
                        <strong className="text-stone-900">{formatQty(item.quantity)}×</strong>{' '}
                        {item.product.description}{' '}
                        <span className="text-xs text-stone-400">
                          ({formatCurrency(item.finalPrice)} c/u)
                        </span>
                      </span>
                      <span className="font-bold text-stone-900 shrink-0">
                        {formatCurrency(item.lineTotal)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 border-t border-stone-200 pt-3 flex items-baseline justify-between">
                  <div>
                    <span className="text-sm font-bold text-stone-700">Total a confirmar</span>
                    {cartTotalSavings > 0 && (
                      <p className="text-xs font-semibold text-emerald-700">
                        Incluye {formatCurrency(cartTotalSavings)} de ahorro por cantidad
                      </p>
                    )}
                  </div>
                  <span className="text-2xl font-extrabold text-stone-900">
                    {formatCurrency(cartSubtotal)}
                  </span>
                </div>
              </div>

              {/* Delivery details */}
              <div className="rounded-2xl border border-stone-200 bg-white p-4 space-y-4">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-stone-500">
                  Datos de entrega
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-stone-600">
                      Nombre o comercio *
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                      <input
                        type="text"
                        required
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder="Tu nombre o comercio"
                        className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-9 pr-3 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-stone-600">
                      Teléfono / WhatsApp *
                    </label>
                    <div className="relative">
                      <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                      <input
                        type="tel"
                        required
                        value={contactPhone}
                        onChange={(e) => setContactPhone(e.target.value)}
                        placeholder="Ej: 11 5555-4444"
                        className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-9 pr-3 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-600">
                    Dirección de entrega *
                  </label>
                  <div className="relative">
                    <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                    <input
                      type="text"
                      required
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="Calle, número, localidad / barrio"
                      className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-9 pr-3 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-stone-600">
                      Fecha deseada de entrega
                    </label>
                    <div className="relative">
                      <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                      <input
                        type="date"
                        min={getTodayArgentina()}
                        value={deliveryDate}
                        onChange={(e) => setDeliveryDate(e.target.value)}
                        className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-9 pr-3 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-stone-600">
                      Link de Google Maps (opcional)
                    </label>
                    <input
                      type="text"
                      value={googleMapsUrl}
                      onChange={(e) => setGoogleMapsUrl(e.target.value)}
                      placeholder="https://maps.google.com/..."
                      className="w-full rounded-xl border border-stone-300 bg-white py-2.5 px-3 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
                    />
                  </div>
                </div>

                {/* Payment Preference */}
                <div>
                  <label className="mb-2 block text-xs font-bold text-stone-600">
                    Forma de pago preferida (se abona al confirmar/entregar)
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setPaymentPreference('efectivo')}
                      className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-bold transition-all cursor-pointer ${
                        paymentPreference === 'efectivo'
                          ? 'border-amber-600 bg-amber-50 text-amber-900 ring-2 ring-amber-200'
                          : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                      }`}
                    >
                      <Banknote className="h-4 w-4" />
                      Efectivo al entregar
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentPreference('transferencia')}
                      className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-bold transition-all cursor-pointer ${
                        paymentPreference === 'transferencia'
                          ? 'border-amber-600 bg-amber-50 text-amber-900 ring-2 ring-amber-200'
                          : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                      }`}
                    >
                      <Landmark className="h-4 w-4" />
                      Transferencia
                    </button>
                  </div>
                </div>

                {/* Notes */}
                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-600">
                    Notas o aclaraciones (horarios, timbre, etc.)
                  </label>
                  <div className="relative">
                    <FileText className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-stone-400" />
                    <textarea
                      rows={2}
                      value={orderNotes}
                      onChange={(e) => setOrderNotes(e.target.value)}
                      placeholder="Ej: Entregar de 9 a 13 hs, tocar timbre negro..."
                      className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-9 pr-3 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || cartItemsDetailed.length === 0}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-600 py-4 text-base font-extrabold text-white shadow-md hover:bg-amber-700 active:scale-[0.99] transition-all disabled:opacity-60 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Enviando pedido...
                  </>
                ) : (
                  <>
                    Confirmar pedido · {formatCurrency(cartSubtotal)}
                    <ArrowRight className="h-5 w-5" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
