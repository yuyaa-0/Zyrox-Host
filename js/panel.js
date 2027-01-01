// File manager at installers
async function panel(kind, main, x, api) {
  const msg = el('p', '', 'mute');
  const run = async (fn) => {
    msg.textContent = 'Working…';
    try { await fn(); msg.textContent = msg.textContent === 'Working…' ? '' : msg.textContent; }
    catch (e) { msg.textContent = e.message; }
  };
  const area = box('');
  const base = `/api/servers/${x.s}`;
  if (kind === 'files') {
    let dir = '';
    const url = (p) => `${base}/files?path=${encodeURIComponent(p)}`;
    const at = (n) => (dir ? dir + '/' + n : n);
    const open = () => run(async () => {
      const { list } = await api('GET', url(dir));
      area.replaceChildren(el('p', '/' + dir, 'mute'));
      if (dir) area.append(btn('Back', () => { dir = dir.split('/').slice(0, -1).join('/'); open(); }));
      list.forEach((f) => {
        let sure = false;
        const del = btn('Delete', () => {
          if (!sure) { sure = true; del.textContent = 'Click again'; return; }
          run(async () => { await api('DELETE', url(at(f.name))); await open(); });
        }, 'danger');
        const name = btn(f.name, () => (f.dir ? ((dir = at(f.name)), open()) : edit(at(f.name))), 'fname', f.dir ? 'file' : 'con');
        area.append(box('card frow', name, del));
      });
    });
    const edit = (p) => run(async () => {
      const text = el('textarea', '');
      text.rows = 20;
      text.value = (await api('GET', url(p))).text;
      area.replaceChildren(el('h3', p), text,
        btn('Save', () => run(async () => { await api('PUT', url(p), new Blob([text.value])); msg.textContent = 'Saved. Restart the server.'; }), 'main'),
        btn('Back', open));
    });
    const up = el('input', '');
    up.type = 'file';
    up.multiple = true;
    up.setAttribute('aria-label', 'Upload files');
    up.onchange = () => run(async () => {
      for (const f of up.files) await api('PUT', url(at(f.name)), f);
      up.value = '';
      await open();
    });
    const folder = el('input', '');
    folder.placeholder = 'New folder name';
    main.append(el('h2', 'File manager'), up, folder, btn('Create folder', () => run(async () => { await api('POST', url(at(folder.value))); await open(); })), msg, area);
    return open();
  }
  const title = { plugins: 'Plugin installer', data: 'Datapacks', res: 'Resource packs' }[kind];
  const facet = { plugins: x.soft === 'Fabric' ? ['categories:fabric'] : ['categories:paper', 'categories:spigot', 'categories:bukkit'], data: ['categories:datapack'], res: ['project_type:resourcepack'] }[kind];
  const search = el('input', '');
  search.placeholder = 'Search Modrinth…';
  area.className = 'grid';
  const find = () => run(async () => {
    const q = new URLSearchParams({ query: search.value, limit: 24, index: 'downloads', facets: JSON.stringify([facet, ['versions:' + x.v]]) });
    const r = await fetch('https://api.modrinth.com/v2/search?' + q);
    if (!r.ok) throw new Error('Modrinth search failed.');
    const { hits } = await r.json();
    area.replaceChildren(...hits.map((h) => {
      const img = el('img', '');
      img.src = h.icon_url || '';
      img.alt = '';
      const b = btn('Install', () => run(async () => {
        b.disabled = true;
        try {
          await api('POST', base + '/install', new Blob([JSON.stringify({ kind, project: h.project_id })]));
          b.textContent = 'Installed';
          msg.textContent = 'Installed. Restart the server.';
        } catch (e) { b.disabled = false; throw e; }
      }), 'main');
      return box('card mod', img, el('h3', h.title), el('p', h.description, 'mute'), el('small', h.downloads.toLocaleString() + ' downloads'), b);
    }));
    if (!hits.length) msg.textContent = 'Nothing found for ' + x.v;
  });
  search.onkeydown = (e) => { if (e.key === 'Enter') find(); };
  main.append(el('h2', title), search, btn('Search', find, 'main'), msg, area);
  find();
}
