function normalizeUrl(raw) {
  const trimmed = String(raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const base = normalizeUrl(process.env.BOT_TELEMETRY_URL);
  if (!base) {
    return res.status(200).json({
      ok: false,
      offline: true,
      reason: 'BOT_TELEMETRY_URL not configured',
    });
  }

  const candidates = base.endsWith('/telemetry') ? [base] : [base, `${base}/telemetry`];
  let lastDetail = 'connection failed';

  for (const url of candidates) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      const upstream = await fetch(url, {
        cache: 'no-store',
        signal: ctrl.signal,
        headers: { Accept: 'application/json' },
      });
      const data = await upstream.json().catch(() => null);
      if (upstream.ok && data && typeof data === 'object' && data.ok !== false) {
        return res.status(200).json({ ...data, ok: true });
      }
      lastDetail = `HTTP ${upstream.status}`;
    } catch (err) {
      lastDetail = err?.name === 'AbortError' ? 'timeout' : (err?.cause?.code || err?.message || 'network error');
    } finally {
      clearTimeout(timer);
    }
  }

  return res.status(200).json({
    ok: false,
    offline: true,
    reason: `Upstream telemetry unreachable (${lastDetail})`,
  });
}