// Kumokonekta sa backend sa PC mo. Gumagana sa http://localhost:3000 at sa GitHub Pages link mo.
// Kapag walang backend, demo lang ang site at may babala sa taas.
(async () => {
  const notice = el('div', 'Hinahanap ang server sa PC mo… Kung may popup ang browser, pindutin ang Allow.', 'card center');
  notice.setAttribute('role', 'status');
  notice.style.margin = '12px';
  document.body.prepend(notice);

  // '' = galing sa backend mismo ang page; localhost = galing sa GitHub Pages
  let base = '';
  let info;
  for (const candidate of ['', 'http://localhost:3000']) {
    try {
      const data = await (await fetch(candidate + '/api/info')).json();
      if (data.real) { base = candidate; info = data; break; }
    } catch {}
  }
  if (!info) {
    notice.textContent = 'DEMO lang ito: walang totoong server, at hindi gagana sa Minecraft ang mga address dito. Para sa totoong server, paandarin ang start-windows.bat sa PC mo, tapos i-refresh ang page.';
    return;
  }
  notice.remove();

  const api = async (method, url, body) => {
    const res = await fetch(base + url, {
      method,
      headers: { 'x-zyrox': '1', 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'May problema sa backend.');
    return data;
  };

  const LABEL = { installing: 'Installing', starting: 'Starting', online: 'Online', stopping: 'Stopping', stopped: 'Stopped', error: 'Error' };
  const running = (x) => ['starting', 'online', 'stopping'].includes(x.real.status);
  const working = (x) => ['installing', 'stopping'].includes(x.real.status);
  const css = (x) => (x.real.status === 'online' ? 'Online' : ['installing', 'starting', 'stopping'].includes(x.real.status) ? 'Starting' : 'Stopped');
  const badge = (x) => el('span', LABEL[x.real.status], 'pill ' + css(x));
  const minutes = (x) => (x.real.startedAt ? Math.floor((Date.now() - x.real.startedAt) / 60000) : 0);
  const address = (x) => 'localhost:' + x.real.port;

  let seen = '';
  let view = null; // ang nakabukas na server dashboard

  async function refresh() {
    const list = await api('GET', '/api/servers');
    all[user] = list.map((r) => ({
      n: r.name, s: r.id, plan: r.plan, soft: r.software, v: r.version, d: r.desc,
      loc: 'This PC', on: r.status === 'online', real: r,
    }));
    const sig = JSON.stringify([list, all[user].map(minutes)]);
    const changed = sig !== seen;
    seen = sig;
    return changed;
  }

  // ---------- Listahan ng server ----------
  power = async (x) => {
    try { await api('POST', `/api/servers/${x.s}/${running(x) ? 'stop' : 'start'}`); }
    catch (e) { alert(e.message); }
    await refresh();
    draw();
  };

  function powerButton(x) {
    const text = working(x) ? LABEL[x.real.status] + '…' : running(x) ? 'Stop server' : 'Start server';
    const b = btn(text, () => power(x), 'main', running(x) ? 'stop' : 'play');
    b.disabled = working(x);
    return b;
  }

  list = (S) => {
    const L = $('pmine');
    L.textContent = '';
    L.append(box('srv top',
      box('', el('h2', 'Your servers'), el('small', 'Tumatakbo sa computer na ito')),
      btn('+ Create server', () => (location.hash = 'new'), 'main')));
    if (!S.length) L.append(el('p', 'You have no servers yet.', 'mute'));
    S.forEach((x, i) => {
      const quick = btn('', () => power(x), '', running(x) ? 'stop' : 'play');
      quick.disabled = working(x);
      quick.setAttribute('aria-label', running(x) ? 'Stop' : 'Start');
      L.append(box('card srv row-s ' + css(x), ic('srv'),
        box('', el('b', x.n), el('small', ` ${PL[x.plan][0]} · ${x.soft} ${x.v}`), el('div', address(x), 'mute')),
        badge(x), quick,
        btn('Open', () => { tab = 'dash'; location.hash = 'srv-' + i; }, 'main')));
    });
  };

  // ---------- Dashboard ng isang server ----------
  function copyCard(label, value) {
    const b = btn('Copy', () => navigator.clipboard.writeText(value).then(
      () => (b.textContent = 'Copied!'), () => (b.textContent = 'Select and copy')));
    return box('card', el('small', label), el('h3', value), b);
  }

  function overview(main) {
    const top = box('');
    let armed = false;
    let current;
    const del = btn('Delete server', async () => {
      if (!armed) { armed = true; del.textContent = 'Sigurado ka? Mabubura ang world. Click ulit'; return; }
      try {
        await api('DELETE', '/api/servers/' + current.s);
        await refresh();
        location.hash = 'servers';
      } catch (e) { alert(e.message); }
    });
    main.append(top, del);
    return (x) => {
      current = x;
      const r = x.real;
      const hint = r.error || {
        installing: 'Dina-download ang server. Sandali lang.',
        starting: 'Gumagawa ng world. Tingnan ang Console para sa progress.',
        online: 'Puwede nang sumali. Gamitin ang address sa ibaba.',
        stopping: 'Sine-save ang world.',
        stopped: 'Press Start to wake the server.',
      }[r.status];
      const stats = box('stats');
      [['db', 'RAM', r.ramGB + ' GB', 'maximum'],
        ['users', 'Players', String(r.players.length), r.players.join(', ') || 'walang online'],
        ['clock', 'Uptime', r.startedAt ? minutes(x) + ' min' : 'Offline', LABEL[r.status]],
        ['srv', 'Port', String(r.port), 'TCP'],
      ].forEach(([i, n, v, sub]) => stats.append(box('card', ic(i), el('small', ' ' + n), el('h2', v), el('small', sub))));
      const addresses = box('stats', copyCard('Sa computer na ito', address(x)));
      info.lan.slice(0, 2).forEach((ip) => addresses.append(copyCard('Sa kaparehong Wi-Fi', `${ip}:${r.port}`)));
      top.textContent = '';
      top.append(
        box('card srv hero ' + css(x), box('', el('h2', LABEL[r.status]), el('small', hint)), powerButton(x)),
        stats, addresses,
        box('card', el('small', 'Folder ng server (dito ilagay ang plugins o mods, tapos i-restart)'), el('h3', r.folder)));
    };
  }

  function consoleTab(main) {
    const out = box('card term');
    out.style.cssText = 'height:420px;overflow-y:auto;white-space:pre-wrap';
    const msg = el('p', '', 'mute');
    let current;
    let since = 0;
    let busy = false;
    const command = field('Command (hal. say hello, op PangalanMo)', 'Send', async (text) => {
      try {
        await api('POST', `/api/servers/${current.s}/command`, { command: text });
        command.querySelector('input').value = '';
        msg.textContent = '';
        view.poll();
      } catch (e) { msg.textContent = e.message; }
    });
    main.append(out, command, msg);
    const poll = async () => {
      if (busy) return;
      busy = true;
      try {
        const lines = await api('GET', `/api/servers/${current.s}/console?since=${since}`);
        const atBottom = out.scrollHeight - out.scrollTop - out.clientHeight < 40;
        lines.forEach((l) => { out.append(el('div', l.text)); since = l.n; });
        while (out.childElementCount > 500) out.firstChild.remove();
        if (lines.length && atBottom) out.scrollTop = out.scrollHeight;
      } finally { busy = false; }
    };
    return [(x) => (current = x), poll];
  }

  function propertiesTab(main, x) {
    const text = el('textarea', '');
    text.rows = 20;
    text.setAttribute('aria-label', 'server.properties');
    const msg = el('p', '', 'mute');
    const save = btn('Save', async () => {
      try {
        await api('PUT', `/api/servers/${x.s}/properties`, { text: text.value });
        msg.textContent = 'Na-save. I-restart ang server para gumana.';
      } catch (e) { msg.textContent = e.message; }
    }, 'main full');
    save.disabled = true;
    main.append(box('card', el('h3', 'server.properties'), text, save, msg));
    api('GET', `/api/servers/${x.s}/properties`).then(
      (data) => { text.value = data.text; save.disabled = false; },
      (e) => (msg.textContent = e.message));
  }

  dash = (x) => {
    const D = $('pdash');
    D.textContent = '';
    if (!['dash', 'con', 'file'].includes(tab)) tab = 'dash';
    const side = box('side card');
    const main = box('main-d');
    const head = box('');
    side.style.flexWrap = 'wrap'; // para kita lahat ng menu sa phone
    side.append(box('srv', ic('srv'), box('', el('b', x.n), el('div', `${x.soft} ${x.v}`, 'mute'))), head);
    [['dash', 'Dashboard', 'dash'], ['con', 'Console', 'con'], ['file', 'server.properties', 'file']].forEach(([k, n, i]) =>
      side.append(btn(n, () => { tab = k; draw(); }, 'nav' + (tab === k ? ' sel' : ''), i)));
    D.append(box('dash', side, main));

    let show = () => {};
    let poll = null;
    if (tab === 'dash') show = overview(main);
    else if (tab === 'con') [show, poll] = consoleTab(main);
    else propertiesTab(main, x);

    view = {
      id: x.s,
      poll,
      update(next) {
        head.textContent = '';
        head.append(badge(next), ' ', powerButton(next));
        show(next);
      },
    };
    view.update(x);
    poll?.();
  };

  // ---------- Create form ----------
  const form = $('create');
  const aside = form.querySelector('aside');

  // Tago ang location at subdomain: ang computer mo ang server
  [$('loc'), $('loc').previousElementSibling].forEach((e) => (e.hidden = true));
  for (let e = $('s').closest('.dom').previousElementSibling; e && e !== $('soft').previousElementSibling; e = e.nextElementSibling) e.hidden = true;
  $('s').disabled = true;
  [...form.querySelectorAll('.num')].filter((n) => !n.parentElement.hidden).forEach((n, i) => (n.textContent = i + 1));
  $('ip').hidden = true;

  [...$('soft').children].forEach((b) => { if (!info.software.includes(b.firstChild.textContent)) b.remove(); });
  if (info.versions.length) {
    $('v').textContent = '';
    ['Latest', ...info.versions].forEach((v) => $('v').append(el('option', v)));
  }

  aside.children[1].hidden = true; // extras: wala pa
  const eula = el('input', '');
  eula.type = 'checkbox';
  eula.required = true;
  eula.id = 'eula';
  const link = el('a', 'Minecraft EULA');
  link.href = 'https://aka.ms/MinecraftEULA';
  link.target = '_blank';
  link.rel = 'noopener';
  link.style.textDecoration = 'underline';
  const agree = el('label', '');
  agree.append(eula, ' Sumasang-ayon ako sa ', link);
  aside.children[2].querySelector('label').replaceWith(agree);
  aside.children[3].innerHTML = '<h3>Kasama</h3>Auto-start<br>Live console<br>server.properties editor<br>Sariling folder para sa plugins at mods';

  form.onsubmit = async (event) => {
    event.preventDefault();
    const button = form.querySelector('button.main');
    button.disabled = true;
    $('msg').textContent = 'Ginagawa ang server…';
    try {
      const made = await api('POST', '/api/servers', {
        name: $('n').value, software: pick.soft, version: $('v').value, desc: $('d').value, plan, eula: eula.checked,
      });
      await refresh();
      form.reset();
      $('msg').textContent = '';
      $('nc').textContent = '0/50';
      $('dc').textContent = '0/200';
      tab = 'dash';
      location.hash = 'srv-' + all[user].findIndex((s) => s.s === made.id);
    } catch (e) {
      $('msg').textContent = e.message;
    } finally {
      button.disabled = false;
    }
  };

  // ---------- Iba pang pagbabago sa local mode ----------
  pay = () => true; // demo ang wallet, kaya walang bayad sa local mode
  const oldPlans = plans;
  plans = () => {
    oldPlans();
    $('pplans').querySelector('p.mute').textContent = `Local mode: walang bayad. RAM at max players lang ang nagbabago (hanggang ${info.maxRamGB} GB sa PC na ito).`;
  };
  const oldCard = pcard;
  pcard = () => {
    oldCard();
    $('pcard').append(el('p', `Sa local mode, RAM at max players lang ang sinusunod. Limit ng PC: ${info.maxRamGB} GB.`, 'mute'));
  };
  document.querySelector('a[href="#wallet"]').hidden = true;
  $('out').hidden = true;
  document.querySelector('main > p.mute').textContent = 'Local mode: tumatakbo ang mga server sa computer na ito. Not affiliated with Mojang or Microsoft.';

  // Walang login sa local mode dahil computer mo lang ang nakaka-access
  user = 'local';
  await refresh();
  enter('local');
  $('who').textContent = 'local mode';

  let ticking = false;
  setInterval(async () => {
    if (ticking) return;
    ticking = true;
    try {
      const changed = await refresh();
      const current = view && !$('pdash').hidden && all[user].find((x) => x.s === view.id);
      if (current) {
        if (changed) view.update(current);
        await view.poll?.();
      } else if (changed && !$('pmine').hidden) {
        list(all[user]);
      }
      $('who').textContent = 'local mode';
    } catch {
      $('who').textContent = 'hindi maabot ang backend';
    } finally {
      ticking = false;
    }
  }, 1500);
})();
