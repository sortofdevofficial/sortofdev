(() => {
  const DISCORD_HANDLE = 'sortofdev';
  const sessionStart = Date.now();

  // Client-side deterrents (note: determined users can still bypass client scripts)
  document.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (
      e.key === 'F12' ||
      (e.ctrlKey && e.shiftKey && ['i', 'j', 'c', 'k'].includes(k)) ||
      (e.metaKey && e.altKey && ['i', 'j', 'c'].includes(k)) ||
      ((e.ctrlKey || e.metaKey) && ['u', 's'].includes(k))
    ) {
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
  const replayBtn = document.getElementById('replayBtn');
  const probeBtn = document.getElementById('probeBtn');
  const copyDiscordBtn = document.getElementById('copyDiscordBtn');
  const toastEl = document.getElementById('toast');
  const liveUptimeEl = document.getElementById('liveUptime');
  const heroStatusText = document.getElementById('heroStatusText');

  const wait = ms => new Promise(r => setTimeout(r, ms));

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toastEl.classList.remove('show'), 1800);
  }

  async function copyText(text, label) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    showToast(`${label} copied`);
  }

  function spawnSparks(x, y, count = 14) {
    for (let i = 0; i < count; i++) {
      const sp = document.createElement('span');
      sp.className = 'spark';
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const dist = 26 + Math.random() * 44;
      sp.style.left = `${x}px`;
      sp.style.top = `${y}px`;
      sp.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
      sp.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
      document.body.appendChild(sp);
      setTimeout(() => sp.remove(), 660);
    }
  }

  function moveCursorTo(x, y, tagText = 'sortofdev') {
    cursorTag.textContent = tagText;
    cursorEl.style.opacity = '1';
    cursorEl.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
  }

  async function tapCursor(x, y, tagText) {
    moveCursorTo(x, y, tagText);
    await wait(240);
    cursorEl.classList.add('snapping');
    spawnSparks(x, y, 10);
    await wait(160);
    cursorEl.classList.remove('snapping');
  }

  function formatDuration(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const d = Math.floor(totalSec / 86400);
    const h = Math.floor((totalSec % 86400) / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    const p = n => String(n).padStart(2, '0');
    return `${p(d)}d ${p(h)}h ${p(m)}m ${p(s)}s`;
  }

  const nodeState = {
    'https://dbot.wisp.uno': { since: Date.now(), lastUp: null },
    'http://78.154.103.9:16354': { since: Date.now(), lastUp: null },
  };

  async function probeEndpoint(url) {
    const start = performance.now();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4500);
    try {
      await fetch(url, { mode: 'no-cors', cache: 'no-store', signal: ctrl.signal });
      const rtt = Math.round(performance.now() - start);
      nodeState[url].lastUp = Date.now();
      return { ok: true, rtt, detail: 'Reachable via browser fetch (opaque response)' };
    } catch (err) {
      const rtt = Math.round(performance.now() - start);
      const isTimeout = err?.name === 'AbortError';
      return {
        ok: false,
        rtt: isTimeout ? null : rtt,
        detail: isTimeout
          ? 'Timed out from browser (port/host filtered or unreachable)'
          : 'Blocked/unreachable from browser (CORS, TLS/port, or offline)',
      };
    } finally {
      clearTimeout(timer);
    }
  }

  function updateUptimes() {
    const sessionUptime = formatDuration(Date.now() - sessionStart);
    liveUptimeEl.textContent = sessionUptime;
    document.querySelectorAll('.node-card').forEach(card => {
      const url = card.dataset.target;
      const st = nodeState[url];
      const el = card.querySelector('[data-role="uptime"]');
      if (el && st) el.textContent = formatDuration(Date.now() - st.since);
    });
  }

  async function runProbes() {
    const cards = [...document.querySelectorAll('.node-card')];
    let anyOk = false;

    for (const card of cards) {
      const url = card.dataset.target;
      const stateEl = card.querySelector('[data-role="state"]');
      const rttEl = card.querySelector('[data-role="rtt"]');
      const detailEl = card.querySelector('[data-role="detail"]');
      stateEl.textContent = 'PROBING';
      detailEl.textContent = 'Probing from current browser...';

      const res = await probeEndpoint(url);
      if (res.ok) anyOk = true;
      stateEl.textContent = res.ok ? 'RESPONDED' : 'NO REPLY';
      rttEl.textContent = res.rtt != null ? `${res.rtt} ms` : 'timeout';
      detailEl.textContent = res.detail;
    }

    heroStatusText.textContent = anyOk ? 'NODE LIVE' : 'NODE CHECKED';
  }

  let seqId = 0;

  async function runWelcomeBuild() {
    const id = ++seqId;
    document.body.classList.remove('entered');
    document.body.classList.add('building');
    siteEl.setAttribute('aria-hidden', 'true');
    welcomeBtn.disabled = true;
    welcomeBtn.classList.remove('built', 'tapped');
    welcomeWire.classList.remove('active');

    document.querySelectorAll('.build-target').forEach(el => el.classList.remove('constructed'));

    const rect = welcomeWire.getBoundingClientRect();
    welcomeDim.textContent = `${Math.round(rect.width)}px × ${Math.round(rect.height)}px`;

    moveCursorTo(window.innerWidth * 0.2, window.innerHeight * 0.25, 'init');
    await wait(260);
    if (id !== seqId) return;

    welcomeWire.classList.add('active');
    await tapCursor(rect.left, rect.top, 'tl');
    await tapCursor(rect.right, rect.top, 'tr');
    await tapCursor(rect.right, rect.bottom, 'br');
    await tapCursor(rect.left, rect.bottom, 'bl');
    if (id !== seqId) return;

    welcomeBtn.classList.add('built');
    welcomeBtn.disabled = false;
    scanline.classList.remove('sweep');
    void scanline.offsetWidth;
    scanline.classList.add('sweep');

    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    moveCursorTo(cx, cy, 'Welcome');
    await wait(360);
    if (id !== seqId) return;

    cursorEl.style.opacity = '0';
  }

  async function enterSite() {
    if (welcomeBtn.disabled) return;
    welcomeBtn.classList.add('tapped');
    const r = welcomeBtn.getBoundingClientRect();
    spawnSparks(r.left + r.width / 2, r.top + r.height / 2, 18);
    await wait(160);

    document.body.classList.add('entered');
    siteEl.setAttribute('aria-hidden', 'false');

    const targets = [...document.querySelectorAll('.build-target')];
    for (const el of targets) {
      await wait(130);
      el.classList.add('constructed');
      const box = el.getBoundingClientRect();
      moveCursorTo(Math.min(window.innerWidth - 40, box.left + 44), Math.min(window.innerHeight - 40, box.top + 18), el.dataset.build);
    }

    await wait(320);
    cursorEl.style.opacity = '0';
    runProbes();
  }

  welcomeBtn.addEventListener('click', enterSite);
  replayBtn.addEventListener('click', runWelcomeBuild);
  probeBtn.addEventListener('click', runProbes);
  copyDiscordBtn.addEventListener('click', () => copyText(DISCORD_HANDLE, 'Discord'));

  document.querySelectorAll('[data-copy]').forEach(btn => {
    btn.addEventListener('click', () => copyText(btn.dataset.copy, btn.dataset.copy));
  });

  updateUptimes();
  setInterval(updateUptimes, 1000);
  setInterval(runProbes, 30000);
  runWelcomeBuild();
})();