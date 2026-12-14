export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const raw = (process.env.BOT_TELEMETRY_URL || '').trim().replace(/\/+$/, '');
  if (!raw) {
    return res.status(200).json({
      ok: false,
      offline: true,
      reason: 'BOT_TELEMETRY_URL not configured',
    });
  }

  const candidates = raw.endsWith('/telemetry') ? [raw] : [raw, `${raw}/telemetry`];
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
    } catch {
      // try next candidate
    } finally {
      clearTimeout(timer);
    }
  }

  return res.status(200).json({
    ok: false,
    offline: true,
    reason: 'Upstream telemetry unreachable',
  });
}