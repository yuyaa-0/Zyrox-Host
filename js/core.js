const $=i=>document.getElementById(i);
let user='';let all={};try{all=JSON.parse(localStorage.getItem('zyrox2'))||{}}catch(e){}
const save=()=>{try{localStorage.setItem('zyrox2',JSON.stringify(all))}catch(e){}};
function el(t,x,c){const e=document.createElement(t);e.textContent=x;if(c)e.className=c;return e}
const slug=t=>t.toLowerCase().replace(/[^a-z0-9-]/g,'').slice(0,28);
const taken=v=>Object.values(all).flat().some(x=>x.s===v);
const peso=n=>'₱'+n.toLocaleString(),bal=u=>(all.bal=all.bal||{})[u]||0;
const reqs=()=>all.req=all.req||[];
