const pick={loc:'Singapore',soft:'Paper'};
function tiles(k,items){items.forEach(([name,note])=>{const b=el('button',name,pick[k]===name?'sel':'');b.type='button';b.append(el('small',note));b.onclick=()=>{pick[k]=name;[...$(k).children].forEach(c=>c.className=c===b?'sel':'')};$(k).append(b)})}
tiles('loc',[['Singapore','Asia'],['Tokyo','Japan'],['Mumbai','India'],['Frankfurt','Germany'],['London','UK'],['Virginia','USA']]);
tiles('soft',[['Paper','Fast, with plugins'],['Vanilla','Original Minecraft'],['Fabric','Lightweight mods'],['Forge','Classic mods'],['Purpur','Many settings'],['NeoForge','Modern mods'],['Velocity','Proxy'],['Bedrock','Phone and console']]);
function sync(){$('ip').firstChild.textContent=$('s').value||'ikaw';$('nc').textContent=$('n').value.length+'/50';const v=$('s').value;$('av').textContent=v.length<3?'3–28 lowercase letters, numbers or hyphens.':taken(v)?'Already taken: '+v:v+'.zyrox.gg is available in the demo'}
function setName(t){$('n').value=t;$('s').value=slug(t);sync()}
$('n').oninput=()=>setName($('n').value);$('s').oninput=sync;$('d').oninput=()=>$('dc').textContent=$('d').value.length+'/200';
function suggest(){const a=['Ember','Frost','Tropa','Mighty','Sky','Zyrox'],b=['Valley','Harbor','SMP','Bastion','Realm'],r=l=>l[Math.random()*l.length|0];$('sug').textContent='';
for(let i=0;i<4;i++){const t=r(a)+r(b),x=el('button',t);x.type='button';x.onclick=()=>setName(t);$('sug').append(x)}
const f=el('button','↻ More names');f.type='button';f.onclick=suggest;$('sug').append(f)}
suggest();
