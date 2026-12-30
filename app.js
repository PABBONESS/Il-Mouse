const NS='http://www.w3.org/2000/svg', D=window.DOC, S=document.getElementById('stage');
function el(t,a={},p){const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);if(p)p.appendChild(e);return e}

/* ---------- disegno degli oggetti esportati da InDesign ---------- */
function path(o){return o.paths.map(P=>{const p=P.p;let s=`M${p[0][0]} ${p[0][1]}`;
  const n=P.open?p.length-1:p.length;
  for(let i=0;i<n;i++){const a=p[i],b=p[(i+1)%p.length];s+=`C${a[4]} ${a[5]} ${b[2]} ${b[3]} ${b[0]} ${b[1]}`}
  return s+(P.open?'':'Z')}).join('')}
const WEIGHT={Regular:400,Medium:500,SemiBold:600,Bold:700};
function text(o,g,override){
  o.lines.forEach(l=>{
    if(l.ps)el('rect',{x:o.b[1],y:l.y-4.6,width:o.b[3]-o.b[1],height:6.4,fill:l.ps},g);
    l.r.forEach(r=>{
      const str=override??r.tx.replace(/\s+$/,''); if(!str)return;
      const len=override?0:r.x2-r.x;
      if(r.u){const w=r.u.w>0?r.u.w:.35, off=r.u.o>-1000?r.u.o:.8;
        el('rect',{x:r.x,y:l.y+off-w/2,width:len,height:w,fill:r.u.c||r.c||'#000'},g)}
      const t=el('text',{x:r.x,y:l.y,'font-size':r.sz,'font-weight':WEIGHT[r.st]||400,fill:r.c||'#000'},g);
      if(len>0){t.setAttribute('textLength',len);t.setAttribute('lengthAdjust','spacingAndGlyphs')}
      t.textContent=str;
    })
  })
}
function draw(o,g){
  if(o.t==='Group'){o.k.forEach(k=>draw(k,g));return}
  if(o.t==='TextFrame'){text(o,g);return}
  const [y1,x1,y2,x2]=o.b;
  if(o.img){el('image',{href:'img/'+o.img,x:x1,y:y1,width:x2-x1,height:y2-y1,preserveAspectRatio:'none'},g);return}
  if(!o.paths||(!o.f&&!(o.s&&o.w)))return;
  const a={d:path(o),fill:o.f||'none'}; if(o.s&&o.w){a.stroke=o.s;a['stroke-width']=o.w*2.835}
  if(o.op!=null)a.opacity=o.op/100;
  el('path',a,g);
}
const group=(items,p,cls)=>{const g=el('g',cls?{class:cls}:{},p);items.forEach(o=>draw(o,g));return g};
/* i bounds di InDesign sono [y1,x1,y2,x2], i path sono [x,y] */
function flat(items,out=[]){items.forEach(o=>o.t==='Group'?flat(o.k,out):out.push(o));return out}
function box(items){const f=flat(items).filter(o=>o.img||o.lines?.length||o.f||o.s);
  return [Math.min(...f.map(o=>o.b[0])),Math.min(...f.map(o=>o.b[1])),Math.max(...f.map(o=>o.b[2])),Math.max(...f.map(o=>o.b[3]))]}
function hit(p,b,fn,cls='hit'){const r=el('rect',{x:b[1],y:b[0],width:b[3]-b[1],height:b[2]-b[0],class:cls},p);r.addEventListener('click',fn);return r}
const pt=e=>{const q=S.createSVGPoint();q.x=e.clientX;q.y=e.clientY;return q.matrixTransform(S.getScreenCTM().inverse())};

