(() => {
  const API = '/api/telemetry', ICON = './favicon.png', t0 = Date.now();
  let botStart = null, token = 0;

  addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('dragstart', e => e.preventDefault());
  addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (e.key === 'F12' || (e.ctrlKey && e.shiftKey && ['i','j','c','k'].includes(k)) || ((e.ctrlKey || e.metaKey) && ['u','s'].includes(k))) e.preventDefault();
  });

  const $ = id => document.getElementById(id);
  const cur = $('cur'), curTag = $('curTag'), wire = $('wire'), goBtn = $('goBtn'), scan = $('scan'), toastEl = $('toast');
  const parts = [...document.querySelectorAll('.build')];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const dur = ms => {
    const s = Math.max(0, Math.floor(ms / 1000)), p = n => String(n).padStart(2, '0');
    return `${p(Math.floor(s/86400))}d ${p(Math.floor((s%86400)/3600))}h ${p(Math.floor((s%3600)/60))}m ${p(s%60)}s`;
  };
  const when = ts => ts ? new Date(ts).toLocaleString([], { month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' }) : 'recently';

  function toast(m) {
    toastEl.textContent = m;
    toastEl.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toastEl.classList.remove('show'), 1300);
  }

  function move(x, y, tag) {
    curTag.textContent = tag;
    cur.style.opacity = '1';
    cur.style.transform = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0)`;
  }

  async function tap(x, y, tag, pause = 380) {
    move(x, y, tag);
    await wait(pause);
    cur.classList.add('snap');
    await wait(120);
    cur.classList.remove('snap');
  }

  async function traceRect(r, tag, stepMs) {
    const pts = [[r.left, r.top], [r.right, r.top], [r.right, r.bottom], [r.left, r.bottom]];
    for (const [x, y] of pts) {
      move(x, y, tag);
      await wait(stepMs);
    }
  }

  async function buildAll(id, ms = 10000) {
    const step = Math.max(180, Math.floor(ms / Math.max(1, parts.length)));
    for (const el of parts) {
      if (id !== token) return;
      const r = el.getBoundingClientRect();
      await traceRect(r, el.dataset.t || 'build', Math.max(45, Math.floor(step / 5)));
      if (id !== token) return;
      el.classList.add('done');
    }
    if (id === token) { await wait(160); cur.style.opacity = '0'; }
  }

  function renderGiveaways(gw) {
    const active = Array.isArray(gw?.active) ? gw.active : [];
    const recent = Array.isArray(gw?.recent) ? gw.recent : [];
    const all = [...active.map(x => ({ ...x, live: true })), ...recent.map(x => ({ ...x, live: false }))];
    $('stGw').textContent = String(gw?.activeCount ?? active.length);
    $('gwLbl').textContent = `${all.length} shown`;
    $('gwList').innerHTML = all.length ? all.map(g => `
      <div class="row">
        <div class="txt"><strong>${esc(g.prize || 'Giveaway')}</strong><small>${Number(g.winners || 1)} winner(s) • ends ${esc(g.endsAt ? when(g.endsAt) : 'active')}</small></div>
        <span class="tag${g.live ? ' live' : ''}">${g.live ? 'LIVE' : 'ENDED'}</span>
      </div>`).join('') : '<div class="empty">No giveaways right now.</div>';
  }

  function renderMembers(d) {
    const rec = Array.isArray(d?.guild?.recentMembers) ? d.guild.recentMembers : [];
    const vc = Array.isArray(d?.guild?.vcMembers) ? d.guild.vcMembers : [];
    $('memLbl').textContent = `${rec.length} shown`;
    $('memList').innerHTML = rec.length ? rec.map(m => {
      const v = vc.find(x => x.id === m.id);
      const tag = v ? `VC${v.muted ? ' / MUTE' : ' / UNMUTE'}${v.deafened ? ' / DEAF' : ''}` : esc(m.status || 'member');
      return `
        <div class="row">
          <div class="left">
            <img class="ava" src="${esc(m.avatar || ICON)}" alt="" onerror="this.src='${ICON}'" />
            <div class="txt"><strong>${esc(m.username || 'Member')}</strong><small>joined ${esc(when(m.joinedAt))}</small></div>
          </div>
          <span class="tag">${tag}</span>
        </div>`;
    }).join('') : '<div class="empty">Waiting for member data...</div>';
  }

  async function sync() {
    $('state').textContent = 'SYNCING';
    let d = null;
    try {
      const r = await fetch(API, { cache: 'no-store' });
      const j = await r.json().catch(() => null);
      if (r.ok && j && j.ok !== false && !j.offline) d = j;
    } catch {}

    const g = d?.guild;
    if (g?.icon) $('gIcon').src = g.icon;
    if (g?.name) { $('gName').textContent = g.name; $('gTitle').textContent = g.name; }
    if (typeof d?.uptimeSec === 'number') botStart = Date.now() - d.uptimeSec * 1000;

    const mem = g?.memberCount ?? d?.members ?? '—';
    const vc = g?.voiceCount ?? 0;
    const mute = g?.muted ?? 0;
    const deaf = g?.deafened ?? 0;
    const unmute = Math.max(0, vc - mute);
    const msg = d?.messages ?? g?.messageCount ?? d?.totalMessages ?? '—';
    const boost = g?.boosts ?? '—';

    $('stMem').textContent = String(mem);
    $('stVc').textContent = String(vc);
    $('stMute').textContent = String(mute);
    $('stUnmute').textContent = String(unmute);
    $('stDeaf').textContent = String(deaf);
    $('stMsg').textContent = String(msg);
    $('stBoost').textContent = String(boost);

    if (d) {
      $('dot').classList.remove('off');
      $('state').textContent = d.online === false ? 'IDLE' : 'LIVE';
      $('metaLine').textContent = `${d.botUsername ? `${d.botUsername} • ` : ''}Updated ${new Date().toLocaleTimeString()}`;
      $('gSub').textContent = `${mem} members • ${vc} voice • ${mute} mute • ${unmute} unmute • ${deaf} deaf • ${msg} msgs`;
      $('footNote').textContent = 'Live telemetry connected';
    } else {
      $('dot').classList.add('off');
      $('state').textContent = 'OFFLINE';
      $('metaLine').textContent = 'Waiting for upstream telemetry';
      $('gSub').textContent = 'Live telemetry will appear as soon as the bot responds.';
      $('footNote').textContent = 'Waiting for telemetry connection';
    }

    renderGiveaways(d?.giveaways);
    renderMembers(d);
  }

  async function intro() {
    const id = ++token;
    document.body.classList.remove('entered');
    goBtn.disabled = true;
    goBtn.classList.remove('ready');
    parts.forEach(e => e.classList.remove('done'));
    const r = wire.getBoundingClientRect();
    await tap(r.left, r.top, 'tl', 420);
    await tap(r.right, r.top, 'tr', 420);
    await tap(r.right, r.bottom, 'br', 420);
    await tap(r.left, r.bottom, 'bl', 420);
    if (id !== token) return;
    goBtn.classList.add('ready');
    move(r.left + r.width / 2, r.top + r.height / 2, 'building');
    scan.classList.remove('on'); void scan.offsetWidth; scan.classList.add('on');
    await wait(1100);
    if (id !== token) return;
    goBtn.disabled = false;
    move(r.left + r.width / 2, r.top + r.height / 2, 'enter');
    await wait(250);
    if (id === token) cur.style.opacity = '0';
  }

  goBtn.addEventListener('click', async () => {
    if (goBtn.disabled) return;
    const id = ++token;
    document.body.classList.add('entered');
    sync();
    await buildAll(id, 10000);
  });

  replayBtn.addEventListener('click', async () => {
    const id = ++token;
    parts.forEach(e => e.classList.remove('done'));
    toast('Building site (~10s)');
    await buildAll(id, 10000);
  });

  syncBtn.addEventListener('click', () => { sync(); toast('Syncing live stats'); });

  setInterval(() => {
    $('sUp').textContent = `SITE ${dur(Date.now() - t0)}`;
    $('bUp').textContent = `BOT ${botStart ? dur(Date.now() - botStart) : '00d 00h 00m 00s'}`;
  }, 1000);

  setInterval(sync, 20000);
  intro();
})();