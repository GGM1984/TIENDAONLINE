'use client';

import { useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { useStore } from '@/context/StoreContext';
import AuthCard from '@/components/AuthCard';

function IngresarContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, catalog } = useStore();

  const nextPath = searchParams.get('next') || '/';
  const initialMode = searchParams.get('mode') === 'register' ? 'register' : 'login';

  useEffect(() => {
    if (user) {
      router.replace(nextPath);
    }
  }, [user, router, nextPath]);

  const brandName = catalog?.brand?.company_name || 'HUEVO EXPRESS';

  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:py-14">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-1.5 text-xs font-bold text-stone-500 hover:text-stone-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Volver a la tienda
      </Link>

      <div className="mb-6 text-center">
        <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">
          Tu cuenta en {brandName}
        </h1>
        <p className="mt-1.5 text-sm text-stone-500">
          Ingresá o creá tu cuenta para confirmar pedidos, ver tus precios asignados y seguir tus
          entregas.
        </p>
      </div>

      <AuthCard
        initialMode={initialMode}
        nextPath={nextPath}
        onSuccess={() => router.replace(nextPath)}
      />
    </div>
  );
}

export default function IngresarPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-stone-500">Cargando...</div>}>
      <IngresarContent />
    </Suspense>
  );
}