/* ---------- cornici ridisegnate: barra, X, ombra e foto sempre allineate ---------- */
let uid=0;
function frameOf(items){
  return flat(items).filter(o=>o.t==='Rectangle'&&o.s==='#000000'&&!o.f)
    .sort((a,b)=>(b.b[2]-b.b[0])*(b.b[3]-b.b[1])-(a.b[2]-a.b[0])*(a.b[3]-a.b[1]))[0];
}
const near=(a,b,d=2.5)=>Math.abs(a-b)<d;
function renderWindow(items,g,k=1){
  const fr=frameOf(items); if(!fr){items.forEach(o=>draw(o,g));return null}
  const all=flat(items); let [y1,x1,y2,x2]=fr.b;
  const area=(y2-y1)*(x2-x1);
  const texts=all.filter(o=>o.t==='TextFrame'&&o.lines.map(l=>l.r.map(r=>r.tx).join('')).join('').trim()!=='X');
  const hasX=all.some(o=>o.t==='TextFrame'&&o.lines.map(l=>l.r.map(r=>r.tx).join('')).join('').trim()==='X');
  let bg='#ffffff',bar=null; const images=[],others=[];
  all.forEach(o=>{
    if(o===fr||o.t==='TextFrame')return;
    if(o.img){images.push(o);return}
    const [a,b,c,d]=o.b,w=d-b,h=c-a;
    if(o.f==='#808080'&&Math.min(w,h)<2&&Math.max(w,h)>25)return;                       // vecchia ombra
    if(o.f&&w*h>area*.8){if(o.f!=='#ffffff')bg=o.f;return}                              // fondo
    if(o.f==='#bfbfbf'&&near(a,y1)&&near(b,x1)&&w>(x2-x1)*.6){bar=o;return}             // barra del titolo
    if(o.f==='#000000'&&near(a,y1)&&near(d,x2,13)&&w<14&&h<14)return;                   // vecchia X
    others.push(o);
  });
  // il testo non deve mai uscire dalla cornice
  texts.forEach(t=>t.lines.forEach(l=>{y2=Math.max(y2,l.y+4);l.r.forEach(r=>x2=Math.max(x2,r.x2+3.5))}));
  const H=bar?bar.b[2]-y1:8.8, photo=images.length>0;
  if(photo){x2=x1+(x2-x1)*k; y2=y1+H+(y2-y1-H)*k}   // si ingrandisce la foto, barra e X restano uguali
  const W=x2-x1;
  el('rect',{x:x1+1.6,y:y1+1.6,width:W,height:y2-y1,fill:'#808080'},g);
  el('rect',{x:x1,y:y1,width:W,height:y2-y1,fill:bg},g);
  images.slice(-1).forEach(o=>{
    const h=y2-y1-H, ih=(o.b[2]-o.b[0])*W/(o.b[3]-o.b[1]), off=(o.b[0]-(y1+H))*k;
    if(ih>h*1.3){ // foto molto piu alta della finestra (Xerox): stessa inquadratura di InDesign
      const clipBox=el('svg',{x:x1,y:y1+H,width:W,height:h,viewBox:`0 0 ${W} ${h}`},g);
      el('image',{href:'img/'+o.img,x:0,y:off,width:W,height:ih},clipBox);
    } else el('image',{href:'img/'+o.img,x:x1,y:y1+H,width:W,height:h,preserveAspectRatio:'xMidYMid slice'},g);
  });
  if(bar)el('rect',{x:x1,y:y1,width:W,height:H,fill:'#bfbfbf'},g);
  others.forEach(o=>draw(o,g)); texts.forEach(o=>{const n=g.childNodes.length; draw(o,g);
    if(!photo&&o.b[0]>y1+H-2)[...g.childNodes].slice(n).forEach(c=>c.tagName==='text'&&c.classList.add('body'))});
  let close=null;
  if(hasX){close=[y1,x2-11.4,y1+H,x2];
    el('rect',{x:x2-11.4,y:y1,width:11.4,height:H,fill:'#000'},g);
    el('text',{x:x2-5.7,y:y1+H/2+1.3,'font-size':3.53,'font-weight':700,'text-anchor':'middle',fill:'#fff'},g).textContent='X';}
  el('rect',{x:x1,y:y1,width:W,height:y2-y1,fill:'none',stroke:'#000','stroke-width':1},g);
  return {b:[y1,x1,y2+1.6,x2+1.6],close,photo,corner:[y2,x2]};
}

