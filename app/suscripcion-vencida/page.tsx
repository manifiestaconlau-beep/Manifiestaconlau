import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createServerSupabaseClient } from '@/lib/supabaseServer';
import { getAccess } from '@/lib/access';
import { hotmartCheckoutUrl } from '@/lib/hotmart';
import { mercadoPagoEnabled } from '@/lib/mercadopago';
import PayWithMercadoPago from '@/components/PayWithMercadoPago';

export const dynamic = 'force-dynamic';

export default async function SuscripcionPage({
  searchParams,
}: {
  searchParams: { pago?: string };
}) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const { data: profile } = await supabase
    .from('profiles')
    .select('subscription_status, subscription_expires_at, trial_ends_at')
    .eq('id', user.id)
    .single();

  const access = getAccess(profile);
  const confirmando = searchParams?.pago === 'mp';
  const showMercadoPago = mercadoPagoEnabled();
  const priceArs = Number(process.env.MERCADOPAGO_PRICE_ARS);
  const priceLabel = Number.isFinite(priceArs)
    ? new Intl.NumberFormat('es-AR').format(priceArs)
    : '';

  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-10">
      <div className="card w-full max-w-md p-8 text-center">
        <h1 className="font-heading text-3xl text-pink mb-4">
          {access.inTrial ? 'Suscribite a Manifiesta con Lau' : 'Tu prueba gratis terminó'}
        </h1>

        {confirmando ? (
          <div className="rounded-lg border border-gold/40 bg-white/5 p-4 mb-6 text-sm text-white/80">
            ⏳ Estamos confirmando tu pago con Mercado Pago. Suele tardar unos minutos. Cuando esté
            confirmado, tocá <strong>Entrar a mi ritual</strong>.
            <Link
              href="/dashboard"
              className="mt-3 inline-block rounded-full bg-pink px-5 py-1.5 font-semibold"
            >
              Entrar a mi ritual
            </Link>
          </div>
        ) : (
          <p className="text-white/80 mb-6">
            {access.inTrial
              ? `Tu prueba gratis sigue activa (te quedan ${access.trialDaysLeft} ${
                  access.trialDaysLeft === 1 ? 'día' : 'días'
                }). Podés suscribirte ahora o cuando termine.`
              : 'Para seguir con tu ritual diario necesitás una suscripción. Elegí cómo querés pagar.'}
          </p>
        )}

        <div className="space-y-3">
          {showMercadoPago && (
            <PayWithMercadoPago
              label={`Pagar en pesos argentinos${priceLabel ? ` · $${priceLabel}/mes` : ''} (Mercado Pago)`}
            />
          )}

          <a
            href={hotmartCheckoutUrl(user.email)}
            className="block w-full rounded-lg border border-white/30 hover:bg-white/10 transition-colors px-6 py-3 font-semibold"
          >
            Pagar en dólares (Hotmart)
          </a>
        </div>

        <p className="text-white/50 text-xs mt-6">
          Si ya pagaste y ves este mensaje, esperá unos minutos y volvé a entrar. Si pagás con otro
          email, escribinos así te activamos la cuenta.
        </p>

        {access.hasAccess && (
          <Link href="/dashboard" className="mt-4 inline-block text-sm underline text-white/60">
            Volver a mi ritual
          </Link>
        )}
      </div>
    </main>
  );
}
