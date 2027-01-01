const Z=[[0,0],[1,0],[2,0],[3,0],[4,0],[3,1],[2,2],[1,3],[0,4],[1,4],[2,4],[3,4],[4,4]];
const logo='<svg viewBox="-2 -2 52 52" aria-hidden="true">'+Z.map(([x,y])=>`<path fill="#4c1d95" d="M${x*9} ${y*9}h9l3 3v9h-9l-3-3z"/><rect x="${x*9}" y="${y*9}" width="9" height="9" fill="#8b5cf6" stroke="#09070f"/><rect x="${x*9+1}" y="${y*9+1}" width="7" height="2.5" fill="${y<2?'#2fe0d0':'#b794ff'}"/>`).join('')+'</svg>';
document.querySelectorAll('.logo').forEach(e=>e.innerHTML=logo);
