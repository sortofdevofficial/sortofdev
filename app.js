(() => {
  const GUILD_ID = '1503297362246897694';
  const WIDGET_URL = `https://discord.com/api/guilds/${GUILD_ID}/widget.json`;
  const pageLoadedAt = Date.now();
  let bridgeOnlineSince = null;

  const cursorEl = document.getElementById('builderCursor');
  const cursorTag = document.getElementById('cursorTag');
  const welcomeWire = document.getElementById('welcomeWire');
  const welcomeDim = document.getElementById('welcomeDim');
  const welcomeBtn = document.getElementById('welcomeBtn');
  const scanline = document.getElementById('scanline');
  const siteEl = document.getElementById('site');
  const syncBtn = document.getElementById('syncBtn');
  const replayBtn = document.getElementById('replayBtn');
  const copyIdBtn = document.getElementById('copyIdBtn');
  const inviteLink = document.getElementById('inviteLink');
  const guildTitleEl = document.getElementById('guildTitle');
  const guildSubtitleEl = document.getElementById('guildSubtitle');
  const toastEl = document.getElementById('toast');
  const siteUptimeEl = document.getElementById('siteUptime');
  const bridgeStateEl = document.getElementById('bridgeState');

  const wait = ms => new Promise(r => setTimeout(r, ms));
  const fmtDuration = ms => {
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
    await wait(200);
    cursorEl.classList.add('snapping');
    sparks(x, y, 8);
    await wait(130);
    cursorEl.classList.remove('snapping');
  }

  async function fetchWidget(card) {
    const t0 = performance.now();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4500);
    try {
      const res = await fetch(WIDGET_URL, { cache: 'no-store', signal: ctrl.signal });
      const rtt = Math.round(performance.now() - t0);
      if (!res.ok) {
        card.querySelector('[data-role="state"]').textContent = `HTTP ${res.status}`;
        card.querySelector('[data-role="rtt"]').textContent = `${rtt}ms`;
        card.querySelector('[data-role="info"]').textContent = res.status === 404 ? 'Widget disabled in server settings' : `Request failed (${res.status})`;
        return false;
      }
      const data = await res.json();
      const members = Array.isArray(data.members) ? data.members : [];
      const inVc = members.filter(m => Boolean(m.channel_id)).length;
      const onlineCount = typeof data.presence_count === 'number' ? data.presence_count : members.length;

      if (data.name) guildTitleEl.textContent = data.name;
      guildSubtitleEl.textContent = `${onlineCount} online • ${inVc} in voice • ${data.channels?.length || 0} channels`;
      if (data.instant_invite) inviteLink.href = data.instant_invite;

      card.querySelector('[data-role="state"]').textContent = 'LIVE';
      card.querySelector('[data-role="rtt"]').textContent = `${rtt}ms`;
      card.querySelector('[data-role="online"]').textContent = String(onlineCount);
      card.querySelector('[data-role="vc"]').textContent = String(inVc);
      card.querySelector('[data-role="info"]').textContent = members.length ? `Synced ${members.length} visible members` : 'Widget active (no visible members)';
      return true;
    } catch (err) {
      const rtt = Math.round(performance.now() - t0);
      card.querySelector('[data-role="state"]').textContent = 'OFFLINE';
      card.querySelector('[data-role="rtt"]').textContent = err?.name === 'AbortError' ? 'TIMEOUT' : `${rtt}ms`;
      card.querySelector('[data-role="info"]').textContent = 'Could not reach Discord widget endpoint';
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  async function fetchBridge(card) {
    const url = card.dataset.url;
    const t0 = performance.now();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4500);
    try {
      const res = await fetch(url, { cache: 'no-store', signal: ctrl.signal });
      const rtt = Math.round(performance.now() - t0);
      let info = `HTTP ${res.status}`;
      if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
        const j = await res.json().catch(() => null);
        if (j?.ok) {
          info = `guilds:${j.guilds} members:${j.members} vc:${j.voice}`;
          if (typeof j.uptimeSec === 'number') bridgeOnlineSince = Date.now() - j.uptimeSec * 1000;
        }
      }
      if (!bridgeOnlineSince) bridgeOnlineSince = Date.now();
      card.querySelector('[data-role="state"]').textContent = res.ok ? 'ONLINE' : `HTTP ${res.status}`;
      card.querySelector('[data-role="rtt"]').textContent = `${rtt}ms`;
      card.querySelector('[data-role="info"]').textContent = info;
      return res.ok;
    } catch (err) {
      const rtt = Math.round(performance.now() - t0);
      card.querySelector('[data-role="state"]').textContent = 'OFFLINE';
      card.querySelector('[data-role="rtt"]').textContent = err?.name === 'AbortError' ? 'TIMEOUT' : `${rtt}ms`;
      card.querySelector('[data-role="info"]').textContent = 'Bridge endpoint unreachable';
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  async function syncAll() {
    bridgeStateEl.textContent = 'SYNCING';
    const wCard = document.querySelector('[data-kind="widget"]');
    const bCard = document.querySelector('[data-kind="bridge"]');
    const [wOk, bOk] = await Promise.all([
      wCard ? fetchWidget(wCard) : Promise.resolve(false),
      bCard ? fetchBridge(bCard) : Promise.resolve(false),
    ]);
    bridgeStateEl.textContent = wOk || bOk ? 'LIVE' : 'OFFLINE';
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
    await wait(300);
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
      await wait(110);
      el.classList.add('constructed');
      const b = el.getBoundingClientRect();
      moveCursor(Math.min(window.innerWidth - 40, b.left + 40), Math.min(window.innerHeight - 40, b.top + 16), el.dataset.build);
    }
    await wait(240);
    cursorEl.style.opacity = '0';
    syncAll();
  }

  welcomeBtn.addEventListener('click', enter);
  replayBtn.addEventListener('click', runBuild);
  syncBtn.addEventListener('click', syncAll);
  copyIdBtn.addEventListener('click', () => copy(GUILD_ID));
  document.querySelectorAll('[data-copy]').forEach(b => b.addEventListener('click', () => copy(b.dataset.copy)));

  setInterval(() => {
    siteUptimeEl.textContent = fmtDuration(Date.now() - pageLoadedAt);
    const upEl = document.querySelector('[data-kind="bridge"] [data-role="up"]');
    if (upEl) upEl.textContent = bridgeOnlineSince ? fmtDuration(Date.now() - bridgeOnlineSince) : '00d 00h 00m 00s';
  }, 1000);

  setInterval(syncAll, 30000);
  runBuild();
})();