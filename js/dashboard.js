const state=x=>boot[x.s]?'Starting':x.on?'Online':'Stopped';
const pill=x=>el('span',state(x),'pill '+state(x));
function power(x){if(boot[x.s])return;if(x.on){x.on=false;save();draw();return}
boot[x.s]=setTimeout(()=>{delete boot[x.s];x.on=true;x.t=Date.now();save();draw()},2500);draw()}
const pbtn=x=>{const b=btn(boot[x.s]?'Starting…':x.on?'Stop server':'Start server',()=>power(x),'main',x.on?'stop':'play');b.disabled=!!boot[x.s];return b};
function list(S){const L=$('pmine');L.textContent='';
const head=box('srv top',box('',el('h2','Your servers'),el('small','Manage all your servers in one place')),btn('+ Create server',()=>location.hash='new','main'));
const t=box('row');['Minecraft ('+S.length+')','External','Snapshots','Networking'].forEach((n,i)=>t.append(btn(n,()=>{const w=$('tw');w.textContent='';if(i)w.append(manager(n,['Server IP or name','Snapshot name','Port number'][i-1]))},i?'':'sel')));
const q=box('row');['Google','YouTube','Facebook','TikTok','Discord','A friend','Other'].forEach(n=>q.append(btn(n,()=>{q.textContent='Thank you!'})));
const m=box('');m.id='tw';
L.append(t,m,box('card',el('h3','How did you hear about us?'),q),head);
if(!S.length)L.append(el('p','You have no servers yet.','mute'));
S.forEach((x,i)=>{const r=box('card srv row-s '+state(x),ic('srv'),box('',el('b',x.n),el('small',' '+PL[x.plan||0][0]),el('div',x.s+'.zyrox.gg','mute')),pill(x),btn('',()=>power(x),'',x.on?'stop':'play'),btn('Open',()=>{tab='dash';location.hash='srv-'+i},'main'));L.append(r)})}
function dash(x,i){const D=$('pdash');D.textContent='';
const nav=box('side card',box('srv',ic('srv'),box('',el('b',x.n),el('div',''))),pbtn(x));
[['dash','Dashboard'],['con','Console'],['file','File manager'],['users','Subusers'],['db','Databases'],['clock','Schedules'],['snap','Snapshots'],['file','Server importer','imp'],['users','Community','com'],['gear','Software','soft'],['plug','Plugins'],['plug','Modpacks','mod'],['plug','Datapacks','data'],['plug','Resource packs','res'],['gear','Advanced']].forEach(([k,n,t=k])=>(t==='dash'&&nav.append(el('small','Navigation','group')),t==='soft'&&nav.append(el('small','Software','group')),nav.append(btn(n,()=>{tab=t;draw()},'nav'+(tab===t?' sel':''),P[t]?t:k))));
const main=box('main-d');
if(tab==='dash'){main.append(box('card srv hero '+state(x),box('',el('h2',state(x)),el('small',x.on?'The server is running (demo).':'Press Start to wake the server.')),pbtn(x)));
const g=box('stats');[['cpu','CPU',x.on?'18%':'0%',x.on?18:0,'of '+PL[x.plan||0][3]+'%'],['db','Memory',x.on?'1.2 GB':'—',x.on?34:0,'of '+PL[x.plan||0][1]+' GB'],['file','Disk','53 MB',1,'of '+PL[x.plan||0][2]+' GB'],['clock','Uptime',x.on?Math.floor((Date.now()-x.t)/60000)+' min':'Offline',x.on?100:0,state(x)]].forEach(([k,n,v,w,sub])=>{const bar=box('bar',el('i',''));bar.firstChild.style.width=w+'%';g.append(box('card',ic(k),el('small',' '+n),el('h2',v),bar,el('small',sub)))});
const cp=btn('Copy',()=>navigator.clipboard.writeText(x.s+'.zyrox.gg').then(()=>cp.textContent='Copied!',()=>cp.textContent='Select and copy'));
main.append(g,box('stats',box('card',el('small','Server address'),el('h3',x.s+'.zyrox.gg'),cp),box('card',el('small','Version'),el('h3',x.soft+' '+x.v),el('small',x.loc+(x.d?', '+x.d:'')))),box('card',el('h3','Server plan: '+PL[x.plan||0][0]),el('small',spec(x.plan||0).join(', ')),el('br',''),btn('Upgrade / change',()=>{up=i;location.hash='plans'},'main')))}
else main.append(tool(x));
main.append(btn('Delete server',e=>{const b=e.currentTarget;if(!b.dataset.ok){b.dataset.ok=1;b.textContent='Are you sure? Click again';return}clearTimeout(boot[x.s]);delete boot[x.s];all[user].splice(i,1);save();location.hash='servers';draw()}));
D.append(box('dash',nav,main))}
let last='';
function draw(){if(!user)return;const S=all[user],h=location.hash.slice(1),m=h.match(/^srv-(\d+)$/),x=m&&S[m[1]];
const v=h==='wallet'?'px':x?'pdash':h==='new'?'pnew':h==='plans'||(!S.length&&h!=='servers')?'pplans':'pmine';if(v==='pplans')plans();if(v==='px')extra();if(v==='pnew')pcard();
['pnew','pplans','pmine','pdash','px'].forEach(k=>$(k).hidden=k!==v);if(x)dash(x,+m[1]);if(v==='pmine')list(S);
if(v+h!==last){last=v+h;$(v).classList.remove('page');void $(v).offsetWidth;$(v).classList.add('page');scrollTo(0,0)}}
addEventListener('hashchange',draw);
$('create').onsubmit=e=>{e.preventDefault();const s=$('s').value;if(taken(s)){$('msg').textContent='That subdomain is taken. Choose another.';return}
if(!pay(plan))return;all[user].push({n:$('n').value,s,soft:pick.soft,loc:pick.loc,v:$('v').value,d:$('d').value,on:false,plan});save();tab='dash';e.target.reset();location.hash='srv-'+(all[user].length-1);sync();$('dc').textContent='0/200';$('msg').textContent='Nagawa na! Tingnan sa “My servers”.'};
