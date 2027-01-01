const PL=[['Dirt',4,10,200,8,0,'#a9744f'],['Stone',2,20,200,10,249,'#9ca3af'],['Iron',4,40,200,16,349,'#e5e7eb'],['Gold',6,60,300,24,499,'#fbbf24'],['Diamond',8,80,400,32,649,'#2fe0d0'],['Emerald',12,120,500,48,949,'#34d399'],['Amethyst',16,160,600,64,1299,'#a78bfa'],['Obsidian',24,240,800,96,1899,'#6d28d9']];
let plan=0,up=null,perf=false,months=1;
const spec=i=>{const [,r,d,c,n]=PL[i];return [(i?'':'Up to ')+r+' GB RAM',d+' GB SSD',c+'% CPU','For '+n+'  players',i?'24/7 online':'Auto-sleep']};
const cost=i=>'₱'+Math.round(PL[i][5]*(perf?1.4:1)*months).toLocaleString();
const cube=c=>{const e=el('span','','cube');e.innerHTML=`<svg viewBox="0 0 48 48"><path fill="${c}" d="M24 3l20 11-20 11L4 14z"/><path fill="${c}" opacity=".7" d="M4 14l20 11v21L4 35z"/><path fill="${c}" opacity=".45" d="M44 14L24 25v21l20-11z"/></svg>`;return e};
function plans(){const L=$('pplans');L.textContent='';const S=all[user];if(!S[up])up=null;
const t=box('row center',btn('Budget',()=>{perf=false;plans()},perf?'':'sel'),btn('Performance',()=>{perf=true;plans()},perf?'sel':''),btn(months>1?'Quarterly':'Monthly',()=>{months=months>1?1:3;plans()}));
const g=box('plans');PL.forEach((q,i)=>{const c=box('card plan'+(i===3?' pop':''),cube(q[6]),el('h3',q[0]),el('h2',cost(i)),el('small',i?(months>1?'every 3 months':'per month'):'free forever'));if(i===3)c.append(el('em','Most popular'));
spec(i).forEach(v=>c.append(el('div','✓ '+v)));c.append(btn(up!==null?'Switch to '+q[0]:'Choose '+q[0],()=>{if(up!==null){if(S[up].plan===i||!pay(i))return;S[up].plan=i;save();tab='dash';const n=up;up=null;location.hash='srv-'+n}else{plan=i;location.hash='new'}},'main full'));c.style.animationDelay=i*60+'ms';g.append(c)});
L.append(box('center',el('h1','Choose a plan'),el('p','Paid from your wallet (demo).','mute')),t,g)}
function pcard(){const c=$('pcard');c.textContent='';c.append(cube(PL[plan][6]),el('h3',PL[plan][0]+' plan, '+cost(plan)),...spec(plan).map(v=>el('div','✓ '+v)),btn('Change plan',()=>location.hash='plans'))}
