'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabaseClient';

export default function LoginForm() {
  const searchParams = useSearchParams();
  const emailFromLink = searchParams.get('email') ?? '';
  const linkFailed = searchParams.get('error') === 'link';

  const [email, setEmail] = useState(emailFromLink);
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);
  const [autoSent, setAutoSent] = useState(false);

  const supabase = createClient();

  // Paso 1: pedir el código por email
  async function sendCode(e?: React.FormEvent, emailToUse?: string) {
    e?.preventDefault();
    setLoading(true);
    setError('');
    setInfo('');

    const target = (emailToUse ?? email).trim();
    const { error } = await supabase.auth.signInWithOtp({
      email: target,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    setLoading(false);
    if (error) {
      setError('No pudimos enviar el código. Revisá el email e intentá de nuevo.');
    } else {
      setEmail(target);
      setStep('code');
    }
  }

  // Paso 2: escribir el código que llegó al email
  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');

    const { error } = await supabase.auth.verifyOtp({
      email,
      token: code.trim(),
      type: 'email',
    });

    if (error) {
      setLoading(false);
      setError('Ese código no es válido o ya venció. Revisá que esté bien copiado o pedí uno nuevo.');
      return;
    }

    // Navegación completa para que la sesión llegue al servidor
    window.location.href = '/dashboard';
  }

  async function resend() {
    await sendCode(undefined, email);
    setCode('');
    setInfo('Te enviamos un código nuevo. Usá el último que te llegó.');
  }

  // Si venimos de la página de gracias de Hotmart con el email en el link,
  // mandamos el código automáticamente.
  useEffect(() => {
    if (emailFromLink && !autoSent) {
      setAutoSent(true);
      sendCode(undefined, emailFromLink);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [emailFromLink]);

  return (
    <div className="card w-full max-w-md p-8 text-center">
      <h1 className="font-heading text-4xl text-gold mb-2">Manifiesta con Lau</h1>
      <p className="font-accent italic text-lg text-white/70 mb-8">
        Tu ritual diario para sostener la constancia que realmente cambia las cosas.
      </p>

      {step === 'code' ? (
        <form onSubmit={verifyCode} className="space-y-4">
          <p className="text-white/90">
            Te enviamos un código a <strong>{email}</strong>. Escribilo acá para entrar.
          </p>

          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            maxLength={10}
            placeholder="Código"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            className="w-full rounded-lg bg-white/10 border border-white/10 px-4 py-3 text-center text-2xl tracking-[0.4em] text-white placeholder-white/40 outline-none focus:border-pink"
          />

          {info && <p className="text-white/70 text-sm">{info}</p>}
          {error && <p className="text-salmon text-sm">{error}</p>}

          <button
            type="submit"
            disabled={loading || code.length < 6}
            className="w-full rounded-lg bg-pink hover:bg-pink/90 transition-colors py-3 font-semibold disabled:opacity-50"
          >
            {loading ? 'Verificando...' : 'Entrar'}
          </button>

          <div className="rounded-lg border border-gold/40 bg-white/5 p-4 text-sm text-white/80">
            📬 <strong>Si no lo ves, revisá la carpeta de Spam / No deseado</strong> o
            Promociones. Si está ahí, marcalo como <em>“No es spam”</em> para que los próximos
            lleguen a tu bandeja principal.
          </div>

          <div className="flex justify-center gap-6 text-sm text-white/60">
            <button type="button" onClick={resend} disabled={loading} className="underline hover:text-white">
              Enviar otro código
            </button>
            <button
              type="button"
              onClick={() => {
                setStep('email');
                setCode('');
                setError('');
                setInfo('');
              }}
              className="underline hover:text-white"
            >
              Cambiar email
            </button>
          </div>
        </form>
      ) : emailFromLink && loading ? (
        <p className="text-white/90">Estamos enviando tu código a {emailFromLink}...</p>
      ) : (
        <form onSubmit={(e) => sendCode(e)} className="space-y-4">
          {linkFailed && (
            <p className="text-salmon text-sm">
              Ese link venció o se abrió en otro dispositivo. Pedí un código nuevo y escribilo acá.
            </p>
          )}
          <input
            type="email"
            required
            placeholder="Tu email (el mismo de tu compra)"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg bg-white/10 border border-white/10 px-4 py-3 text-white placeholder-white/40 outline-none focus:border-pink"
          />
          {error && <p className="text-salmon text-sm">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-pink hover:bg-pink/90 transition-colors py-3 font-semibold disabled:opacity-50"
          >
            {loading ? 'Enviando...' : 'Entrar a mi ritual diario'}
          </button>
        </form>
      )}
    </div>
  );
}