/* ---------- finestre ---------- */
function makeWindow(items,parent,onClose){
  const g=el('g',{class:'win'},parent);
  let info, k=1, dx=0, dy=0, from=null, size=null;
  g._items=items; g._extra=[];
  function paint(){
    g.replaceChildren(); info=renderWindow(items,g,k);
    if(info?.close)hit(g,info.close,e=>{e.stopPropagation();g.remove();onClose?.();updateCloseAll()},'close');
    if(info?.photo){ // maniglia in basso a destra
      const [y,x]=info.corner;
      el('rect',{x:x-8,y:y-8,width:10,height:10,class:'grip'},g);
    }
    const txt=g.querySelector('text.body');
    g.classList.toggle('txt',!!txt);
    if(txt){const [y1,x1,,x2]=info.b;   // i file di testo si trascinano dalla barra
      const bar=el('rect',{x:x1,y:y1,width:x2-x1-(info.close?13:1.6),height:8.8,class:'bar-grip'},g);
      if(info.close)g.insertBefore(bar,g.querySelector('.close'))}
    g._extra.forEach(n=>g.appendChild(n));
  }
  paint();
  g.addEventListener('pointerdown',e=>{
    if(e.button!==0||e.target.classList.contains('close'))return;
    if(g.parentNode.lastChild!==g)g.parentNode.appendChild(g); const p=pt(e);
    if(g.classList.contains('txt')&&!e.target.classList.contains('bar-grip')){
      if(!e.target.classList.contains('body'))getSelection().removeAllRanges(); return}
    e.preventDefault(); getSelection().removeAllRanges();
    if(e.target.classList.contains('grip'))size={x:p.x,y:p.y,k,sum:(info.corner[1]-info.b[1]+info.corner[0]-info.b[0])};
    else from={x:p.x-dx,y:p.y-dy};
    g.setPointerCapture(e.pointerId);
  });
  g.addEventListener('pointermove',e=>{
    if(size){const p=pt(e);k=Math.max(.6,Math.min(3,size.k*(1+(p.x-size.x+p.y-size.y)/size.sum)));paint();return}
    if(!from)return;const p=pt(e);dx=p.x-from.x;dy=p.y-from.y;
    g.setAttribute('transform',`translate(${dx},${dy})`)});
  const end=()=>from=size=null; g.addEventListener('pointerup',end); g.addEventListener('pointercancel',end);
  g.classList.add('drag');
  return g;
}

/* ---------- selezione come in InDesign: riquadro sull'icona, testo evidenziato ---------- */
function iconItems(h){
  const [y1,x1,y2,x2]=h;
  return flat(D.main).filter(o=>{const cy=(o.b[0]+o.b[2])/2,cx=(o.b[1]+o.b[3])/2;
    return cy>y1&&cy<y2&&cx>x1&&cx<x2&&o.b[3]-o.b[1]<=x2-x1+2&&o.b[2]-o.b[0]<=y2-y1+2});
}
function select(parent,items){
  const all=flat(items), shapes=all.filter(o=>o.t!=='TextFrame'&&(o.f||o.s));
  const g=el('g',{class:'sel','pointer-events':'none'},parent);
  const b=box(shapes), cx=(b[1]+b[3])/2, cy=(b[0]+b[2])/2;
  el('rect',{x:cx-16.45,y:cy-13,width:32.9,height:26,fill:'none',stroke:'#bfbfbf','stroke-width':.7},g);
  all.filter(o=>o.t==='TextFrame').forEach(t=>t.lines.forEach(l=>{
    const x=Math.min(...l.r.map(r=>r.x)), w=Math.max(...l.r.map(r=>r.x2))-x;
    el('rect',{x:x-.6,y:l.y-4.6,width:w+1.2,height:6.2,fill:'#bfbfbf'},g);
  }));
  group(items,g);
  return g;
}

