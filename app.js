(() => {
  const SITE_URL = 'https://sortofdev.vercel.app/';
  const COPY_VALUE = 'sortofdev';
  const startMs = Date.now();

  document.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (e.key === 'F12' || (e.ctrlKey && e.shiftKey && ['i', 'j', 'c', 'k'].includes(k)) || ((e.ctrlKey || e.metaKey) && ['u', 's'].includes(k))) {
      e.preventDefault();
    }
  });

  const cursorEl = document.getElementById('builderCursor');
  const cursorTag = document.getElementById('cursorTag');
  const welcomeWire = document.getElementById('welcomeWire');
  const welcomeDim = document.getElementById('welcomeDim');
  const welcomeBtn = document.getElementById('welcomeBtn');
  const scanline = document.getElementById('scanline');
  const siteEl = document.getElementById('site');
  const syncBtn = document.getElementById('syncBtn');
  const replayBtn = document.getElementById('replayBtn');
  const copyDiscordBtn = document.getElementById('copyDiscordBtn');
  const toastEl = document.getElementById('toast');
  const siteUptimeEl = document.getElementById('siteUptime');
  const bridgeStateEl = document.getElementById('bridgeState');

  const wait = ms => new Promise(r => setTimeout(r, ms));
  const fmt = ms => {
    const s = Math.max(0, Math.floor(ms / 1000));
    const p = n => String(n).padStart(2, '0');
    return `${p(Math.floor(s / 86400))}d ${p(Math.floor((s % 86400) / 3600))}h ${p(Math.floor((s % 3600) / 60))}m ${p(s % 60)}s`;
  };

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toastEl.classList.remove('show'), 1600);
  }

  async function copy(val) {
    try { await navigator.clipboard.writeText(val); } catch {}
    toast(`Copied: ${val}`);
  }

  function sparks(x, y, n = 12) {
    for (let i = 0; i < n; i++) {
      const sp = document.createElement('span');
      sp.className = 'spark';
      const a = (Math.PI * 2 * i) / n;
      const d = 24 + Math.random() * 38;
      sp.style.left = `${x}px`; sp.style.top = `${y}px`;
      sp.style.setProperty('--dx', `${Math.cos(a) * d}px`);
      sp.style.setProperty('--dy', `${Math.sin(a) * d}px`);
      document.body.appendChild(sp);
      setTimeout(() => sp.remove(), 620);
    }
  }

  function moveCursor(x, y, tag = 'sortofdev') {
    cursorTag.textContent = tag;
    cursorEl.style.opacity = '1';
    cursorEl.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
  }

  async function tapCursor(x, y, tag) {
    moveCursor(x, y, tag);
    await wait(220);
    cursorEl.classList.add('snapping');
    sparks(x, y, 8);
    await wait(140);
    cursorEl.classList.remove('snapping');
  }

  const nodeMeta = {
    'https://dbot.wisp.uno': { since: Date.now() },
    'http://78.154.103.9:16354': { since: Date.now() },
  };

  async function pingBot(url) {
    const t0 = performance.now();
    const ctrl = new AbortController();
    const id = setTimeout(() => ctrl.abort(), 4000);
    try {
      const res = await fetch(url, { cache: 'no-store', signal: ctrl.signal });
      const rtt = Math.round(performance.now() - t0);
      let info = 'OK';
      if (res.headers.get('content-type')?.includes('application/json')) {
        const j = await res.json().catch(() => null);
        if (j?.ok) info = `guilds:${j.guilds} members:${j.members} vc:${j.voice}`;
      }
      return { up: true, rtt, info };
    } catch {
      try {
        await fetch(url, { mode: 'no-cors', cache: 'no-store', signal: ctrl.signal });
        return { up: true, rtt: Math.round(performance.now() - t0), info: 'Reachable' };
      } catch (e) {
        return { up: false, rtt: e?.name === 'AbortError' ? null : Math.round(performance.now() - t0), info: 'Unreachable' };
      }
    } finally { clearTimeout(id); }
  }

  async function syncAll() {
    const cards = [...document.querySelectorAll('.node-card')];
    let anyUp = false;
    for (const c of cards) {
      const url = c.dataset.url;
      c.querySelector('[data-role="state"]').textContent = 'PING';
      const r = await pingBot(url);
      if (r.up) anyUp = true;
      c.querySelector('[data-role="state"]').textContent = r.up ? 'ONLINE' : 'OFFLINE';
      c.querySelector('[data-role="rtt"]').textContent = r.rtt != null ? `${r.rtt}ms` : '—';
      c.querySelector('[data-role="info"]').textContent = r.info;
    }
    bridgeStateEl.textContent = anyUp ? 'CONNECTED' : 'STANDBY';
    fetch(`${SITE_URL}?sync=${Date.now()}`, { mode: 'no-cors', cache: 'no-store' }).catch(() => {});
  }

  let runId = 0;
  async function runBuild() {
    const id = ++runId;
    document.body.classList.remove('entered');
    siteEl.setAttribute('aria-hidden', 'true');
    welcomeBtn.disabled = true;
    welcomeBtn.classList.remove('built', 'tapped');
    welcomeWire.classList.remove('active');
    document.querySelectorAll('.build-target').forEach(el => el.classList.remove('constructed'));

    const rect = welcomeWire.getBoundingClientRect();
    welcomeDim.textContent = `${Math.round(rect.width)}px × ${Math.round(rect.height)}px`;

    welcomeWire.classList.add('active');
    await tapCursor(rect.left, rect.top, 'tl');
    await tapCursor(rect.right, rect.top, 'tr');
    await tapCursor(rect.right, rect.bottom, 'br');
    await tapCursor(rect.left, rect.bottom, 'bl');
    if (id !== runId) return;

    welcomeBtn.classList.add('built');
    welcomeBtn.disabled = false;
    scanline.classList.remove('sweep'); void scanline.offsetWidth; scanline.classList.add('sweep');
    moveCursor(rect.left + rect.width / 2, rect.top + rect.height / 2, 'Welcome');
    await wait(320);
    if (id !== runId) return;
    cursorEl.style.opacity = '0';
  }

  async function enter() {
    if (welcomeBtn.disabled) return;
    welcomeBtn.classList.add('tapped');
    const r = welcomeBtn.getBoundingClientRect();
    sparks(r.left + r.width / 2, r.top + r.height / 2, 16);
    await wait(140);
    document.body.classList.add('entered');
    siteEl.setAttribute('aria-hidden', 'false');

    for (const el of document.querySelectorAll('.build-target')) {
      await wait(120);
      el.classList.add('constructed');
      const b = el.getBoundingClientRect();
      moveCursor(Math.min(window.innerWidth - 40, b.left + 40), Math.min(window.innerHeight - 40, b.top + 16), el.dataset.build);
    }
    await wait(280);
    cursorEl.style.opacity = '0';
    syncAll();
  }

  welcomeBtn.addEventListener('click', enter);
  replayBtn.addEventListener('click', runBuild);
  syncBtn.addEventListener('click', syncAll);
  copyDiscordBtn.addEventListener('click', () => copy(COPY_VALUE));
  document.querySelectorAll('[data-copy]').forEach(b => b.addEventListener('click', () => copy(b.dataset.copy)));

  setInterval(() => {
    siteUptimeEl.textContent = fmt(Date.now() - startMs);
    document.querySelectorAll('.node-card').forEach(c => {
      const m = nodeMeta[c.dataset.url];
      if (m) c.querySelector('[data-role="up"]').textContent = fmt(Date.now() - m.since);
    });
  }, 1000);
  setInterval(syncAll, 30000);
  runBuild();
})();