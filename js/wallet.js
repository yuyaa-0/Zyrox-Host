let note='';
const price=i=>Math.round(PL[i][5]*(perf?1.4:1)*months);
function pay(i){const c=price(i);if(c>bal(user)){note='Not enough balance. You need '+peso(c)+'.';location.hash='wallet';return false}if(c){all.bal[user]-=c;save()}return true}
function inp(ph,type){const n=el('input','');n.placeholder=ph;n.setAttribute('aria-label',ph);if(type)n.type=type;return n}
function sel(list,val,fn){const s=el('select','');list.forEach(v=>s.append(el('option',v)));s.value=val;s.onchange=()=>fn(s.value);return s}
const title=(t,d)=>box('',el('h2',t),el('p',d,'mute'));
const item=(a,...b)=>box('srv item',box('',...[].concat(a)),...b);
function extra(){const P=$('px');P.textContent='';
P.append(title('Wallet','Demo money, no real payments.'),box('card balance',ic('wallet'),el('small','Balance'),el('h1',peso(bal(user))),el('p',note,'mute')));note='';
const w=box('card',el('h3','Request a top-up'),el('small','An admin will approve it.')),r=box('row');[100,250,500,1000,2000].forEach(a=>r.append(btn(peso(a),()=>{reqs().push({u:user,a});save();draw()},'','plus')));w.append(r);
reqs().filter(z=>z.u===user).forEach(z=>w.append(item(el('span',peso(z.a)+' — pending'))));P.append(w,btn('Buy a plan',()=>location.hash='plans','main'))}
