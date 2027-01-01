// Kumokonekta sa backend sa PC mo. Gumagana sa http://localhost:3000 at sa GitHub Pages link mo.
// Kapag walang backend, demo lang ang site at may babala sa taas.
(async () => {
  const notice = el('div', 'Looking for the server on your PC… If the browser asks, click Allow.', 'card center');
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
    notice.textContent = 'DEMO only: there is no real server and these addresses will not work in Minecraft. Run start-windows.bat on your PC, then refresh.';
    return;
  }
  notice.remove();

  const api = async (method, url, body) => {
    const res = await fetch(base + url, {
      method,
      headers: { 'x-zyrox': '1', 'x-token': sessionStorage.zt || '', 'content-type': 'application/json' },
      body: body instanceof Blob ? body : body && JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Backend error.');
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
    if (!running(x)) return b;
    b.classList.add('danger');
    const again = btn('Restart', () => api('POST', `/api/servers/${x.s}/restart`).catch((e) => alert(e.message)), '', 'clock');
    again.disabled = x.real.status !== 'online';
    const both = el('span', '', 'acts');
    both.append(again, b);
    return both;
  }

  list = (S) => {
    const L = $('pmine');
    L.textContent = '';
    L.append(box('srv top',
      box('', el('h2', 'Your servers'), el('small', 'Running on this computer')),
      btn('+ Create server', () => (location.hash = 'new'), 'main')));
    if (!S.length) L.append(el('p', 'You have no servers yet.', 'mute'));
    S.forEach((x, i) => {
      const quick = btn('', () => power(x), '', running(x) ? 'stop' : 'play');
      quick.disabled = working(x);
      if (running(x)) quick.className = 'danger';
      quick.setAttribute('aria-label', running(x) ? 'Stop' : 'Start');
      const row = box('card srv row-s click ' + css(x), ic('srv'),
        box('', el('b', x.n), el('small', ` ${PL[x.plan][0]} · ${x.soft} ${x.v}`), el('div', address(x), 'mute')),
        badge(x), quick);
      const open = () => { tab = 'dash'; location.hash = 'srv-' + i; };
      row.tabIndex = 0;
      row.onclick = (e) => { if (!e.target.closest('button')) open(); };
      row.onkeydown = (e) => { if (e.key === 'Enter' && e.target === row) open(); };
      L.append(row);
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
      if (!armed) { armed = true; del.textContent = 'Are you sure? The world will be deleted. Click again'; return; }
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
        installing: 'Downloading the server. Please wait.',
        starting: 'Creating the world. Check the Console for progress.',
        online: 'Ready to join. Use an address below.',
        stopping: 'Saving the world.',
        stopped: 'Press Start to wake the server.',
      }[r.status];
      const stats = box('stats');
      [['db', 'RAM', r.ramGB + ' GB', 'maximum'],
        ['users', 'Players', String(r.players.length), r.players.join(', ') || 'nobody online'],
        ['clock', 'Uptime', r.startedAt ? minutes(x) + ' min' : 'Offline', LABEL[r.status]],
        ['srv', 'Port', String(r.port), 'TCP'],
      ].forEach(([i, n, v, sub]) => stats.append(box('card', ic(i), el('small', ' ' + n), el('h2', v), el('small', sub))));
      const addresses = box('stats', copyCard('On this computer', address(x)));
      info.lan.slice(0, 2).forEach((ip) => addresses.append(copyCard('On the same Wi-Fi', `${ip}:${r.port}`)));
      top.textContent = '';
      top.append(
        box('card srv hero ' + css(x), box('', el('h2', LABEL[r.status]), el('small', hint)), powerButton(x)),
        stats, addresses,
        box('card', el('small', 'Server folder'), el('h3', r.folder)));
    };
  }

  function consoleTab(main) {
    const out = box('card term');
    out.style.cssText = 'height:420px;overflow-y:auto;white-space:pre-wrap';
    const msg = el('p', '', 'mute');
    let current;
    let since = 0;
    let busy = false;
    const command = field('Command (e.g. say hello, op YourName)', 'Send', async (text) => {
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
        msg.textContent = 'Saved. Restart the server to apply.';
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
    if (!['dash', 'ppl', 'con', 'file', 'files', 'plugins', 'data', 'res'].includes(tab)) tab = 'dash';
    const side = box('side card');
    const main = box('main-d');
    const head = box('');
    side.style.flexWrap = 'wrap'; // para kita lahat ng menu sa phone
    side.append(box('srv', ic('srv'), box('', el('b', x.n), el('div', `${x.soft} ${x.v}`, 'mute'))), head);
    [['dash', 'Dashboard', 'dash'], ['ppl', 'Players', 'users'], ['con', 'Console', 'con'], ['file', 'server.properties', 'gear'], ['files', 'File manager', 'file'], ['plugins', 'Plugins', 'plug'], ['data', 'Datapacks', 'data'], ['res', 'Resource packs', 'res']].forEach(([k, n, i]) =>
      side.append(btn(n, () => { tab = k; draw(); }, 'nav' + (tab === k ? ' sel' : ''), i)));
    D.append(box('dash', side, main));

    let show = () => {};
    let poll = null;
    if (tab === 'dash') show = overview(main);
    else if (tab === 'ppl') show = (next) => {
      const { seen: all, players } = next.real;
      const names = [...new Set([...players, ...Object.keys(all)])];
      main.textContent = '';
      main.append(el('h3', `Players: ${players.length} online`));
      if (!names.length) main.append(el('p', 'Nobody has joined yet. Usernames will appear here.', 'mute'));
      names.forEach((n) => {
        const on = players.includes(n);
        main.append(box('card srv row-s ' + (on ? 'Online' : ''), ic('users'),
          box('', el('b', n), el('div', all[n] ? `${on ? 'Joined' : 'Last seen'}: ${new Date(all[n]).toLocaleString()}` : '', 'mute')),
          el('span', on ? 'Online' : 'Offline', 'pill ' + (on ? 'Online' : ''))));
      });
    };
    else if (tab === 'con') [show, poll] = consoleTab(main);
    else if (tab === 'file') propertiesTab(main, x);
    else panel(tab, main, x, api);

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
  agree.append(eula, ' I agree to the ', link);
  aside.children[2].querySelector('label').replaceWith(agree);
  aside.children[3].innerHTML = '<h3>Kasama</h3>Auto-start<br>Live console<br>server.properties editor<br>File manager and plugin installer';

  form.onsubmit = async (event) => {
    event.preventDefault();
    const button = form.querySelector('button.main');
    button.disabled = true;
    $('msg').textContent = 'Creating the server…';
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
    $('pplans').querySelector('p.mute').textContent = `Local mode: free. Plans only change RAM and max players (up to ${info.maxRamGB} GB on this PC).`;
  };
  const oldCard = pcard;
  pcard = () => {
    oldCard();
    $('pcard').append(el('p', `In local mode, plans only change RAM and max players. PC limit: ${info.maxRamGB} GB.`, 'mute'));
  };
  document.querySelector('a[href="#wallet"]').hidden = true;
  $('out').onclick = () => { delete sessionStorage.zt; location.reload(); };
  document.querySelector('main > p.mute').textContent = 'Local mode: servers run on this computer. Not affiliated with Mojang or Microsoft.';

  const card = $('login').querySelector('.card');
  const name = el('input', ''), pass = el('input', ''), err = el('p', '', 'mute');
  name.placeholder = 'Username';
  pass.placeholder = 'Password';
  pass.type = 'password';
  const go = (mode) => async () => {
    try {
      sessionStorage.zt = (await api('POST', '/api/' + mode, { name: name.value, password: pass.value })).token;
      await start();
    } catch (e) { err.textContent = e.message; }
  };
  card.replaceChildren(el('h2', 'ZYROX HOST'), name, pass, btn('Log in', go('login'), 'main full'), btn('Sign up', go('signup'), 'full'), err);

  const panel = el('dialog', '', 'card');
  document.body.append(panel);
  async function admin(pickName, body) {
    const users = await api(body ? 'POST' : 'GET', '/api/admin', body);
    const u = users.find((x) => x.name === pickName);
    panel.replaceChildren(btn(u ? 'Back' : 'Close', () => (u ? admin() : panel.close())), el('h2', u ? u.name : 'Admin panel'));
    if (!u) users.forEach((x) => panel.append(btn(`${x.name} · ${x.online ? 'Online' : 'Offline'} · ${x.servers.length} server · ₱${x.wallet}`, () => admin(x.name), 'full', 'users')));
    else panel.append(el('p', `${u.online ? 'Online' : 'Offline'} · Wallet: ₱${u.wallet}`),
      btn('Add ₱100 to wallet', () => admin(u.name, { name: u.name }), 'main', 'wallet'),
      ...u.servers.map((s) => el('p', `${s.name}: ${LABEL[s.status]}, ${s.players.length} player`)));
    if (!panel.open) panel.showModal();
  }

  async function start() {
    const me = await api('GET', '/api/me');
    user = me.name;
    await refresh();
    enter(me.name);
    if (me.admin) $('out').before(btn('Admin', () => admin(), '', 'gear'));
  }
  if (sessionStorage.zt) await start().catch(() => delete sessionStorage.zt);

  let ticking = false;
  setInterval(async () => {
    if (ticking || !user || !sessionStorage.zt) return;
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
      $('who').textContent = user;
    } catch {
      $('who').textContent = 'cannot reach the backend';
    } finally {
      ticking = false;
    }
  }, 1500);
})();
