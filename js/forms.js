function field(ph,label,fn){const f=box('dom'),n=el('input','');n.placeholder=ph;n.setAttribute('aria-label',ph);const go=()=>{const v=n.value.trim();if(v)fn(v)};n.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go()}};f.append(n,btn(label,go,'main'));return f}
function manager(key,ph,o){all.extra=all.extra||{};o=o||(all.extra[user]=all.extra[user]||{});const a=o[key]=o[key]||[],w=box('card',el('h3',key));
const show=()=>{w.replaceWith(manager(key,ph,o))};w.append(field(ph,'Add',v=>{a.push(v);save();show()}));
a.forEach((v,i)=>w.append(box('srv item',box('',el('span',v)),btn('Delete',()=>{a.splice(i,1);save();show()}))));return w}
function tool(x){x.data=x.data||{};
if(tab==='file')return manager('Files','e.g. server.properties',x.data);
if(tab==='users')return manager('Subusers','Friend’s Gmail',x.data);
if(tab==='db')return manager('Databases','Database name',x.data);
if(tab==='clock')return manager('Schedules','e.g. Restart daily at 6:00 AM',x.data);
if(tab==='plug'){const h=x.data.plug=x.data.plug||[],w=box('card',el('h3','Plugins'));['EssentialsX','LuckPerms','WorldEdit','Vault','ViaVersion'].forEach(n=>{const on=h.includes(n);w.append(box('srv item',box('',el('b',n)),btn(on?'Remove':'Install',()=>{on?h.splice(h.indexOf(n),1):h.push(n);save();draw()},on?'':'main')))});return w}
if(tab==='gear'){const w=box('card',el('h3','Advanced'),el('small','Current: '+x.n+', '+x.v));w.append(field('Bagong pangalan','Save',v=>{x.n=v;save();draw()}),field('Bagong version','Save',v=>{x.v=v;save();draw()}));return w}
const log=x.log=x.log||[],w=box('card term',el('div',x.on?'[demo] Online. Type help':'The server is offline.'),...log.map(t=>el('div',t)));
if(x.on)w.append(field('Command','Send',v=>{const c=v.split(' ')[0];log.push('> '+v,c==='help'?'help, list, say <message>, time, clear, stop':c==='list'?'0 players online':c==='say'?'[Server] '+v.slice(4):c==='time'?new Date().toLocaleTimeString():c==='stop'?'Server stopped.':'Unknown command');if(c==='clear')log.length=0;if(c==='stop')x.on=false;save();draw()}));return w}
