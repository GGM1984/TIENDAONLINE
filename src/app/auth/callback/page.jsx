'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';

function CallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState('Completando inicio de sesión...');

  useEffect(() => {
    const finishAuth = async () => {
      try {
        const code = searchParams.get('code');
        const next = searchParams.get('next') || '/';

        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) {
            console.error('OAuth code exchange error:', error);
            setStatus('No pudimos validar tu sesión. Redirigiendo...');
            setTimeout(() => router.replace('/ingresar'), 1500);
            return;
          }
        }

        // Wait briefly for session hydration
        await supabase.auth.getSession();
        router.replace(next);
      } catch (err) {
        console.error('Auth callback error:', err);
        router.replace('/ingresar');
      }
    };

    finishAuth();
  }, [router, searchParams]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4 text-center">
      <Loader2 className="h-8 w-8 animate-spin text-amber-600" />
      <p className="text-sm font-semibold text-stone-700">{status}</p>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-stone-500">Validando sesión...</div>}>
      <CallbackContent />
    </Suspense>
  );
}
