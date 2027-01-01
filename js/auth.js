function enter(u){user=u;all[u]=all[u]||[];$('who').textContent=u;$('login').hidden=true;$('app').hidden=false;draw()}
$('demo').onclick=()=>enter('demo');$('out').onclick=()=>{$('login').hidden=false;$('app').hidden=true;window.google&&google.accounts.id.disableAutoSelect()};
if(CLIENT_ID){$('demo').hidden=true;const g=document.createElement('script');g.src='https://accounts.google.com/gsi/client';
g.onload=()=>{google.accounts.id.initialize({client_id:CLIENT_ID,callback:r=>{const p=JSON.parse(atob(r.credential.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
if(p.email_verified&&p.email.endsWith('@gmail.com'))enter(p.email);else $('lmsg').textContent='Only @gmail.com accounts are allowed.'}});
google.accounts.id.renderButton($('gbtn'),{theme:'filled_black',size:'large'})};
g.onerror=()=>$('lmsg').textContent='Google sign-in could not load. Refresh the page.';document.head.append(g)}
else $('lmsg').textContent='Google sign-in is not set up yet.';
