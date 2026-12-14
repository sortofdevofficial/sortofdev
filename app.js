(() => {
  const TELEMETRY_URL = '/api/telemetry';
  const FALLBACK_AVATAR = './favicon.png';
  const pageLoadedAt = Date.now();
  let bridgeOnlineSince = null;

  document.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('dragstart', e => e.preventDefault());
  document.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (
      e.key === 'F12' ||
      (e.ctrlKey && e.shiftKey && ['i', 'j', 'c', 'k'].includes(k)) ||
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
  const syncBtn = document.getElementById('syncBtn');
  const replayBtn = document.getElementById('replayBtn');
  const inviteLink = document.getElementById('inviteLink');
  const guildTitleEl = document.getElementById('guildTitle');
  const guildSubtitleEl = document.getElementById('guildSubtitle');
  const widgetGuildIcon = document.getElementById('widgetGuildIcon');
  const widgetGuildName = document.getElementById('widgetGuildName');
  const widgetMetaLine = document.getElementById('widgetMetaLine');
  const statMembers = document.getElementById('statMembers');
  const statVoice = document.getElementById('statVoice');
  const statMuteDeaf = document.getElementById('statMuteDeaf');
  const statGiveaways = document.getElementById('statGiveaways');
  const statBoosts = document.getElementById('statBoosts');
  const gwCountLabel = document.getElementById('gwCountLabel');
  const giveawaysList = document.getElementById('giveawaysList');
  const memberCountLabel = document.getElementById('memberCountLabel');
  const membersList = document.getElementById('membersList');
  const toastEl = document.getElementById('toast');
  const siteUptimeEl = document.getElementById('siteUptime');
  const botUptimeEl = document.getElementById('botUptime');
  const bridgeStateEl = document.getElementById('bridgeState');
  const dockStatusText = document.getElementById('dockStatusText');

  const buildParts = [...document.querySelectorAll('.build-part')];
  let buildToken = 0;

  const wait = ms => new Promise(r => setTimeout(r, ms));
  const fmtDuration = ms => {
    const s = Math.max(0, Math.floor(ms / 1000));
    const p = n => String(n).padStart(2, '0');
    return `${p(Math.floor(s / 86400))}d ${p(Math.floor((s % 86400) / 3600))}h ${p(Math.floor((s % 3600) / 60))}m ${p(s % 60)}s`;
  };
  const fmtJoined = ts => {
    if (!ts) return 'joined recently';
    const d = new Date(ts);
    return `joined ${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toastEl.classList.remove('show'), 1200);
  }

  function sparks(x, y, n = 7) {
    for (let i = 0; i < n; i++) {
      const sp = document.createElement('span');
      sp.className = 'spark';
      const a = (Math.PI * 2 * i) / n;
      const d = 16 + Math.random() * 24;
      sp.style.left = `${x}px`;
      sp.style.top = `${y}px`;
      sp.style.setProperty('--dx', `${Math.cos(a) * d}px`);
      sp.style.setProperty('--dy', `${Math.sin(a) * d}px`);
      document.body.appendChild(sp);
      setTimeout(() => sp.remove(), 280);
    }
  }

  function moveCursor(x, y, tag = 'sortofdev') {
    cursorTag.textContent = tag;
    cursorEl.style.opacity = '1';
    cursorEl.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
  }

  async function tapCursor(x, y, tag) {
    moveCursor(x, y, tag);
    await wait(45);
    cursorEl.classList.add('snapping');
    sparks(x, y, 5);
    await wait(35);
    cursorEl.classList.remove('snapping');
  }

  async function buildWholeSite(token) {
    for (const el of buildParts) {
      if (token !== buildToken) return;
      const b = el.getBoundingClientRect();
      const tx = Math.min(window.innerWidth - 52, Math.max(24, b.left + Math.min(140, b.width * 0.25)));
      const ty = Math.min(window.innerHeight - 48, Math.max(24, b.top + 14));
      moveCursor(tx, ty, el.dataset.build || 'build');
      el.classList.add('constructed');
      await wait(42);
    }
    if (token === buildToken) {
      await wait(80);
      cursorEl.style.opacity = '0';
    }
  }

  function renderGiveaways(gw) {
    const active = Array.isArray(gw?.active) ? gw.active : [];
    const count = typeof gw?.activeCount === 'number' ? gw.activeCount : active.length;
    statGiveaways.textContent = String(count);
    gwCountLabel.textContent = `${count} active`;

    if (!active.length) {
      giveawaysList.innerHTML = '<div class="empty-note">No active giveaways right now.</div>';
      return;
    }

    giveawaysList.innerHTML = active.map(g => {
      const endsText = g.endsAt
        ? `ends ${new Date(g.endsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
        : 'active';
      return `
        <div class="list-row">
          <div class="member-meta">
            <span class="member-name">${esc(g.prize)}</span>
            <span class="member-sub">${esc(endsText)} • ${Number(g.winners || 1)} winner(s)</span>
          </div>
          <span class="pill-tag">LIVE</span>
        </div>`;
    }).join('');
  }

  function renderMembers(bridgeData) {
    const recentMembers = Array.isArray(bridgeData?.guild?.recentMembers) ? bridgeData.guild.recentMembers : [];
    const vcMembers = Array.isArray(bridgeData?.guild?.vcMembers) ? bridgeData.guild.vcMembers : [];

    const rows = recentMembers.map(m => {
      const vc = vcMembers.find(v => v.id === m.id);
      const tag = vc
        ? `VC${vc.muted ? ' • MUTE' : ''}${vc.deafened ? ' • DEAF' : ''}`
        : esc(m.status || 'member');
      return {
        name: m.username || 'Member',
        avatar: m.avatar || FALLBACK_AVATAR,
        sub: fmtJoined(m.joinedAt),
        tag,
      };
    });

    memberCountLabel.textContent = `${rows.length} shown`;
    if (!rows.length) {
      membersList.innerHTML = '<div class="empty-note">No member entries available right now.</div>';
      return;
    }

    membersList.innerHTML = rows.map(r => `
      <div class="list-row">
        <div class="user-left">
          <img class="member-ava" src="${esc(r.avatar)}" alt="${esc(r.name)}" onerror="this.src='${FALLBACK_AVATAR}'" />
          <div class="member-meta">
            <span class="member-name">${esc(r.name)}</span>
            <span class="member-sub">${esc(r.sub)}</span>
          </div>
        </div>
        <span class="pill-tag">${esc(r.tag)}</span>
      </div>`).join('');
  }

  async function fetchTelemetry() {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4500);
    try {
      const res = await fetch(TELEMETRY_URL, { cache: 'no-store', signal: ctrl.signal });
      if (!res.ok) return null;
      const j = await res.json().catch(() => null);
      if (!j?.ok) return null;
      if (typeof j.uptimeSec === 'number') bridgeOnlineSince = Date.now() - j.uptimeSec * 1000;
      return j;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async function syncAll() {
    bridgeStateEl.textContent = 'SYNCING';
    const data = await fetchTelemetry();
    const g = data?.guild;

    if (g?.icon) widgetGuildIcon.src = g.icon;
    if (g?.name) {
      widgetGuildName.textContent = g.name;
      guildTitleEl.textContent = g.name;
    }

    const membersVal = g?.memberCount ?? '—';
    const vcVal = g?.voiceCount ?? '—';
    const muteVal = g?.muted ?? 0;
    const deafVal = g?.deafened ?? 0;
    const boostsVal = g?.boosts ?? '—';
    const gwCount = data?.giveaways?.activeCount ?? 0;

    statMembers.textContent = String(membersVal);
    statVoice.textContent = String(vcVal);
    statMuteDeaf.textContent = `${muteVal} / ${deafVal}`;
    statBoosts.textContent = String(boostsVal);

    if (g?.inviteUrl) {
      inviteLink.href = g.inviteUrl;
      inviteLink.classList.remove('is-hidden');
    } else {
      inviteLink.classList.add('is-hidden');
    }

    if (data) {
      widgetMetaLine.textContent = `${data.botUsername ? `Bot: ${data.botUsername} • ` : ''}Updated ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
      guildSubtitleEl.textContent = `${membersVal} members • ${vcVal} in voice • ${gwCount} active giveaways`;
      bridgeStateEl.textContent = data.online === false ? 'BOT IDLE' : 'LIVE';
      dockStatusText.textContent = 'Connected to live bot telemetry';
    } else {
      widgetMetaLine.textContent = 'Telemetry currently offline';
      guildSubtitleEl.textContent = 'Waiting for live bot telemetry...';
      bridgeStateEl.textContent = 'OFFLINE';
      dockStatusText.textContent = 'Waiting for telemetry connection';
    }

    renderGiveaways(data?.giveaways);
    renderMembers(data);
  }

  async function runBuild() {
    const token = ++buildToken;
    document.body.classList.remove('entered');
    welcomeBtn.disabled = true;
    welcomeBtn.classList.remove('built', 'tapped');
    welcomeWire.classList.remove('active');
    buildParts.forEach(el => el.classList.remove('constructed'));

    const rect = welcomeWire.getBoundingClientRect();
    welcomeDim.textContent = `${Math.round(rect.width)}px × ${Math.round(rect.height)}px`;

    welcomeWire.classList.add('active');
    await tapCursor(rect.left, rect.top, 'tl');
    await tapCursor(rect.right, rect.top, 'tr');
    await tapCursor(rect.right, rect.bottom, 'br');
    await tapCursor(rect.left, rect.bottom, 'bl');
    if (token !== buildToken) return;

    welcomeBtn.classList.add('built');
    welcomeBtn.disabled = false;
    scanline.classList.remove('sweep');
    void scanline.offsetWidth;
    scanline.classList.add('sweep');
    moveCursor(rect.left + rect.width / 2, rect.top + rect.height / 2, 'Welcome');
    await wait(70);
    if (token !== buildToken) return;
    cursorEl.style.opacity = '0';
  }

  async function enter() {
    if (welcomeBtn.disabled) return;
    const token = ++buildToken;
    welcomeBtn.classList.add('tapped');
    const r = welcomeBtn.getBoundingClientRect();
    sparks(r.left + r.width / 2, r.top + r.height / 2, 8);
    await wait(45);
    document.body.classList.add('entered');
    syncAll();
    await buildWholeSite(token);
  }

  welcomeBtn.addEventListener('click', enter);
  replayBtn.addEventListener('click', async () => {
    const token = ++buildToken;
    buildParts.forEach(el => el.classList.remove('constructed'));
    toast('Building site');
    await buildWholeSite(token);
  });
  syncBtn.addEventListener('click', () => {
    syncAll();
    toast('Refreshing live data');
  });

  setInterval(() => {
    siteUptimeEl.textContent = fmtDuration(Date.now() - pageLoadedAt);
    botUptimeEl.textContent = `BOT ${bridgeOnlineSince ? fmtDuration(Date.now() - bridgeOnlineSince) : '00d 00h 00m 00s'}`;
  }, 1000);

  setInterval(syncAll, 20000);
  runBuild();
})();