/* ---------- pannello Condividi ---------- */
const LINK='https://pabboness.github.io/Il-Mouse/';
function sharePanel(parent,onClose){
  const g=el('g',{class:'win'},parent);
  const txt=(x,y,s,sz,w,parent=g,fill='#000',anchor='start')=>{
    const t=el('text',{x,y,'font-size':sz,'font-weight':w,fill,'text-anchor':anchor},parent);t.textContent=s;return t};
  el('rect',{x:1.6,y:1.6,width:100,height:41,fill:'#808080'},g);
  el('rect',{width:100,height:41,fill:'#fff'},g);
  el('rect',{width:100,height:8.8,fill:'#bfbfbf'},g);
  txt(4,5.6,'Condividi Il Mouse',3.53,700);
  el('rect',{x:88.6,width:11.4,height:8.8,fill:'#000'},g);
  txt(94.3,5.7,'X',3.53,700,g,'#fff','middle');
  const row=(y,label,href)=>{
    const host=href?el('a',{href,target:'_blank',rel:'noopener'},g):g;
    const r=el('g',{class:'btn'},host);
    el('rect',{x:6,y,width:88,height:10,fill:'#e6e6e6',stroke:'#000','stroke-width':.6},r);
    return {r,t:txt(10,y+6.7,label,4.6,500,r)};
  };
  const copy=row(14,'Copia link');
  copy.r.addEventListener('click',()=>{
    const fail=()=>copy.t.textContent='Seleziona il link qui sotto';
    navigator.clipboard?navigator.clipboard.writeText(LINK).then(()=>copy.t.textContent='Link copiato',fail):fail();
  });
  txt(50,33,LINK.replace('https://',''),2.9,400,g,'#000','middle').setAttribute('class','url');
  hit(g,[0,88.6,8.8,100],()=>onClose?onClose():g.remove(),'close');
  g.addEventListener('pointerdown',e=>e.stopPropagation());
  return g;
}

/* ---------- vista: zoom, spostamento, griglia ---------- */
const view={z:1,x:168,y:120,fit:1};
function applyView(){
  const W=innerWidth,H=innerHeight; view.fit=Math.min(W/336,H/240);
  const s=view.fit*view.z, w=W/s, h=H/s;
  view.x=Math.max(0,Math.min(336,view.x)); view.y=Math.max(0,Math.min(240,view.y));
  S.setAttribute('viewBox',`${view.x-w/2} ${view.y-h/2} ${w} ${h}`);
  const st=document.documentElement.style;
  st.setProperty('--u',view.fit+'px');
}
function zoomBy(k,cx=innerWidth/2,cy=innerHeight/2){
  const before=pt({clientX:cx,clientY:cy});
  view.z=Math.max(.4,Math.min(4,view.z*k)); applyView();
  const after=pt({clientX:cx,clientY:cy});
  view.x+=before.x-after.x; view.y+=before.y-after.y;
  if(view.z<=1){view.x=168;view.y=120}
  applyView();
}
addEventListener('resize',applyView);
addEventListener('wheel',e=>{
  if(document.body.classList.contains('is-phone'))return;
  e.preventDefault(); closeMenu();
  if(e.ctrlKey||e.metaKey){zoomBy(Math.exp(-Math.max(-50,Math.min(50,e.deltaY))*.008),e.clientX,e.clientY);return}
  const s=view.fit*view.z; view.x+=e.deltaX/s; view.y+=e.deltaY/s; applyView();
},{passive:false});
let pinch=1;   // pizzico sul trackpad in Safari
addEventListener('gesturestart',e=>{if(document.body.classList.contains('is-phone'))return;e.preventDefault();pinch=1});
addEventListener('gesturechange',e=>{if(document.body.classList.contains('is-phone'))return;e.preventDefault();zoomBy(e.scale/pinch,e.clientX,e.clientY);pinch=e.scale});
addEventListener('keydown',e=>{
  if(e.key==='Escape'){closeMenu();closeAll();return}
  if(!(e.metaKey||e.ctrlKey))return;
  if(e.key==='+'||e.key==='='){e.preventDefault();zoomBy(1.2)}
  if(e.key==='-'){e.preventDefault();zoomBy(1/1.2)}
  if(e.key==='0'){e.preventDefault();view.z=1;view.x=168;view.y=120;applyView()}
});
function desktopGrid(){
  const line=D.bg&&flat(D.bg).find(o=>o.s);
  const defs=el('defs',{},S), p=el('pattern',{id:'grid',patternUnits:'userSpaceOnUse',x:12.7,y:6.27,width:14.26,height:14.32},defs);
  el('path',{d:'M0 14.32V0H14.26',fill:'none',stroke:line?.s||'#e8e8e8','stroke-width':.9},p);
  el('rect',{x:-4000,y:-4000,width:8000,height:8000,fill:'url(#grid)'},S);
}

