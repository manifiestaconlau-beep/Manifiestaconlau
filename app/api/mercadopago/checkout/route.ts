import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabaseServer';
import { mercadoPagoEnabled, mpFetch } from '@/lib/mercadopago';

export const dynamic = 'force-dynamic';

/**
 * Crea una suscripción mensual en Mercado Pago (en pesos) para la usuaria que
 * está logueada y devuelve el link de pago. La suscripción queda vinculada a
 * su cuenta por su id (external_reference), así no importa con qué email pague.
 */
export async function POST(req: NextRequest) {
  if (!mercadoPagoEnabled()) {
    return NextResponse.json({ error: 'Mercado Pago no está configurado' }, { status: 503 });
  }

  const supabase = createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    return NextResponse.json({ error: 'No autenticada' }, { status: 401 });
  }

  const origin = new URL(req.url).origin;

  const { ok, data } = await mpFetch('/preapproval', {
    method: 'POST',
    body: JSON.stringify({
      reason: 'Manifiesta con Lau - suscripción mensual',
      external_reference: user.id,
      payer_email: user.email,
      auto_recurring: {
        frequency: 1,
        frequency_type: 'months',
        transaction_amount: Number(process.env.MERCADOPAGO_PRICE_ARS),
        currency_id: 'ARS',
      },
      back_url: `${origin}/suscripcion-vencida?pago=mp`,
      status: 'pending',
    }),
  });

  if (!ok || !data?.init_point) {
    console.error('Mercado Pago: no se pudo crear la suscripción', data);
    return NextResponse.json({ error: 'No se pudo crear el pago' }, { status: 502 });
  }

  return NextResponse.json({ url: data.init_point });
}
