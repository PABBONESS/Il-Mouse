/* Versione telefono (schermo stretto in verticale): stessi disegni di InDesign,
   ma le cartelle si aprono a tutto schermo con le finestre una sotto l'altra. */
const phone=matchMedia('(max-width:700px) and (orientation:portrait)');
const M=document.getElementById('phone');
const desk={showCover,showDocument};
let where='cover';
function h(tag,cls,p,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt)e.textContent=txt;if(p)p.appendChild(e);return e}
function svgFor(b,p,cls,pad=.6){return el('svg',{viewBox:`${b[1]-pad} ${b[0]-pad} ${b[3]-b[1]+pad*2} ${b[2]-b[0]+pad*2}`,class:cls||''},p)}
const closeBox=items=>flat(items).find(o=>o.f==='#000000'&&o.b[2]-o.b[0]<14&&o.b[3]-o.b[1]<14);
const plainText=items=>flat(items).filter(o=>o.t==='TextFrame').flatMap(o=>o.lines.map(l=>l.r.map(r=>r.tx).join(''))).join(' ');

/* pressione prolungata = tasto destro */
const onText=e=>e.target.classList?.contains('body');   // sul testo resta la selezione del telefono
function longPress(target,fn){
  let t=null,x=0,y=0,done=false;
  const stop=()=>clearTimeout(t);
  target.addEventListener('pointerdown',e=>{done=false;x=e.clientX;y=e.clientY;stop();if(onText(e))return;t=setTimeout(()=>{done=true;fn()},500)});
  target.addEventListener('pointermove',e=>{if(Math.hypot(e.clientX-x,e.clientY-y)>8)stop()});
  ['pointerup','pointercancel','pointerleave'].forEach(n=>target.addEventListener(n,stop));
  target.addEventListener('click',e=>{if(done){done=false;e.stopImmediatePropagation();e.preventDefault()}},true);
  target.addEventListener('contextmenu',e=>{if(onText(e))return;e.preventDefault();stop();if(!done){done=true;fn()}});
}

function overlay(){const o=h('div','overlay',M);o.addEventListener('pointerdown',e=>{if(e.target===o)o.remove()});return o}
function phoneMenu(items,actions){
  M.querySelector('.overlay')?.remove();
  const o=overlay(), svg=el('svg',{class:'pmenu'},o);
  const b=menuRows(items,svg,actions,()=>o.remove());
  svg.setAttribute('viewBox',`${b[1]-.6} ${b[0]-.6} ${b[3]-b[1]+1.2} ${b[2]-b[0]+1.2}`);
}
/* tieni premuto ovunque = Taglia, Copia, Incolla */
let held=null;
M.addEventListener('pointerdown',e=>held=e.target.closest('.card'),true);
longPress(M,()=>{
  if(M.querySelector('.overlay')||where==='cover')return;
  const card=held, v=M.querySelector('.view');
  const copy=()=>{if(!card)return;clip=card._items;toClipboard(wordsOf(card._items))};
  phoneMenu(editItems(),{'Copia':copy,
    'Taglia':()=>{if(!card)return;copy();card.remove()},
    'Incolla':()=>{if(!clip||!v)return;const c=windowCard(clip,v);if(card)card.after(c)}});
});

function windowCard(items,parent,onClose){
  const svg=el('svg',{class:'card'},parent), info=renderWindow(items,svg), b=info?info.b:box(items);
  svg.setAttribute('viewBox',`${b[1]-.6} ${b[0]-.6} ${b[3]-b[1]+1.2} ${b[2]-b[0]+1.2}`); svg._items=items;
  if(info?.close)hit(svg,info.close,()=>{svg.remove();onClose?.()},'close');
  return svg;
}

function cover(){
  where='cover'; M.replaceChildren(); M.className='cover';
  const b=box(D.cover), cy=(b[0]+b[2])/2, cx=(b[1]+b[3])/2;
  const folder=svgFor([cy-24,cx-30,cy+24,cx+30],M,'folder',0); group(D.cover,folder);
  const open=()=>showDocument();
  const share=()=>{const o=overlay(), svg=el('svg',{class:'dialog',viewBox:'-1 -1 103.6 44.6'},o);sharePanel(svg,()=>o.remove())};
  const mark=()=>{folder.querySelector('.sel')||select(folder,D.cover)};
  const info=()=>{if(M.querySelector('.info'))return;const c=windowCard(D.info,M);c.classList.add('info')};
  folder.addEventListener('click',open);
  longPress(folder,()=>{mark();phoneMenu(D.menu,{'Condividi':share,'Apri':open,'Ottieni informazioni':info})});
  h('div','hint',M,'Tocca per aprire · tieni premuto per il menu');
}

function ask(){
  const o=overlay(), svg=el('svg',{class:'dialog'},o), info=renderWindow(D.dialog,svg), b=info.b;
  svg.setAttribute('viewBox',`${b[1]-.6} ${b[0]-.6} ${b[3]-b[1]+1.2} ${b[2]-b[0]+1.2}`);
  flat(D.dialog).filter(x=>x.t==='TextFrame').forEach(x=>x.lines.forEach(l=>l.r.forEach(r=>{
    const s=r.tx.trim(), area=[l.y-9,r.x-4,l.y+5,r.x2+4];
    if(s.includes('Annulla'))hit(svg,area,()=>o.remove());
    if(s.includes('Chiudi'))hit(svg,area,()=>showCover());
  })));
}

function bar(cls,left,right){const b=h('div','bar '+cls,M);h('span','',b,left);h('span','',b,right)}
function index(){
  where='index'; M.replaceChildren(); M.className='doc';
  const f0=D.folders.intro;
  bar('top',plainText([f0.head]).trim(),'');
  const win=h('div','mainwin',M), head=h('div','title',win,'Il Mouse');
  const x=h('button','',head,'X'); x.setAttribute('aria-label','Chiudi il documento'); x.onclick=ask;
  const grid=h('div','grid',win), all=flat(D.main);
  Object.entries(D.folders).forEach(([key,f])=>{
    const items=iconItems(f.hit);
    const btn=h('button','icon',grid); btn.setAttribute('aria-label',key);
    const b=box(items), c=(b[1]+b[3])/2;
    const svg=svgFor([b[0]-3,c-29,b[2]+1,c+29],btn,'',1); group(items,svg);
    btn.onclick=()=>{grid.querySelectorAll('.sel').forEach(n=>n.remove());select(svg,items);folderView(key)};
  });
  bar('bottom','Accademia Ligustica di Belle Arti','');
}

function folderView(key){
  const f=D.folders[key]; where=key; M.querySelector('.view')?.remove();
  const v=h('div','view',M);
  const back=()=>{v.remove();where='index'};
  h('button','back',v,'‹ Torna al desktop').onclick=back;
  f.wins.forEach(w=>{
    windowCard(w.items,v,()=>{if(!v.querySelector('.card'))back()});
    if(w.tip)svgFor(box(w.tip),v,'tip') && group(w.tip,v.lastChild);
  });
}

showCover=()=>{where='cover';document.body.classList.toggle('is-phone',phone.matches);phone.matches?cover():desk.showCover()};
showDocument=()=>{where='index';phone.matches?index():desk.showDocument()};
phone.addEventListener('change',()=>{const w=where;closeMenu();S.replaceChildren();M.replaceChildren();
  document.body.classList.toggle('is-phone',phone.matches);
  if(w==='cover')showCover(false);else{showDocument();if(w!=='index'&&D.folders[w])(phone.matches?folderView:openFolder)(w)}
  where=w});