/* ---------- menu tasto destro, in tutto il sito ---------- */
let menu=null, clip=null;
const closeMenu=()=>{menu?.remove();menu=null};
addEventListener('pointerdown',e=>{if(menu&&!menu.contains(e.target))closeMenu()},true);

function menuRows(items,parent,actions,done){
  const rects=items.filter(o=>o.t!=='TextFrame'), labels=items.filter(o=>o.t==='TextFrame');
  labels.forEach(l=>{
    const r=rects.find(r=>l.b[0]>=r.b[0]-1&&l.b[2]<=r.b[2]+1); if(!r)return;
    const row=el('g',{class:'row'},parent);
    el('rect',{x:r.b[1],y:r.b[0],width:r.b[3]-r.b[1],height:r.b[2]-r.b[0],fill:'#e6e6e6',stroke:'#000','stroke-width':.6},row);
    text({...l,lines:l.lines.map(n=>({...n,r:n.r.map(q=>({...q,c:null,u:null}))}))},row);
    row.querySelectorAll('text').forEach(t=>t.removeAttribute('fill'));
    const name=l.lines.map(n=>n.r.map(q=>q.tx).join('')).join('').trim();
    row.addEventListener('click',()=>{done();actions[name]?.()});
  });
  return box(rects);
}
function makeMenu(items,at,actions){
  closeMenu(); menu=el('g',{class:'menu win'},S);
  const inner=el('g',{},menu), b=menuRows(items,inner,actions,closeMenu);
  const v=S.viewBox.baseVal;
  const x=Math.min(at.x,v.x+v.width-(b[3]-b[1])-2), y=Math.min(at.y,v.y+v.height-(b[2]-b[0])-2);
  inner.setAttribute('transform',`translate(${x-b[1]},${y-b[0]})`);
}
/* solo Taglia, Copia, Incolla: le voci del menu della finestra "tasto destro" */
const editItems=()=>D.folders.tasti.wins[2].ctx;
const wordsOf=items=>flat(items).filter(o=>o.t==='TextFrame').flatMap(o=>o.lines.map(l=>l.r.map(r=>r.tx).join(''))).join(' ');
const toClipboard=t=>navigator.clipboard?.writeText(t).catch(()=>{});
addEventListener('contextmenu',e=>{
  e.preventDefault();
  if(document.body.classList.contains('is-phone'))return;
  const w=e.target.closest?.('.drag');
  const picked=String(getSelection()).trim();
  const copy=()=>{if(picked){toClipboard(picked);if(w)clip=w._items;return}if(!w)return;clip=w._items;toClipboard(wordsOf(w._items))};
  makeMenu(editItems(),pt(e),{
    'Copia':copy,
    'Taglia':()=>{if(!w)return;copy();w.remove();updateCloseAll()},
    'Incolla':()=>{if(!clip||!layer?.isConnected)return;
      makeWindow(clip,layer,updateCloseAll).setAttribute('transform','translate(-12,12)');updateCloseAll()}
  });
});

