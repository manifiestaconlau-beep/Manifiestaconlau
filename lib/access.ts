// Regla única de acceso: sirve para el middleware y para el dashboard.
// Tiene acceso quien (a) tiene suscripción paga vigente, (b) canceló pero todavía
// está dentro del período que ya pagó, o (c) está dentro de su prueba gratis.

// Días de margen después del vencimiento para quien está pagando ('active'),
// por si Hotmart tarda en confirmar el cobro de la renovación.
export const GRACE_DAYS = 3;

export type ProfileAccess =
  | {
      subscription_status?: string | null;
      subscription_expires_at?: string | null;
      trial_ends_at?: string | null;
    }
  | null
  | undefined;

export function getAccess(profile: ProfileAccess) {
  const now = Date.now();

  const expiresAt = profile?.subscription_expires_at
    ? new Date(profile.subscription_expires_at).getTime()
    : null;

  // 'active': paga y vigente (+ días de margen para la renovación).
  // 'cancelled': canceló, conserva el acceso hasta el fin del período pagado (sin margen,
  //   así un reembolso corta el acceso en el momento).
  const isPaid =
    (profile?.subscription_status === 'active' &&
      (expiresAt === null || expiresAt + GRACE_DAYS * 86400000 > now)) ||
    (profile?.subscription_status === 'cancelled' && expiresAt !== null && expiresAt > now);

  const trialEnd = profile?.trial_ends_at ? new Date(profile.trial_ends_at).getTime() : 0;
  const inTrial = !isPaid && trialEnd > now;
  const trialDaysLeft = inTrial ? Math.ceil((trialEnd - now) / 86400000) : 0;

  return { hasAccess: isPaid || inTrial, isPaid, inTrial, trialDaysLeft };
}
