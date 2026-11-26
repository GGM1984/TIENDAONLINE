'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Package,
  User,
  Clock,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Save,
  Loader2,
  Sparkles,
  ArrowLeft,
  Calendar,
} from 'lucide-react';
import { useStore } from '@/context/StoreContext';
import { fetchMyOnlineOrders } from '@/lib/storeApi';
import { formatCurrency, formatQty, formatDateAR } from '@/lib/pricing';
import { toast } from 'sonner';

export default function CuentaPage() {
  const router = useRouter();
  const { user, authLoading, customerProfile, saveProfile, replaceCartFromOrder } = useStore();

  const [tab, setTab] = useState('pedidos'); // 'pedidos' | 'datos'
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);

  const [form, setForm] = useState({
    name: '',
    phone: '',
    address: '',
    googleMapsUrl: '',
    deliveryWindowStart: '',
    deliveryWindowEnd: '',
    deliveryNotes: '',
    cuit: '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/ingresar?next=/cuenta');
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (customerProfile) {
      setForm({
        name: customerProfile.name || '',
        phone: customerProfile.phone || '',
        address: customerProfile.address || '',
        googleMapsUrl: customerProfile.googleMapsUrl || '',
        deliveryWindowStart: customerProfile.deliveryWindowStart || '',
        deliveryWindowEnd: customerProfile.deliveryWindowEnd || '',
        deliveryNotes: customerProfile.deliveryNotes || '',
        cuit: customerProfile.cuit || '',
      });
    }
  }, [customerProfile]);

  useEffect(() => {
    if (!user) return;
    let mounted = true;
    const load = async () => {
      setOrdersLoading(true);
      try {
        const data = await fetchMyOnlineOrders();
        if (mounted) setOrders(data);
      } catch (err) {
        console.error('Error cargando pedidos:', err);
        toast.error('No pudimos cargar tus pedidos.');
      } finally {
        if (mounted) setOrdersLoading(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, [user]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await saveProfile(form);
      toast.success('Datos actualizados correctamente');
    } catch (err) {
      console.error(err);
      toast.error(err.message || 'No pudimos guardar tus datos');
    } finally {
      setSavingProfile(false);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-amber-600" />
      </div>
    );
  }

  const getOrderBadge = (order) => {
    if (order.status === 'cancelled') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-700">
          <XCircle className="h-3.5 w-3.5" />
          Cancelado
        </span>
      );
    }
    if (order.isDelivered) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Entregado
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
        <Clock className="h-3.5 w-3.5" />
        Pendiente de entrega
      </span>
    );
  };

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-8">
      <Link
        href="/"
        className="mb-5 inline-flex items-center gap-1.5 text-xs font-bold text-stone-500 hover:text-stone-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Volver al catálogo
      </Link>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl border border-stone-200 bg-white p-6 shadow-xs">
        <div>
          <h1 className="text-2xl font-extrabold text-stone-900">
            {customerProfile?.name || user.email}
          </h1>
          <p className="text-sm text-stone-500">{user.email}</p>
        </div>
        <div className="inline-flex items-center gap-2 self-start sm:self-auto rounded-full bg-amber-50 border border-amber-200 px-4 py-2 text-xs font-bold text-amber-900">
          <Sparkles className="h-4 w-4 text-amber-600" />
          Lista asignada: {customerProfile?.priceListName || 'VENTA'}
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex gap-2 border-b border-stone-200">
        <button
          type="button"
          onClick={() => setTab('pedidos')}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-bold transition-colors cursor-pointer ${
            tab === 'pedidos'
              ? 'border-amber-600 text-amber-700'
              : 'border-transparent text-stone-500 hover:text-stone-900'
          }`}
        >
          <Package className="h-4 w-4" />
          Mis Pedidos ({orders.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('datos')}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-bold transition-colors cursor-pointer ${
            tab === 'datos'
              ? 'border-amber-600 text-amber-700'
              : 'border-transparent text-stone-500 hover:text-stone-900'
          }`}
        >
          <User className="h-4 w-4" />
          Mis Datos de Entrega
        </button>
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {tab === 'pedidos' ? (
          ordersLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-36 animate-pulse rounded-2xl border border-stone-200 bg-white"
                />
              ))}
            </div>
          ) : orders.length === 0 ? (
            <div className="rounded-3xl border border-stone-200 bg-white p-12 text-center">
              <p className="text-4xl mb-3">📦</p>
              <h3 className="text-base font-bold text-stone-800">Todavía no tenés pedidos</h3>
              <p className="mt-1 text-sm text-stone-500">
                Cuando confirmes un pedido en la tienda, podrás seguir su estado desde acá.
              </p>
              <Link
                href="/"
                className="mt-5 inline-flex rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-amber-700"
              >
                Ir a comprar
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-3.5">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <span className="text-base font-extrabold text-stone-900">
                          Pedido #{order.id}
                        </span>
                        {getOrderBadge(order)}
                      </div>
                      <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-stone-500">
                        <Calendar className="h-3.5 w-3.5" />
                        Entrega: <strong>{formatDateAR(order.deliveryDate || order.date)}</strong>
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-xl font-extrabold text-stone-900">
                        {formatCurrency(order.total)}
                      </p>
                      <button
                        type="button"
                        onClick={() => replaceCartFromOrder(order.items)}
                        className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-amber-700 hover:text-amber-900 cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Repetir pedido
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 space-y-2">
                    {(order.items || []).map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between text-sm text-stone-700"
                      >
                        <span>
                          <strong className="text-stone-900">{formatQty(item.quantity)}×</strong>{' '}
                          {item.description}{' '}
                          <span className="text-xs text-stone-400">
                            ({formatCurrency(item.unitPrice)} c/u)
                          </span>
                        </span>
                        <span className="font-bold text-stone-900">
                          {formatCurrency(item.total)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {order.orderNotes && (
                    <p className="mt-3 rounded-xl bg-stone-50 px-3 py-2 text-xs text-stone-600 border border-stone-100">
                      {order.orderNotes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )
        ) : (
          <form
            onSubmit={handleSaveProfile}
            className="rounded-3xl border border-stone-200 bg-white p-6 shadow-2xs space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-stone-600">
                  Nombre o comercio
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-stone-600">
                  Teléfono / WhatsApp
                </label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-stone-600">
                Dirección de entrega
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Calle, número, localidad"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-stone-600">
                  Link de Google Maps
                </label>
                <input
                  type="text"
                  value={form.googleMapsUrl}
                  onChange={(e) => setForm({ ...form, googleMapsUrl: e.target.value })}
                  placeholder="https://maps.google.com/..."
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-stone-600">
                  CUIT / DNI (opcional)
                </label>
                <input
                  type="text"
                  value={form.cuit}
                  onChange={(e) => setForm({ ...form, cuit: e.target.value })}
                  placeholder="20-12345678-9"
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-stone-600">
                  Horario entrega desde
                </label>
                <input
                  type="time"
                  value={form.deliveryWindowStart}
                  onChange={(e) => setForm({ ...form, deliveryWindowStart: e.target.value })}
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-stone-600">
                  Horario entrega hasta
                </label>
                <input
                  type="time"
                  value={form.deliveryWindowEnd}
                  onChange={(e) => setForm({ ...form, deliveryWindowEnd: e.target.value })}
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-stone-600">
                Indicaciones fijas de entrega
              </label>
              <textarea
                rows={2}
                value={form.deliveryNotes}
                onChange={(e) => setForm({ ...form, deliveryNotes: e.target.value })}
                placeholder="Ej: Portón verde al costado, avisar 15 minutos antes..."
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
              />
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-6 py-3 text-sm font-extrabold text-white shadow-xs hover:bg-amber-700 disabled:opacity-60 cursor-pointer"
              >
                {savingProfile ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Guardar cambios
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