/* ---------- schermate ---------- */
let infoWin=null, shareWin=null, layer, selection;
const $=id=>document.getElementById(id);
function bands(on){$('top').hidden=$('bottom').hidden=!on;$('closeall').hidden=true}
function setPath(f){$('path').textContent=wordsOf([f.head]).trim()}
function updateCloseAll(){$('closeall').hidden=!layer?.isConnected||!layer.querySelector('.drag')}
function closeAll(){if(!layer?.isConnected)return;layer.replaceChildren();selection.replaceChildren();setPath(D.folders.intro);updateCloseAll()}
$('closeall').addEventListener('click',closeAll);

function showCover(){
  closeMenu(); S.replaceChildren(); bands(false); view.z=1;view.x=168;view.y=120; applyView(); desktopGrid();
  const b=box(D.cover), g=el('g',{transform:`translate(${168-(b[1]+b[3])/2},${120-(b[0]+b[2])/2})`},S);
  group(D.cover,g);
  let sel=null; const mark=()=>{sel||=select(g,D.cover)};
  const open=()=>showDocument();
  const share=()=>{shareWin?.remove();shareWin=el('g',{transform:'translate(118,142)'},S);
    const host=shareWin; sharePanel(host,()=>host.remove())};
  const info=()=>{infoWin?.remove();const ib=box(D.info);
    const host=el('g',{transform:`translate(${168-(ib[1]+ib[3])/2},${150-ib[0]})`},S);
    infoWin=host; makeWindow(D.info,host,()=>host.remove())};
  const h=hit(g,[b[0]-3,b[1]-3,b[2]+3,b[3]+3],open);
  h.addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();mark();makeMenu(D.menu,pt(e),{'Condividi':share,'Apri':open,'Ottieni informazioni':info})});
}
function openFolder(key){
  const f=D.folders[key]; closeMenu(); layer.replaceChildren(); setPath(f);
  selection.replaceChildren(); select(selection,iconItems(f.hit));
  f.wins.forEach(w=>{
    const g=makeWindow(w.items,layer,updateCloseAll);
    if(w.tip){const tip=group(w.tip,g);tip.style.display='none';g._extra.push(tip);
      g.addEventListener('pointerenter',()=>tip.style.display='');g.addEventListener('pointerleave',()=>tip.style.display='none')}
  });
  updateCloseAll();
}
function askClose(){
  if(S.querySelector('.ask'))return; closeMenu();
  const w=el('g',{class:'ask'},S);
  el('rect',{x:-4000,y:-4000,width:8000,height:8000,fill:'transparent'},w);
  const b=box(D.dialog), g=el('g',{transform:`translate(${view.x-(b[1]+b[3])/2},${view.y-(b[0]+b[2])/2})`},w);
  renderWindow(D.dialog,el('g',{class:'win'},g));
  flat(D.dialog).filter(o=>o.t==='TextFrame').forEach(o=>o.lines.forEach(l=>l.r.forEach(r=>{
    const s=r.tx.trim(); const area=[l.y-6,r.x-3,l.y+3,r.x2+3];
    if(s.includes('Annulla'))hit(g,area,()=>w.remove());
    if(s.includes('Chiudi'))hit(g,area,()=>showCover());
  })));
}
function showDocument(){
  closeMenu(); S.replaceChildren(); bands(true); applyView(); desktopGrid();
  const main=el('g',{class:'win'},S), info=renderWindow(D.main,main);
  Object.entries(D.folders).forEach(([k,f])=>hit(main,f.hit,()=>openFolder(k)));
  if(info?.close)hit(main,info.close,askClose,'close');
  selection=el('g',{'pointer-events':'none'},main);
  layer=el('g',{},S);
  setPath(D.folders.intro);   // all'apertura è tutto chiuso
}
document.fonts.ready.then(()=>showCover());
