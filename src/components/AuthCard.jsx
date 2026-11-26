'use client';

import { useState } from 'react';
import { Mail, Lock, User, Phone, MapPin, Eye, EyeOff, Loader2, CheckCircle2 } from 'lucide-react';
import { useStore } from '@/context/StoreContext';
import { toast } from 'sonner';

function GoogleIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export default function AuthCard({ initialMode = 'login', nextPath = '/', onSuccess }) {
  const { signInWithEmail, signUpWithEmail, signInWithGoogle, resetPassword } = useStore();
  const [mode, setMode] = useState(initialMode); // 'login' | 'register' | 'forgot'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [infoMessage, setInfoMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const handleGoogle = async () => {
    setErrorMessage('');
    setGoogleLoading(true);
    try {
      await signInWithGoogle(nextPath);
    } catch (err) {
      console.error('Google OAuth error:', err);
      setErrorMessage(
        err.message?.includes('provider is not enabled')
          ? 'El acceso con Google todavía debe habilitarse en el panel de Supabase (Authentication → Providers → Google).'
          : err.message || 'No pudimos conectar con Google.'
      );
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');

    if (mode === 'forgot') {
      if (!email.trim()) {
        setErrorMessage('Ingresá tu correo electrónico');
        return;
      }
      setSubmitting(true);
      try {
        await resetPassword(email);
        setInfoMessage(
          'Si existe una cuenta con ese correo, te enviamos un enlace para restablecer tu contraseña.'
        );
      } catch (err) {
        setErrorMessage(err.message || 'No se pudo enviar el correo de recuperación.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'register') {
      if (!fullName.trim()) {
        setErrorMessage('Ingresá tu nombre o el nombre de tu comercio.');
        return;
      }
      if (password.length < 6) {
        setErrorMessage('La contraseña debe tener al menos 6 caracteres.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage('Las contraseñas no coinciden.');
        return;
      }

      setSubmitting(true);
      try {
        const res = await signUpWithEmail({
          email,
          password,
          fullName,
          phone,
          address,
        });

        if (res.session) {
          toast.success('¡Cuenta creada! Ya estás listo para hacer tu pedido.');
          if (onSuccess) onSuccess();
        } else {
          setInfoMessage(
            '¡Cuenta creada! Revisá tu correo electrónico para confirmar tu cuenta y luego iniciá sesión.'
          );
          setMode('login');
        }
      } catch (err) {
        let msg = err.message || 'No pudimos crear la cuenta.';
        if (msg.toLowerCase().includes('already registered')) {
          msg = 'Ese correo ya está registrado. Probá iniciar sesión.';
        }
        setErrorMessage(msg);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Login
    setSubmitting(true);
    try {
      await signInWithEmail({ email, password });
      toast.success('¡Bienvenido de nuevo!');
      if (onSuccess) onSuccess();
    } catch (err) {
      let msg = err.message || 'No pudimos iniciar sesión.';
      if (msg.toLowerCase().includes('invalid login')) {
        msg = 'Correo o contraseña incorrectos.';
      } else if (msg.toLowerCase().includes('email not confirmed')) {
        msg = 'Todavía falta confirmar tu correo. Revisá tu bandeja de entrada o spam.';
      }
      setErrorMessage(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full rounded-3xl border border-stone-200 bg-white p-6 sm:p-8 shadow-sm">
      {/* Mode Switcher */}
      {mode !== 'forgot' && (
        <div className="mb-6 grid grid-cols-2 rounded-2xl bg-stone-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMessage('');
              setInfoMessage('');
            }}
            className={`rounded-xl py-2.5 text-sm font-bold transition-all cursor-pointer ${
              mode === 'login'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setErrorMessage('');
              setInfoMessage('');
            }}
            className={`rounded-xl py-2.5 text-sm font-bold transition-all cursor-pointer ${
              mode === 'register'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            Crear cuenta
          </button>
        </div>
      )}

      {/* Google Button */}
      {mode !== 'forgot' && (
        <>
          <button
            type="button"
            onClick={handleGoogle}
            disabled={googleLoading || submitting}
            className="flex w-full items-center justify-center gap-3 rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm font-bold text-stone-800 shadow-2xs hover:bg-stone-50 active:scale-[0.99] transition-all disabled:opacity-60 cursor-pointer"
          >
            {googleLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <GoogleIcon />}
            <span>Continuar con Google</span>
          </button>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-stone-200" />
            <span className="text-xs font-medium text-stone-400">o con tu correo</span>
            <div className="h-px flex-1 bg-stone-200" />
          </div>
        </>
      )}

      {mode === 'forgot' && (
        <div className="mb-5">
          <h3 className="text-lg font-extrabold text-stone-900">Recuperar contraseña</h3>
          <p className="mt-1 text-sm text-stone-500">
            Ingresá tu correo y te enviaremos un enlace para elegir una nueva contraseña.
          </p>
        </div>
      )}

      {infoMessage && (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
          <span>{infoMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm font-medium text-rose-700">
          {errorMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === 'register' && (
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-stone-600">
              Nombre completo o comercio *
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ej: Panadería Don José / Juan Pérez"
                className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
              />
            </div>
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-stone-600">
            Correo electrónico *
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@correo.com"
              className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
            />
          </div>
        </div>

        {mode !== 'forgot' && (
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-stone-600">
              Contraseña *
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-10 pr-10 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
        )}

        {mode === 'register' && (
          <>
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-stone-600">
                Repetir contraseña *
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repetí tu contraseña"
                  className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-stone-600">
                  Teléfono / WhatsApp
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Ej: 11 5555-4444"
                    className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-10 pr-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-stone-600">
                  Dirección de entrega
                </label>
                <div className="relative">
                  <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Calle y altura"
                    className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-10 pr-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
                  />
                </div>
              </div>
            </div>
          </>
        )}

        <button
          type="submit"
          disabled={submitting || googleLoading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 py-3 text-sm font-extrabold text-white shadow-sm hover:bg-amber-700 active:scale-[0.99] transition-all disabled:opacity-60 cursor-pointer"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {mode === 'login' && 'Ingresar'}
          {mode === 'register' && 'Crear mi cuenta'}
          {mode === 'forgot' && 'Enviar enlace de recuperación'}
        </button>
      </form>

      <div className="mt-4 text-center">
        {mode === 'login' && (
          <button
            type="button"
            onClick={() => {
              setMode('forgot');
              setErrorMessage('');
              setInfoMessage('');
            }}
            className="text-xs font-semibold text-stone-500 hover:text-amber-700 underline cursor-pointer"
          >
            ¿Olvidaste tu contraseña?
          </button>
        )}
        {mode === 'forgot' && (
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMessage('');
              setInfoMessage('');
            }}
            className="text-xs font-semibold text-stone-500 hover:text-amber-700 underline cursor-pointer"
          >
            Volver a iniciar sesión
          </button>
        )}
      </div>
    </div>
  );
}
