// Utilidades para hablar con la API de Mercado Pago (solo servidor).
// Variables necesarias en Vercel:
//   MERCADOPAGO_ACCESS_TOKEN  -> Access Token de PRODUCCIÓN (secreto)
//   MERCADOPAGO_PRICE_ARS     -> precio mensual en pesos, ej: 9900

const MP_API = 'https://api.mercadopago.com';

export function mercadoPagoEnabled(): boolean {
  const price = Number(process.env.MERCADOPAGO_PRICE_ARS);
  return !!process.env.MERCADOPAGO_ACCESS_TOKEN && Number.isFinite(price) && price > 0;
}

export async function mpFetch(path: string, init?: RequestInit) {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!token) throw new Error('Falta MERCADOPAGO_ACCESS_TOKEN');

  const res = await fetch(`${MP_API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    cache: 'no-store',
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data: any = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}
