'use client';

import { useState } from 'react';

export default function PayWithMercadoPago({ label }: { label: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function pay() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/mercadopago/checkout', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error('checkout');
      window.location.href = data.url;
    } catch {
      setLoading(false);
      setError('No pudimos abrir Mercado Pago. Intentá de nuevo en unos minutos.');
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={pay}
        disabled={loading}
        className="w-full rounded-lg bg-pink hover:bg-pink/90 transition-colors px-6 py-3 font-semibold disabled:opacity-50"
      >
        {loading ? 'Abriendo Mercado Pago...' : label}
      </button>
      {error && <p className="text-salmon text-sm mt-2">{error}</p>}
    </div>
  );
}
