// Demo password only: anyone can read it in this file
const PASSWORD='admin123';
let page='overview',msg='';
const users=()=>Object.keys(all).filter(k=>Array.isArray(all[k]));
const input=(ph,type)=>{const n=el('input','');n.placeholder=ph;n.setAttribute('aria-label',ph);n.type=type||'text';return n};
const choose=list=>{const s=el('select','');list.forEach(v=>s.append(el('option',v)));return s};
const row=(a,...b)=>box('srv item',box('',...a),...b);
const done=t=>{msg=t;save();render()};
function target(v){const u=v.trim().toLowerCase();if(u!=='demo'&&!/^[^@\s]+@gmail\.com$/.test(u)){done('Enter a valid Gmail address.');return}all[u]=all[u]||[];return u}
const credit=(u,a)=>{all.bal=all.bal||{};all.bal[u]=bal(u)+a};
function render(){const P=$('panel');P.textContent='';
const brand=box('brand');brand.innerHTML=logo+'Admin';const nav=el('nav','');nav.append(brand);
[['overview','Overview','dash'],['users','Users','users'],['money','Add money','wallet'],['servers','Give server','srv'],['requests','Requests','clock']].forEach(([k,n,i])=>nav.append(btn(n,()=>{page=k;msg='';render()},'menu'+(page===k?' sel':''),i)));
nav.append(btn('Log out',()=>location.reload(),'menu','out'));
const m=box('page');if(msg)m.append(box('card',el('b',msg)));
if(page==='overview'){const g=box('stats');[['users','Users',users().length],['srv','Servers',users().reduce((t,u)=>t+all[u].length,0)],['wallet','Wallet total',peso(users().reduce((t,u)=>t+bal(u),0))],['clock','Pending requests',reqs().length]].forEach(([i,n,v])=>g.append(box('card stat',ic(i),el('small',' '+n),el('h2',v))));m.append(el('h2','Overview'),g)}
if(page==='users'){const c=box('card',el('h2','Users'));users().forEach(u=>c.append(row([el('b',u),el('div',all[u].length+' server(s), '+peso(bal(u)),'mute')])));if(!users().length)c.append(el('p','No users yet.','mute'));m.append(c)}
if(page==='money'){const u=input('User Gmail (or demo)'),a=input('Amount','number');m.append(box('card',el('h2','Add money'),u,a,btn('Add to wallet',()=>{const n=Math.floor(+a.value),t=target(u.value);if(!t)return;if(!(n>0))return done('Enter an amount.');credit(t,n);done(peso(n)+' added to '+t)},'main full','plus')))}
if(page==='servers'){const u=input('User Gmail (or demo)'),name=input('Server name'),pl=choose(PL.map(p=>p[0]));m.append(box('card',el('h2','Give a server'),u,name,pl,btn('Give server',()=>{const n=name.value.trim(),s=slug(n),t=target(u.value);if(!t)return;if(s.length<3||taken(s))return done('Use a new name with 3 or more letters.');all[t].push({n,s,plan:pl.selectedIndex,soft:'Paper',loc:'Singapore',v:'Latest',d:'',on:false});done('Server given to '+t)},'main full','srv')))}
if(page==='requests'){const c=box('card',el('h2','Top-up requests'));reqs().forEach((z,i)=>c.append(row([el('b',z.u),el('div',peso(z.a),'mute')],btn('Approve',()=>{credit(z.u,z.a);reqs().splice(i,1);done('Approved.')},'main'),btn('Reject',()=>{reqs().splice(i,1);done('Rejected.')}))));if(!reqs().length)c.append(el('p','No pending requests.','mute'));m.append(c)}
P.append(nav,m)}
const pw=input('Admin password','password'),err=el('p','','mute');
const enter=()=>{if(pw.value!==PASSWORD){err.textContent='Wrong password.';return}$('gate').hidden=true;$('panel').hidden=false;render()};
pw.onkeydown=e=>{if(e.key==='Enter')enter()};
const b=box('brand');b.innerHTML=logo+'ZYROX Admin';b.style.justifyContent='center';
$('gate').append(box('card',b,el('br',''),pw,btn('Sign in',enter,'main full'),err));
addEventListener('storage',()=>{try{all=JSON.parse(localStorage.getItem('zyrox2'))||{}}catch(e){}if(!$('panel').hidden)render()});
