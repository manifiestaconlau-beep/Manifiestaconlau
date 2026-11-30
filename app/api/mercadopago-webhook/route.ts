import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabaseServer';
import { mpFetch } from '@/lib/mercadopago';

export const dynamic = 'force-dynamic';

/**
 * Webhook de Mercado Pago (suscripciones).
 *
 * Configurar en Mercado Pago > Tus integraciones > tu aplicación > Webhooks:
 *   URL: https://manifiestaconlau.vercel.app/api/mercadopago-webhook
 *   Eventos: Planes y suscripciones (+ Pagos)
 *
 * SEGURIDAD: nunca confiamos en el contenido del aviso. Solo tomamos el id y le
 * preguntamos directo a Mercado Pago (con nuestro token) cuál es el estado real.
 * Así nadie puede activarse una cuenta mandando avisos falsos.
 *
 * El acceso dura hasta next_payment_date (próximo cobro) que informa Mercado Pago.
 * La app agrega 3 días de margen (ver lib/access.ts).
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ignored = (reason: string) => NextResponse.json({ ok: true, ignored: reason });

export async function POST(req: NextRequest) {
  try {
    const url = new URL(req.url);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let body: any = {};
    try {
      body = await req.json();
    } catch {
      /* el aviso puede venir solo con parámetros en la URL */
    }

    const type: string =
      body?.type ?? body?.topic ?? url.searchParams.get('type') ?? url.searchParams.get('topic') ?? '';
    const id = String(body?.data?.id ?? url.searchParams.get('data.id') ?? url.searchParams.get('id') ?? '');

    if (!id) return ignored('sin id');

    // 1) Averiguar de qué suscripción se trata
    let preapprovalId: string | null = null;

    if (type === 'subscription_preapproval' || type === 'preapproval') {
      preapprovalId = id;
    } else if (type === 'subscription_authorized_payment' || type === 'authorized_payment') {
      const r = await mpFetch(`/authorized_payments/${encodeURIComponent(id)}`);
      if (r.status === 404 || r.status === 400) return ignored('pago no encontrado');
      if (!r.ok) return NextResponse.json({ error: 'Error consultando pago' }, { status: 500 });
      preapprovalId = r.data?.preapproval_id ? String(r.data.preapproval_id) : null;
    }

    if (!preapprovalId) return ignored(`tipo no manejado: ${type}`);

    // 2) Preguntarle a Mercado Pago el estado real de la suscripción
    const r = await mpFetch(`/preapproval/${encodeURIComponent(preapprovalId)}`);
    if (r.status === 404 || r.status === 400) return ignored('suscripción no encontrada');
    if (!r.ok) return NextResponse.json({ error: 'Error consultando suscripción' }, { status: 500 });

    const sub = r.data;
    const userId: string | undefined = sub?.external_reference;
    if (!userId || !UUID_RE.test(userId)) return ignored('suscripción que no es de la app');

    const supabase = createServiceClient();
    const { data: profile } = await supabase
      .from('profiles')
      .select('id, subscription_id')
      .eq('id', userId)
      .maybeSingle();

    if (!profile) return ignored('cuenta no encontrada');

    const subscriptionId = `MP-${preapprovalId}`;
    console.log('Webhook Mercado Pago:', { type, preapprovalId, status: sub.status, userId });

    if (sub.status === 'authorized') {
      // Activa o renueva: el acceso llega hasta el próximo cobro
      const next = sub.next_payment_date ? new Date(sub.next_payment_date) : null;
      const expiresAt =
        next && !isNaN(next.getTime()) ? next : new Date(Date.now() + 31 * 24 * 60 * 60 * 1000);

      const { error } = await supabase
        .from('profiles')
        .update({
          subscription_status: 'active',
          subscription_id: subscriptionId,
          subscription_plan: 'Mercado Pago mensual',
          subscription_expires_at: expiresAt.toISOString(),
        })
        .eq('id', userId);

      if (error) {
        console.error('Error activando suscripción MP:', error);
        return NextResponse.json({ error: 'Error de base de datos' }, { status: 500 });
      }
      return NextResponse.json({ ok: true, status: 'activa' });
    }

    if (sub.status === 'cancelled' || sub.status === 'paused') {
      // Solo si es la suscripción de Mercado Pago que tiene guardada (no pisar un pago de Hotmart).
      // No tocamos la fecha: conserva el acceso hasta el fin del período pagado.
      if (profile.subscription_id === subscriptionId) {
        const { error } = await supabase
          .from('profiles')
          .update({ subscription_status: 'cancelled' })
          .eq('id', userId);

        if (error) {
          console.error('Error marcando cancelación MP:', error);
          return NextResponse.json({ error: 'Error de base de datos' }, { status: 500 });
        }
      }
      return NextResponse.json({ ok: true, status: 'cancelada' });
    }

    return ignored(`estado sin acción: ${sub.status}`);
  } catch (err) {
    console.error('Error en webhook Mercado Pago:', err);
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}

// Mercado Pago a veces verifica la URL con un GET
export async function GET() {
  return NextResponse.json({ ok: true });
}
