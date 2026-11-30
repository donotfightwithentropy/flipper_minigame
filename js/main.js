{
const DATA = window.FLIPPER_DATA;
const TEXT = "Hi!\nI’m FLIPPER.\nReady to do some cool stuff?";
const TEXT2 = "Great!\nLet’s move to the Lab.";
const FACT = ["I’m built on a co-processor\narchitecture. Two independent\nprocessors work in one team.", "The big one runs Linux.\nThe small one keeps my\nscreen and buttons alive.", "Both of them are somewhere\nin this Lab. Please,\nhelp me find them!"];
const LAB_SRC = "assets/lab_1.jpg", LAB_W = 384, LAB_H = 215;
const $ = id => document.getElementById(id);
const stage = $('stage');
function fit(){const s=Math.min(innerWidth/1600, innerHeight/900);stage.style.transform=`scale(${s}) translate(-50%,-50%)`;}
fit(); addEventListener('resize', fit);

const sleep = ms => new Promise(r => setTimeout(r, ms));
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let run = 0;

// hero (dolphin) bitmap
const hc = $('hero').getContext('2d');
// frames: DATA.frames[0..4] = flipper_1 (mouth wide open) .. flipper_5 (closed)
function drawHero(k=4){ hc.clearRect(0,0,76,55); hc.fillStyle='#fe8200';
  DATA.frames[k].forEach((row,y)=>{ for(let x=0;x<row.length;x++) if(row[x]==='O') hc.fillRect(x,y,1,1); }); }
let talkTimer=null;
function startTalk(){ const seq=[3,2,1,0,1,2,3,4]; let i=0; stopTalk(false);
  talkTimer=setInterval(()=>{ drawHero(seq[i%seq.length]); i++; }, 95); }
// blink frames: 5,6,7 = flipper_5_1..5_3 (eye closing), 4 = flipper_5 (eye open)
let blinkTok=0;
async function blink(tok){
  for(const [k,ms] of [[5,60],[6,60],[7,110],[6,60],[5,60]]){ if(tok!==blinkTok) return; drawHero(k); await sleep(ms); }
  if(tok===blinkTok) drawHero(4);
}
async function blinkLoop(tok){
  await blink(tok);                       // once, right after the mouth stops
  await sleep(3000); if(tok!==blinkTok) return;
  await blink(tok); await sleep(140); await blink(tok);   // double blink
  while(tok===blinkTok){
    // idle gap between blinks: sometimes glance aside for ~1s, always back before the next blink
    if(Math.random()<0.5){
      await sleep(1500+Math.random()*1000); if(tok!==blinkTok) return;
      drawHero(8); await sleep(1000); if(tok!==blinkTok) return;
      drawHero(4); await sleep(1200); if(tok!==blinkTok) return;
    } else { await sleep(5000); if(tok!==blinkTok) return; }
    await blink(tok);
  }
}
const startBlinks=()=>blinkLoop(++blinkTok);
const stopBlinks=()=>{ blinkTok++; };
function stopTalk(close=true){ if(talkTimer){clearInterval(talkTimer); talkTimer=null;} if(close) drawHero(4); }

// device bitmap
const dc = $('device').getContext('2d');
const cells = [];
DATA.rows.forEach((row,y)=>{ for(let x=0;x<row.length;x++){ const ch=row[x]; if(ch!=='.') cells.push([x,y,DATA.pal[parseInt(ch,16)]]); } });
function drawAll(){ dc.clearRect(0,0,156,68); for(const [x,y,c] of cells){ dc.fillStyle=c; dc.fillRect(x,y,1,1); } }
function revealDevice(ms, id){
  return new Promise(res=>{
    const order = cells.slice();
    for(let i=order.length-1;i>0;i--){ const j=Math.random()*(i+1)|0; [order[i],order[j]]=[order[j],order[i]]; }
    dc.clearRect(0,0,156,68);
    const t0 = performance.now(); let done = 0;
    const step = now => {
      if(id!==run) return res();
      const target = Math.min(order.length, Math.ceil(order.length * Math.min(1,(now-t0)/ms)));
      for(; done<target; done++){ const [x,y,c]=order[done]; dc.fillStyle=c; dc.fillRect(x,y,1,1); }
      done < order.length ? requestAnimationFrame(step) : res();
    };
    requestAnimationFrame(step);
  });
}

async function typeText(id, TEXT){
  const msg = $('msg'); msg.textContent='';
  const span = document.createTextNode(''); const cur = document.createElement('span'); cur.className='cur';
  msg.append(span, cur);
  const talking = !!talkTimer;          // keep the jaw in sync: it closes on every pause in the line
  const chars=[...TEXT];
  for(let k=0;k<chars.length;k++){
    const ch=chars[k];
    if(id!==run) return;
    span.data += ch; sfx.type(ch);
    const end = k===chars.length-1;
    const pause = ch==='\n' ? 340 : (ch==='.'||ch==='!'||ch==='?') ? 280 : ch===',' ? 180 : ch===':' ? 180 : 0;
    if(talking && !talkTimer && !pause && ch.trim()) startTalk();          // mouth opens again on the next letter
    if(talking && (pause || end)) stopTalk();                             // and shuts on every pause / at the end
    if(end) return;
    await sleep(pause || 52);
  }
}

// lab scene: revealed cell by cell on the lab's own 384x215 pixel grid
const lc = $('lab').getContext('2d'); lc.imageSmoothingEnabled = false;
const BLK = 30, BW = Math.ceil(1600/BLK), BH = Math.ceil(900/BLK);
const mask = document.createElement('canvas'); mask.width = 1600; mask.height = 900;
const mc = mask.getContext('2d');
const labImg = new Image(); labImg.src = LAB_SRC;
// left wall monitor: crops of Lab_1..Lab_4 (source px), swapped every 5s
const MON = {x:170, y:425, w:205, h:280}, SC = 1600/2576, SCY = 900/1442;
const monImgs = [1,2,3,4].map(i=>{ const im=new Image(); im.src='assets/monitor_'+i+'.jpg'; return im; });
let monTok=0;
function drawMon(i){ const im=monImgs[i]; if(!im.complete||!im.naturalWidth) return;
  lc.drawImage(im, MON.x*SC, MON.y*SCY, MON.w*SC, MON.h*SCY); }
// 1→2→3→4 one second apart, hold 5s, 4→3→2→1, hold 5s, repeat
async function monitorLoop(tok){
  let i=0, dir=1;
  await sleep(1000);
  while(tok===monTok){
    for(let k=0;k<monImgs.length-1;k++){ i+=dir; drawMon(i); await sleep(1000); if(tok!==monTok) return; }
    await sleep(4000); if(tok!==monTok) return;   // 1s after last swap + 4s = 5s hold
    dir=-dir;
  }
}
// table (Lab_5) every 3s, lamp (Lab_6) blink every 2s — small crops laid over the lab
const SPR = { table:{x:1104,y:736,w:282,h:174}, lamp:{x:1220,y:205,w:65,h:53}, rmon:{x:2056,y:553,w:181,h:146}, tl:{x:1043,y:1003,w:192,h:136}, safe:{x:1985,y:703,w:95,h:157} };
const sprImg = {}; for(const k of ['table_0','table_1','lamp_0','lamp_1','rmon_0','rmon_1','tl_0','tl_1','tl_2','tl_3','safe_1']){ const im=new Image(); im.src='assets/'+k+'.jpg'; sprImg[k]=im; }
function drawSpr(k, f){ const im=sprImg[k+'_'+f], b=SPR[k]; if(!im.complete||!im.naturalWidth) return;
  lc.drawImage(im, b.x*SC, b.y*SCY, b.w*SC, b.h*SCY); }
async function tableLoop(tok){ while(tok===monTok){ await sleep(2000); if(tok!==monTok) return; drawSpr('table',1); await sleep(1000); if(tok!==monTok) return; drawSpr('table',0); } }
async function lampLoop(tok){ while(tok===monTok){ await sleep(1750); if(tok!==monTok) return; drawSpr('lamp',1); await sleep(250); if(tok!==monTok) return; drawSpr('lamp',0); } }
// right monitor (Lab_7): three quick flickers every 4s
async function rmonLoop(tok){ while(tok===monTok){ await sleep(3460); for(let i=0;i<3;i++){ if(tok!==monTok) return; drawSpr('rmon',1); await sleep(90); if(tok!==monTok) return; drawSpr('rmon',0); await sleep(90); } } }
// table lights (Lab_8→9→10) run twice every 5s
async function tlLoop(tok){ while(tok===monTok){ await sleep(3800); for(let r=0;r<2;r++) for(const f of [1,2,3]){ if(tok!==monTok) return; drawSpr('tl',f); await sleep(200); } if(tok!==monTok) return; drawSpr('tl',0); } }
function startMonitor(){ const tok=++monTok; monitorLoop(tok); tableLoop(tok); lampLoop(tok); rmonLoop(tok); tlLoop(tok); }
function stopMonitor(){ monTok++; }
const labReady = new Promise(r => { if (labImg.complete && labImg.naturalWidth) r(); else { labImg.onload = r; labImg.onerror = r; } });
function paintLab(){ lc.globalCompositeOperation='source-over'; lc.clearRect(0,0,1600,900);
  lc.drawImage(mask,0,0); lc.globalCompositeOperation='source-in'; lc.drawImage(labImg,0,0,1600,900); lc.globalCompositeOperation='source-over'; }
async function revealLab(ms, id){
  await labReady; if(id!==run) return;
  const n = BW*BH, order = new Uint32Array(n); for(let i=0;i<n;i++) order[i]=i;
  for(let i=n-1;i>0;i--){ const j=Math.random()*(i+1)|0; const t=order[i]; order[i]=order[j]; order[j]=t; }
  mc.clearRect(0,0,1600,900); mc.fillStyle='#000';
  return new Promise(res=>{ const t0=performance.now(); let done=0;
    const step=now=>{ if(id!==run) return res();
      const target=Math.min(n, Math.ceil(n*Math.min(1,(now-t0)/ms)));
      for(;done<target;done++){ const k=order[done]; mc.fillRect((k%BW)*BLK,((k/BW)|0)*BLK,BLK,BLK); }
      paintLab(); done<n ? requestAnimationFrame(step) : res(); };
    requestAnimationFrame(step); });
}
const spot = $('spot'), spots=[spot, $('spot2'), $('spot3'), $('spot4'), $('spot5'), $('spot6'), $('spot7'), $('spot8'), $('spot9'), $('spot10'), $('spot11'), $('spot12')];
for(const [s,h] of [[spot,'spotHit'],[$('spot2'),'spotHit2'],[$('spot3'),'spotHit3'],[$('spot4'),'spotHit4'],[$('spot5'),'spotHit5'],[$('spot6'),'spotHit6'],[$('spot7'),'spotHit7'],[$('spot8'),'spotHit8'],[$('spot9'),'spotHit9'],[$('spot10'),'spotHit10'],[$('spot11'),'spotHit11'],[$('spot12'),'spotHit12']]){
  $(h).addEventListener('pointerenter', ()=>{ s.classList.add('hover'); sfx.tick(); });
  $(h).addEventListener('pointerleave', ()=>s.classList.remove('hover'));

}

function showYep(k='yep'){ const y=$(k); y.classList.remove('on'); void y.offsetWidth; y.classList.add('on'); }

let phase='intro';
function reset(){
  sfx.ambient(false);
  closeSafe(); safeOpen=false;
  closeDevice(); foundTok++; ['found','foundPic','foundMsg','gotit2','morelink'].forEach(k=>$(k).classList.remove('on'));
  inventory.length=0; foundSet.clear(); renderInv(); slotItem.slot1=slotItem.slot2=null; assembled=false; renderSlots(); for(const k in examSeen) delete examSeen[k]; spots.forEach(s=>s.classList.remove('done'));
  stopTalk(false); stopBlinks(); phase='intro';
  ['dialog','hero','glow','yep','replay','curtain','heroframe','accept','tasknote','gotit','explore','visit','accept2','decline','tasknote2'].forEach(k=>$(k).classList.remove('on')); $('tasknote').classList.remove('complete'); $('tasknote2').classList.remove('complete'); $('task2').classList.remove('on','off'); $('spot10').classList.add('locked'); safeOffered=false;
  $('task').classList.remove('on','off'); $('info').classList.remove('on','off'); for(const k of ['dialog','hero','heroframe']){ const e=$(k); e.style.maskImage=e.style.webkitMaskImage=''; e.style.visibility=''; }
  stopMonitor(); spots.forEach(s=>s.classList.remove('live','hover')); mc.clearRect(0,0,1600,900); lc.clearRect(0,0,1600,900);
  dc.clearRect(0,0,156,68); hc.clearRect(0,0,76,55); $('msg').textContent='';
}

async function play(){
  const id = ++run; reset();
  if(reduce){ drawHero(); drawAll(); ['dialog','hero','glow','yep'].forEach(k=>$(k).classList.add('on'));
    $('hero').style.opacity=1; $('dialog').style.opacity=1; $('dialog').style.transform='none'; $('msg').textContent=TEXT; phase='ask'; return; }
  await sleep(900);  if(id!==run) return;
  $('dialog').classList.add('on'); sfx.pop();
  await sleep(800);  if(id!==run) return;
  drawHero(); $('hero').classList.add('on');
  await sleep(900);  if(id!==run) return;
  $('glow').classList.add('on');
  await revealDevice(800, id); if(id!==run) return;
  await sleep(450);
  startTalk();
  await typeText(id, TEXT); if(id!==run) return stopTalk();
  await sleep(700);  if(id!==run) return stopTalk();
  stopTalk();
  $('yep').classList.add('on');
  phase='ask';
  startBlinks();
}

async function answerYep(){
  if(phase==='final'){ window.open('https://flipper.net/pages/flipper-one','_blank','noopener'); return; }
  if(phase==='ask2') return toLab();
  if(phase!=='ask') return;
  phase='second'; const id=run;
  $('yep').blur(); $('yep').classList.remove('on');
  stopBlinks(); drawHero(4);
  if(reduce){ $('msg').textContent=TEXT2; return toLab(); }
  await sleep(250); if(id!==run) return;
  startTalk();
  await typeText(id, TEXT2); if(id!==run) return stopTalk();
  stopTalk();
  await sleep(1000); if(id!==run) return;   // short pause, then straight into the lab
  return toLab();
}

async function toLab(){
  phase='lab'; const id=run;
  $('yep').blur(); $('yep').classList.remove('on');
  stopBlinks(); drawHero(4);
  $('curtain').classList.add('on'); $('heroframe').classList.add('on'); $('msg').textContent='';
  if(reduce){ sfx.ambient(true); await labReady; mc.fillStyle='#000'; mc.fillRect(0,0,1600,900); paintLab(); $('msg').textContent=FACT[FACT.length-1]; $('dialog').classList.remove('on'); $('task').classList.add('on'); showYep('accept'); phase='task'; return; }
  await sleep(650); if(id!==run) return;
  sfx.ambient(true);
  await revealLab(1100, id); if(id!==run) return;
  startMonitor();
  await sleep(300);
  for(let p=0;p<FACT.length;p++){
    if(id!==run) return stopTalk();
    startTalk();
    await typeText(id, FACT[p]); if(id!==run) return stopTalk();
    stopTalk();
    if(p<FACT.length-1){ const m=document.createElement('span'); m.className='more'; m.textContent='▼'; $('msg').append(m); await sleep(1900); }
  }
  if(id!==run) return;
  startBlinks();
  await sleep(1100); if(id!==run) return;
  stopBlinks(); drawHero(4);
  await Promise.all([dissolveEl('dialog',{x:493,y:633.5,w:1023,h:218},650,id), dissolveEl('heroframe',{x:60,y:557,w:423,h:319},650,id), dissolveEl('hero',{x:84,y:581,w:375,h:271.4},650,id)]); if(id!==run) return;
  await sleep(250); if(id!==run) return;
  $('task').classList.remove('off'); $('task').classList.add('on'); sfx.taskSound();
  await sleep(500); if(id!==run) return;
  showYep('accept'); phase='task';
}

// dialog vanishes in the same 30px blocks as the lab reveal (grid aligned to the stage)
async function dissolveEl(elId, r, ms, id){
  const dl=$(elId);
  const m=document.createElement('canvas'); m.width=Math.ceil(r.w); m.height=Math.ceil(r.h); const c=m.getContext('2d');
  const bx0=Math.floor(r.x/BLK), by0=Math.floor(r.y/BLK), bx1=Math.ceil((r.x+r.w)/BLK), by1=Math.ceil((r.y+r.h)/BLK);
  const cells=[]; for(let by=by0;by<by1;by++) for(let bx=bx0;bx<bx1;bx++) cells.push([bx*BLK-r.x, by*BLK-r.y]);
  for(let i=cells.length-1;i>0;i--){ const j=Math.random()*(i+1)|0; [cells[i],cells[j]]=[cells[j],cells[i]]; }
  c.fillStyle='#fff'; c.fillRect(0,0,m.width,m.height);
  const setMask=()=>{ const u='url('+m.toDataURL()+')'; dl.style.maskImage=u; dl.style.webkitMaskImage=u; };
  dl.style.maskSize=dl.style.webkitMaskSize='100% 100%';
  return new Promise(res=>{ const t0=performance.now(); let done=0;
    const step=now=>{ if(id!==run) return res();
      const target=Math.min(cells.length, Math.ceil(cells.length*Math.min(1,(now-t0)/ms)));
      for(;done<target;done++){ const [x,y]=cells[done]; c.clearRect(x,y,BLK,BLK); }
      setMask(); if(done<cells.length) requestAnimationFrame(step); else { dl.classList.remove('on'); dl.style.visibility='hidden'; res(); } };
    requestAnimationFrame(step); });
}

function acceptTask(){
  if(phase!=='task') return;
  phase='quest';
  const a=$('accept'); a.blur(); a.classList.remove('on');
  $('task').classList.remove('on'); $('task').classList.add('off');
  setTimeout(()=>{ if(phase==='quest'){ $('tasknote').classList.add('on'); spots.forEach(s=>s.classList.add('live')); } }, reduce?0:450);
}

$('replay').addEventListener('click', play);
$('yep').addEventListener('click', answerYep);
$('accept').addEventListener('click', acceptTask);
// "FLIPPER ONE is here" → device close-up with two slot windows
const dc2 = $('device2').getContext('2d');
let devTok=0;
async function openDevice(){
  if(!spot.classList.contains('live')) return;
  const tok=++devTok; spot.classList.remove('hover');
  $('slot1').classList.remove('on'); $('slot2').classList.remove('on');
  dc2.clearRect(0,0,156,68); $('devview').classList.add('on');
  if(reduce){ cells.forEach(([x,y,c])=>{ dc2.fillStyle=c; dc2.fillRect(x,y,1,1); }); $('slot1').classList.add('on'); $('slot2').classList.add('on'); $('lbl1').classList.add('on'); $('lbl2').classList.add('on'); for(let i=0;i<4;i++) $('inv'+i).classList.add('on'); return; }
  const order=cells.slice(); for(let i=order.length-1;i>0;i--){ const j=Math.random()*(i+1)|0; [order[i],order[j]]=[order[j],order[i]]; }
  await new Promise(res=>{ const t0=performance.now(); let done=0;
    const step=now=>{ if(tok!==devTok) return res();
      const target=Math.min(order.length, Math.ceil(order.length*Math.min(1,(now-t0)/600)));
      for(;done<target;done++){ const [x,y,c]=order[done]; dc2.fillStyle=c; dc2.fillRect(x,y,1,1); }
      done<order.length ? requestAnimationFrame(step) : res(); };
    requestAnimationFrame(step); });
  if(tok!==devTok) return;
  await sleep(200); if(tok!==devTok) return; $('slot1').classList.add('on');
  await sleep(150); if(tok!==devTok) return; $('slot2').classList.add('on');
  await sleep(120); if(tok!==devTok) return; $('lbl1').classList.add('on'); $('lbl2').classList.add('on');
  for(let i=0;i<4;i++){ await sleep(110); if(tok!==devTok) return; $('inv'+i).classList.add('on'); }
}
function closeDevice(){ devTok++; clearDevLink(); $('devmsg').classList.remove('on','err'); stopConfetti(); $('devview').classList.remove('on'); ['slot1','slot2','lbl1','lbl2','inv0','inv1','inv2','inv3'].forEach(k=>$(k).classList.remove('on')); }
$('spotHit').addEventListener('click', openDevice);

// ---- assembling Flipper: link inventory items to the CPU / MCU slots ----
const SLOT_NEED={slot1:'linux', slot2:'rp'};
const slotItem={slot1:null, slot2:null};
let dSelInv=-1, dSelSlot=null, devBusy=false, assembled=false;
function renderSlots(){ for(const s of ['slot1','slot2']){ const img=$(s).querySelector('img'), it=slotItem[s];
  $(s).classList.toggle('full', !!it); if(it){ img.src=ITEM_SRC[it]; img.hidden=false; } else { img.hidden=true; img.removeAttribute('src'); } } }
function clearDevLink(){ $('devLink').innerHTML=''; dSelInv=-1; dSelSlot=null; ['slot1','slot2','inv0','inv1','inv2','inv3'].forEach(k=>$(k).classList.remove('sel')); }
function devEdge(el, top){ const r=el.getBoundingClientRect(), s=$('devview').querySelector('.in').getBoundingClientRect(), k=1600/s.width;
  return [(r.left+r.width/2-s.left)*k, ((top?r.top:r.bottom)-s.top)*k + (top?-4:4)]; }
async function devMsg(text, err, ms){ const m=$('devmsg'); $('devmsgText').textContent=text; m.classList.toggle('err',!!err);
  m.classList.remove('on'); void m.offsetWidth; m.classList.add('on'); await sleep(ms); m.classList.remove('on'); }
async function placeChip(i, slot){
  slotItem[slot]=inventory[i]; inventory.splice(i,1); renderInv(); renderSlots(); sfx.snap();
  if(slotItem.slot1 && slotItem.slot2){ assembled=true; setTimeout(()=>sfx.win(), 180); confetti(4000); await devMsg('FLIPPER ONE assembled!', false, reduce?1500:3500); }
}
async function tryAssemble(){
  if(dSelInv<0 || !dSelSlot || devBusy) return;
  devBusy=true; const it=inventory[dSelInv], slot=dSelSlot, cell=$('inv'+dSelInv);
  const [x1,y1]=devEdge(cell,true), [x2,y2]=devEdge($(slot),false);
  $('devLink').innerHTML=`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  if(it===SLOT_NEED[slot]){
    await sleep(reduce?0:350);
    const i=dSelInv; clearDevLink(); await placeChip(i, slot);
  } else {
    sfx.error(); await devMsg('Error!', true, reduce?600:900); clearDevLink();
  }
  devBusy=false;
}
for(let i=0;i<4;i++) $('inv'+i).addEventListener('click', ()=>{ if(justDragged || devBusy || assembled || !inventory[i]) return;
  for(let j=0;j<4;j++) $('inv'+j).classList.toggle('sel', j===i && dSelInv!==i); dSelInv = dSelInv===i ? -1 : i; tryAssemble(); });
for(const s of ['slot1','slot2']) $(s).addEventListener('click', ()=>{ if(devBusy || slotItem[s]) return;
  const was=dSelSlot===s; ['slot1','slot2'].forEach(k=>$(k).classList.remove('sel')); dSelSlot = was ? null : s; if(dSelSlot) $(s).classList.add('sel'); tryAssemble(); });

// pixel confetti (low-res canvas scaled up → chunky pixels)
let confRAF=0;
function stopConfetti(){ cancelAnimationFrame(confRAF); const c=$('confetti').getContext('2d'); c.clearRect(0,0,400,225); }
function confetti(ms){
  if(reduce) return; stopConfetti();
  const c=$('confetti').getContext('2d'), cols=['#fe8200','#ffb347','#ff6a00','#ffd08a','#e85d00'];
  const ps=Array.from({length:170},()=>({x:Math.random()*400, y:-Math.random()*225, vy:0.6+Math.random()*1.2, vx:(Math.random()-.5)*0.6, s:1+(Math.random()*2|0), c:cols[Math.random()*cols.length|0], w:Math.random()*6.28}));
  const t0=performance.now();
  const step=now=>{ const el=now-t0; c.clearRect(0,0,400,225);
    for(const p of ps){ p.y+=p.vy; p.w+=0.1; p.x+=p.vx+Math.sin(p.w)*0.35;
      if(p.y>225 && el<ms) { p.y=-4; p.x=Math.random()*400; }
      c.fillStyle=p.c; c.fillRect(p.x|0, p.y|0, p.s, (Math.sin(p.w*2)>0?p.s:1)); }
    if(el<ms+2500 && ps.some(p=>p.y<=225)) confRAF=requestAnimationFrame(step); else c.clearRect(0,0,400,225); };
  confRAF=requestAnimationFrame(step);
}
// lab objects with a short note + GOT IT
let infoBtn='gotit';
async function openInfo(text, btn='gotit'){
  if(phase!=='quest' || $('info').classList.contains('on')) return;
  spots.forEach(s=>s.classList.remove('live','hover'));
  $('infoText').textContent=text; $('infoText').classList.toggle('small', text.length>95);
  $('info').classList.remove('off'); $('info').classList.add('on');
  infoBtn=btn;
  await sleep(reduce?0:500); if(phase==='quest') showYep(btn);
}
function closeInfo(){
  const g=$(infoBtn); if(!g.classList.contains('on')) return;
  g.blur(); g.classList.remove('on');
  $('info').classList.remove('on'); $('info').classList.add('off');
  if(curFind==='door') $('spot11').classList.add('done');
  if(curFind==='parts') $('spot12').classList.add('done');   // the door is only noted once
  if(infoBtn!=='explore') setTimeout(liveOn, reduce?0:350);
}
$('spotHit3').addEventListener('click', ()=>openInfo('A water cooler - so you don’t have to suffer from thirst.'));
$('gotit').addEventListener('click', closeInfo);
const FINDS={
  docs:{spot:'spot4', note:'A box of papers containing important information.', img:'assets/docs_big.png', icon:'assets/docs_big.png', text:'You found a FLIPPER ONE documentation. Great!'},
  linux:{spot:'spot5', note:'Boxes containing packaged processors.', img:'assets/linux_cpu.png', icon:'assets/linux_cpu.png', text:'You found the Rockchip RK3576 processor for working with Linux. Excellent!'},
  rp:{spot:'spot6', note:'A box containing microchips, electronics, and processors.', img:'assets/rp2350.png', icon:'assets/rp2350.png', text:'You found the Raspberry Pi RP2350 processor for core device control. Great!'},
  busy:{spot:'spot8', btn:'YEP', link:true, img:'assets/busybar.png', icon:'assets/busybar.png', text:'Wow! You found BUSY BAR app! Now your time is under control.'},
  card:{spot:'spot10', stay:true, note:'Electronic equipment, memory cards, and a power supply system. Maybe there’s something useful here?', after:'Electronic equipment, memory cards, and a power supply system. Nothing useful is here.', img:'assets/keycard.png', icon:'assets/keycard.png', text:'Great! You found a key-card. All that remains is to find what it unlocks.'}
};
let curFind=null;
$('spotHit4').addEventListener('click', ()=>{ curFind='docs'; openInfo(FINDS.docs.note, 'explore'); });
$('spotHit5').addEventListener('click', ()=>{ curFind='linux'; openInfo(FINDS.linux.note, 'explore'); });
$('spotHit6').addEventListener('click', ()=>{ curFind='rp'; openInfo(FINDS.rp.note, 'explore'); });
$('spotHit12').addEventListener('click', ()=>{ curFind='parts'; openInfo('Electronic components, metal and materials. You check the contents but find nothing useful here.', 'gotit'); });
$('spotHit11').addEventListener('click', ()=>{ curFind='door'; openInfo('The exit door.\nBut it’s not time to leave the Lab yet! FLIPPER ONE still needs to be assembled.', 'gotit'); });
$('spotHit10').addEventListener('click', ()=>{ curFind='card'; foundSet.has('card') ? openInfo(FINDS.card.after, 'gotit') : openInfo(FINDS.card.note, 'explore'); });
// objects with nothing to take: first look → EXPLORE → result; afterwards one combined note
const EXAM={
  machine:{hit:'spotHit7', note:'The testing machine gazes at you with the flickering of its lights and a cold, metallic sheen.', result:'Nothing useful for you here.', again:'The testing machine gazes at you with the flickering of its lights and a cold, metallic sheen. Nothing useful for you here.'},
  wires:{hit:'spotHit9', note:'Boxes containing wires, microchips, and electronic components.', result:'You didn\'t find anything suitable here.', again:'Boxes containing wires, microchips, and electronic components. Nothing suitable for you here.'}
};
const examSeen={};
for(const k in EXAM) $(EXAM[k].hit).addEventListener('click', ()=>{ curFind=k; examSeen[k] ? openInfo(EXAM[k].again,'gotit') : openInfo(EXAM[k].note,'explore'); });
$('spotHit2').addEventListener('click', ()=>{ curFind='hint'; openInfo('Hover over everything - many objects can be explored.\nAnd remember: dolphins can’t open boxes. You can. Good luck!','gotit'); });
$('spotHit8').addEventListener('click', ()=>{ curFind='safe'; openInfo(safeOpen ? 'The safe is unlocked.' : 'A heavy, locked safe. There’s surely something valuable inside.','explore'); });
$('explore').addEventListener('click', ()=>{ closeInfo();
  if(curFind==='safe'){ setTimeout(openSafe, reduce?0:380); return; }
  if(EXAM[curFind]){ examSeen[curFind]=true; const k=curFind; setTimeout(()=>openInfo(EXAM[k].result,'gotit'), reduce?0:380); }
  else setTimeout(openFound, reduce?0:380); });

// inventory (4 slots); items persist until replay
const inventory=[], foundSet=new Set();   // foundSet: everything ever picked up (items may later leave the inventory)
 const ITEM_SRC={docs:'assets/docs_big.png', linux:'assets/linux_cpu.png', rp:'assets/rp2350.png', card:'assets/keycard.png', busy:'assets/busybar.png'};
function renderInv(fresh){ for(const pre of ['inv','sinv']) for(let i=0;i<4;i++){ const cell=$(pre+i), img=cell.querySelector('img'); const it=inventory[i];
  cell.classList.toggle('has', !!it);
  if(it){ img.src=ITEM_SRC[it]; img.hidden=false; img.classList.toggle('new', it===fresh); } else { img.hidden=true; img.removeAttribute('src'); } } }

// ---- safe close-up: link an inventory item to the lock slot ----
let safeOpen=false, safeTok=0, selInv=-1, selLock=false, safeBusy=false;
const spc=$('safePic').getContext('2d'); const safeImg=new Image(); safeImg.src='assets/safe.png';
async function openSafe(){
  if(phase!=='quest') return; const tok=++safeTok;
  spots.forEach(s=>s.classList.remove('live','hover'));
  clearLink(); renderInv(); $('safeview').classList.add('on'); spc.clearRect(0,0,555,405);
  $('lockslot').classList.toggle('open', safeOpen); $('lockst').textContent = safeOpen ? 'UNLOCKED' : '';
  if(!safeImg.complete) await new Promise(r=>{ safeImg.onload=r; safeImg.onerror=r; });
  const B=30, cells=[]; for(let y=0;y<405;y+=B) for(let x=0;x<555;x+=B) cells.push([x,y]);
  for(let i=cells.length-1;i>0;i--){ const j=Math.random()*(i+1)|0; [cells[i],cells[j]]=[cells[j],cells[i]]; }
  const ms=reduce?0:600, t0=performance.now(); let done=0;
  await new Promise(res=>{ const step=now=>{ if(tok!==safeTok) return res();
    const target=ms?Math.min(cells.length,Math.ceil(cells.length*(now-t0)/ms)):cells.length;
    for(;done<target;done++){ const [x,y]=cells[done]; spc.drawImage(safeImg,x,y,B,B,x,y,B,B); }
    done<cells.length?requestAnimationFrame(step):res(); }; requestAnimationFrame(step); });
  if(tok!==safeTok) return;
  await sleep(reduce?0:200); $('lockslot').classList.add('on');
  for(let i=0;i<4;i++){ await sleep(reduce?0:110); if(tok!==safeTok) return; $('sinv'+i).classList.add('on'); }
}
function closeSafe(){ if(!$('safeview').classList.contains('on')) return;
  const reveal = safeOpen && !foundSet.has('busy'); safeTok++; clearLink(); $('safemsg').classList.remove('on','err');
  $('safeview').classList.remove('on'); ['lockslot','sinv0','sinv1','sinv2','sinv3'].forEach(k=>$(k).classList.remove('on')); safeBusy=false;
  if(reveal){ curFind='busy'; setTimeout(openFound, reduce?0:250); }
  else if(!safeOpen && !safeOffered && phase==='quest'){ safeOffered=true; setTimeout(offerSafeTask, reduce?0:250); }
  else setTimeout(liveOn, reduce?0:200); }
// first failed look at the safe → optional side task
let safeOffered=false;
async function offerSafeTask(){
  if(phase!=='quest') return;
  spots.forEach(s=>s.classList.remove('live','hover'));
  $('task2').classList.remove('off'); $('task2').classList.add('on'); sfx.taskSound();
  await sleep(reduce?0:500); if(phase!=='quest') return;
  showYep('accept2'); await sleep(reduce?0:150); showYep('decline');
}
function answerSafeTask(ok){
  if(!$('accept2').classList.contains('on')) return;
  ['accept2','decline'].forEach(k=>{ $(k).blur(); $(k).classList.remove('on'); });
  $('task2').classList.remove('on'); $('task2').classList.add('off');
  if(ok){ $('spot10').classList.remove('locked');
    const n1=$('tasknote'), n2=$('tasknote2'); n2.style.top=(n1.offsetTop+n1.offsetHeight+10)+'px';
    setTimeout(()=>n2.classList.add('on'), reduce?0:450); }
  setTimeout(liveOn, reduce?0:450);
}
$('accept2').addEventListener('click', ()=>answerSafeTask(true));
$('decline').addEventListener('click', ()=>answerSafeTask(false));
function clearLink(){ $('linkSvg').innerHTML=''; selInv=-1; selLock=false; $('lockslot').classList.remove('sel'); for(let i=0;i<4;i++) $('sinv'+i).classList.remove('sel'); }
function edgeOf(el, top){ const r=el.getBoundingClientRect(), s=$('safeview').querySelector('.in').getBoundingClientRect(), k=1600/s.width;
  return [(r.left+r.width/2-s.left)*k, ((top?r.top:r.bottom)-s.top)*k + (top?-4:4)]; }
function drawLink(a,b){ const [x1,y1]=edgeOf(a,true),[x2,y2]=edgeOf(b,false);
  $('linkSvg').innerHTML=`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`; }
async function safeMsg(text, err, ms){ const m=$('safemsg'); $('safemsgText').textContent=text; m.classList.toggle('err',!!err);
  m.classList.remove('on'); void m.offsetWidth; m.classList.add('on'); await sleep(ms); m.classList.remove('on'); }
async function unlockSafe(i){
  safeOpen=true; drawSpr('safe',1); $('tasknote2').classList.add('complete'); $('lockslot').classList.add('open'); $('lockst').textContent='UNLOCKED';
  inventory.splice(i,1); renderInv(); sfx.snap(); sfx.safe();
  await safeMsg('Safe is unlocked!', false, reduce?1200:2200);
}
async function tryLink(){
  if(selInv<0 || !selLock || safeBusy) return;
  safeBusy=true; const it=inventory[selInv], cell=$('sinv'+selInv);
  drawLink(cell, $('lockslot'));
  if(it==='card'){
    await sleep(reduce?0:350);
    const i=selInv; clearLink(); await unlockSafe(i);
  } else {
    sfx.error(); await safeMsg('Error!', true, reduce?600:900);
    clearLink();
  }
  safeBusy=false;
}
for(let i=0;i<4;i++) $('sinv'+i).addEventListener('click', ()=>{ if(justDragged || safeBusy || !inventory[i] || safeOpen) return;
  for(let j=0;j<4;j++) $('sinv'+j).classList.toggle('sel', j===i && selInv!==i); selInv = selInv===i ? -1 : i; tryLink(); });
$('lockslot').addEventListener('click', ()=>{ if(safeBusy || safeOpen) return; selLock=!selLock; $('lockslot').classList.toggle('sel', selLock); tryLink(); });
$('safeclose').addEventListener('click', closeSafe);

// ---- drag & drop from inventory onto sockets (works alongside click-to-link) ----
let justDragged=false;
function setupDrag(prefix, viewId, sockets, canDrag, onDrop){
  for(let i=0;i<4;i++){ const cell=$(prefix+i);
    cell.addEventListener('pointerdown', e=>{
      if(e.button>0 || !inventory[i] || !canDrag()) return;
      e.preventDefault();
      const inner=$(viewId).querySelector('.in'); let ghost=null, over=null; const sx=e.clientX, sy=e.clientY;
      const toStage=(cx,cy)=>{ const r=inner.getBoundingClientRect(), k=1600/r.width; return [(cx-r.left)*k,(cy-r.top)*k]; };
      const sockAt=(cx,cy)=>{ for(const s of sockets()){ const r=$(s).getBoundingClientRect(); if(cx>=r.left&&cx<=r.right&&cy>=r.top&&cy<=r.bottom) return s; } return null; };
      const move=ev=>{
        if(!ghost){ if(Math.hypot(ev.clientX-sx, ev.clientY-sy)<6) return;
          ghost=document.createElement('img'); ghost.className='dragghost'; ghost.src=ITEM_SRC[inventory[i]]; inner.append(ghost); cell.classList.add('dragging'); }
        const [x,y]=toStage(ev.clientX, ev.clientY); ghost.style.left=x+'px'; ghost.style.top=y+'px';
        const s=sockAt(ev.clientX, ev.clientY); if(s!==over){ if(over) $(over).classList.remove('sel'); over=s; if(over) $(over).classList.add('sel'); }
      };
      const up=ev=>{
        window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
        if(!ghost) return;                       // a plain click: let the click handler do its job
        justDragged=true; setTimeout(()=>justDragged=false, 0);
        ghost.remove(); cell.classList.remove('dragging'); if(over) $(over).classList.remove('sel');
        const s=sockAt(ev.clientX, ev.clientY); if(s) onDrop(i, s);   // wrong socket or empty space: item simply stays in its cell
      };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    });
  }
}
setupDrag('inv', 'devview', ()=>['slot1','slot2'].filter(s=>!slotItem[s]), ()=>!devBusy && !assembled, async (i,s)=>{
  clearDevLink();
  if(inventory[i]===SLOT_NEED[s]){ devBusy=true; await placeChip(i,s); devBusy=false; }
  else { devBusy=true; sfx.error(); await devMsg('Error!', true, reduce?600:900); devBusy=false; }
});
setupDrag('sinv', 'safeview', ()=>safeOpen?[]:['lockslot'], ()=>!safeBusy && !safeOpen, async (i)=>{
  clearLink();
  if(inventory[i]==='card'){ safeBusy=true; await unlockSafe(i); safeBusy=false; }
  else { safeBusy=true; sfx.error(); await safeMsg('Error!', true, reduce?600:900); safeBusy=false; }
});
$('safeback').addEventListener('click', closeSafe);
document.addEventListener('keydown', e=>{ if(e.key==='Escape') closeSafe(); });
function liveOn(){ if(phase==='quest') spots.forEach(s=>s.classList.add('live')); }

// EXPLORE → docs folder revealed in 30px-ish blocks, message, GOT IT
const fpc=$('foundPic').getContext('2d'); const findImg={}; for(const k in FINDS){ const im=new Image(); im.src=FINDS[k].img; findImg[k]=im; }
let foundTok=0;
async function openFound(){
  if(phase!=='quest') return; const tok=++foundTok;
  spots.forEach(s=>s.classList.remove('live','hover'));
  const F=FINDS[curFind], docsImg=findImg[curFind];
  if(!docsImg.complete) await new Promise(r=>{ docsImg.onload=r; docsImg.onerror=r; });
  const W=docsImg.naturalWidth||330, H=docsImg.naturalHeight||430, cv=$('foundPic');
  cv.width=W; cv.height=H; const sc=Math.min(1,900/W,430/H), dw=W*sc, dh=H*sc;
  cv.style.width=dw+'px'; cv.style.height=dh+'px'; cv.style.left=(800-dw/2)+'px'; cv.style.top=(40+(430-dh)/2)+'px';
  $('gotit2').querySelector('span').textContent=F.btn||'GOT IT';
  $('foundText').textContent=F.text;
  $('found').classList.add('on'); fpc.clearRect(0,0,W,H); cv.classList.add('on');
  const B=30, nx=Math.ceil(W/B), ny=Math.ceil(H/B), cells=[]; for(let y=0;y<ny;y++) for(let x=0;x<nx;x++) cells.push([x*B,y*B]);
  for(let i=cells.length-1;i>0;i--){ const j=Math.random()*(i+1)|0; [cells[i],cells[j]]=[cells[j],cells[i]]; }
  const ms=reduce?0:700, t0=performance.now(); let done=0;
  await new Promise(res=>{ const step=now=>{ if(tok!==foundTok) return res();
    const target=ms?Math.min(cells.length,Math.ceil(cells.length*(now-t0)/ms)):cells.length;
    for(;done<target;done++){ const [x,y]=cells[done]; fpc.drawImage(docsImg,x,y,B,B,x,y,B,B); }
    done<cells.length?requestAnimationFrame(step):res(); }; requestAnimationFrame(step); });
  if(tok!==foundTok) return;
  await sleep(reduce?0:250); $('foundMsg').classList.add('on'); sfx.found();
  await sleep(reduce?0:500); if(tok===foundTok){ showYep('gotit2'); if(F.link){ await sleep(reduce?0:250); if(tok===foundTok) $('morelink').classList.add('on'); } }
}
function closeFound(){
  const g=$('gotit2'); if(!g.classList.contains('on')) return;
  g.blur(); g.classList.remove('on'); foundTok++;
  ['found','foundPic','foundMsg','morelink'].forEach(k=>$(k).classList.remove('on'));
  const F=FINDS[curFind]; if(!F.stay) $(F.spot).classList.add('done');   // this spot is used up
  if(!foundSet.has(curFind)){ foundSet.add(curFind); inventory.push(curFind); renderInv(curFind); }
  setTimeout(liveOn, reduce?0:200);
}
$('gotit2').addEventListener('click', closeFound);
function closeDeviceUser(){ const wasOpen=$('devview').classList.contains('on'); closeDevice(); if(wasOpen && assembled && phase==='quest') finale(); }
$('devback').addEventListener('click', closeDeviceUser);
$('devclose').addEventListener('click', closeDeviceUser);

// ---- finale: task done, Flipper thanks you, links out ----
const FIN1="Thanks a lot! Working with\nyou is a pleasure.\nNow I'm ready!";
const FIN2="You can visit my official\nsite to find more info.\nSee ya!";
async function finale(){
  phase='final'; const id=run;
  spots.forEach(s=>s.classList.remove('live','hover'));
  $('tasknote').classList.add('complete');
  for(const k of ['dialog','hero','heroframe']){ const e=$(k); e.style.maskImage=e.style.webkitMaskImage=''; e.style.visibility=''; e.classList.remove('on'); }
  $('msg').textContent=''; drawHero(4);
  if(reduce){ ['heroframe','dialog','hero'].forEach(k=>$(k).classList.add('on')); $('hero').style.opacity=1; $('dialog').style.opacity=1; $('dialog').style.transform='none';
    $('msg').textContent=FIN2; showYep('yep'); $('visit').classList.add('on'); $('replay').classList.add('on'); return; }
  await sleep(700); if(id!==run) return;
  $('heroframe').classList.add('on'); void $('dialog').offsetWidth; $('dialog').classList.add('on'); sfx.pop();
  await sleep(800); if(id!==run) return;
  $('hero').classList.add('on');
  await sleep(700); if(id!==run) return;
  startTalk(); await typeText(id, FIN1); if(id!==run) return stopTalk(); stopTalk();
  const m=document.createElement('span'); m.className='more'; m.textContent='▼'; $('msg').append(m);
  await sleep(1900); if(id!==run) return;
  startTalk(); await typeText(id, FIN2); if(id!==run) return stopTalk(); stopTalk();
  await sleep(500); if(id!==run) return;
  showYep('yep'); $('visit').classList.add('on'); $('replay').classList.add('on');
  startBlinks();
}
document.addEventListener('keydown', e=>{ if(e.key==='Escape' && $('devview').classList.contains('on')) closeDeviceUser(); });
// ---- sound: 8-bit synth via Web Audio + ambient loop for the lab ----
const sfx=(()=>{
  let ctx=null, master=null, muted=false, ambSrc=null, ambGain=null, ambBuf=null, ambWanted=false, kbTimer=null, recTimer=null;
  const bufs={};
  try{ muted = localStorage.getItem('f1-muted')==='1'; }catch(e){}
  function ensure(){
    if(!ctx){ const AC=window.AudioContext||window.webkitAudioContext; if(!AC) return null;
      ctx=new AC(); master=ctx.createGain(); master.gain.value=muted?0:1; master.connect(ctx.destination);
      fetch('assets/ambsci.mp3').then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).then(buf=>{ ambBuf=buf; if(ambWanted) startAmb(); }).catch(()=>{});
      for(const n of ['accept_click','keyboard','recorder']) fetch('assets/'+n+'.mp3').then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).then(buf=>bufs[n]=buf).catch(()=>{}); }
    if(ctx.state==='suspended') ctx.resume();
    return ctx;
  }
  // browsers allow audio only after a user gesture
  ['pointerdown','keydown','touchstart'].forEach(ev=>window.addEventListener(ev, ensure, {passive:true}));
  function tone(freq, dur, {type='square', vol=.06, at=0, slide=0}={}){
    if(!ctx || ctx.state!=='running') return;
    const t=ctx.currentTime+at, o=ctx.createOscillator(), g=ctx.createGain();
    o.type=type; o.frequency.setValueAtTime(freq,t); if(slide) o.frequency.linearRampToValueAtTime(freq+slide,t+dur);
    g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t+dur+.02);
  }
  function sample(name, vol=1){ if(!ctx || ctx.state!=='running' || !bufs[name]) return;
    const s=ctx.createBufferSource(), g=ctx.createGain(); s.buffer=bufs[name]; g.gain.value=vol; s.connect(g); g.connect(master); s.start(); }
  function melody(notes, step, vol){ notes.forEach((n,i)=>{ if(n) tone(n, step*1.6, {vol, at:i*step}); }); }
  function startAmb(){
    if(!ctx || !ambBuf || ambSrc) return;
    ambSrc=ctx.createBufferSource(); ambSrc.buffer=ambBuf; ambSrc.loop=true;
    ambSrc.loopStart=.05; ambSrc.loopEnd=ambBuf.duration-.05;          // skip mp3 padding → gapless loop
    ambGain=ctx.createGain(); ambGain.gain.setValueAtTime(0,ctx.currentTime); ambGain.gain.linearRampToValueAtTime(.4,ctx.currentTime+2.5);
    ambSrc.connect(ambGain); ambGain.connect(master); ambSrc.start(0,.05);
    // lab life: keyboard 15s after the ambient starts, then every 2 min; recorder exactly halfway between
    clearTimeout(kbTimer); clearTimeout(recTimer);
    const kb=()=>{ if(!ambSrc) return; sample('keyboard', .07); kbTimer=setTimeout(kb, 120000); };
    const rec=()=>{ if(!ambSrc) return; sample('recorder', .07); recTimer=setTimeout(rec, 120000); };
    kbTimer=setTimeout(kb, 15000); recTimer=setTimeout(rec, 75000);
  }
  return {
    type(ch){ if(!ch.trim()) return; tone(1050+Math.random()*180, .035, {vol:.035}); },
    taskSound(){ sample('accept_click', 1); },
    snap(){ tone(2200, .018, {vol:.08}); tone(1300, .03, {vol:.06, at:.02, type:'triangle'}); tone(80, .05, {vol:.08, at:0, type:'square'}); },
    found(){ melody([784,988,1175,988,1319,1568], .085, .055); },
    pop(){ tone(1600, .015, {vol:.07}); tone(600, .03, {vol:.06, at:.012, type:'triangle'}); },
    tick(){ tone(1800, .02, {vol:.025, type:'triangle'}); },
    hover(){ tone(700, .025, {vol:.03}); },
    click(){ tone(990, .05, {vol:.06}); tone(1480, .07, {vol:.05, at:.045}); },
    error(){ tone(140, .28, {vol:.07, type:'sawtooth', slide:-40}); },
    safe(){ melody([523,659,784,1047],.09,.06); },
    win(){ const C=523,E=659,G=784,C2=1047,D2=1175,E2=1319,G2=1568;
      melody([G,C2,E2,G2,0,E2,G2,0,C2,D2,E2,D2,C2,G,C2,0,G2,G2,C2*2], .11, .06);
      [262,0,330,0,392,0,523,0,392,0,330,0,262,0,392,0,523].forEach((n,i)=>{ if(n) tone(n,.2,{type:'triangle',vol:.06,at:i*.11}); }); },
    ambient(on){ ambWanted=on;
      if(on){ ensure(); startAmb(); }
      else if(ambSrc){ clearTimeout(kbTimer); clearTimeout(recTimer); const s=ambSrc,g=ambGain; ambSrc=null; try{ g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setValueAtTime(g.gain.value,ctx.currentTime); g.gain.linearRampToValueAtTime(0,ctx.currentTime+.6); s.stop(ctx.currentTime+.7);}catch(e){} } },
    toggle(){ muted=!muted; try{ localStorage.setItem('f1-muted',muted?'1':'0'); }catch(e){} ensure(); if(master) master.gain.value=muted?0:1; return muted; },
    get muted(){ return muted; }
  };
})();
const muteBtn=$('mute'); const paintMute=()=>{ muteBtn.textContent = sfx.muted ? '🔇' : '🔊'; muteBtn.setAttribute('aria-label', sfx.muted?'Sound off':'Sound on'); };
paintMute(); muteBtn.addEventListener('click', ()=>{ sfx.toggle(); paintMute(); });
// buttons: blip on hover, click on press
document.querySelectorAll('.yep, .morelink, .visit, .devclose').forEach(b=>{
  b.addEventListener('pointerenter', ()=>sfx.hover()); b.addEventListener('click', ()=>sfx.click()); });

// start screen: one click unlocks audio, then the intro plays with sound from the very first line
$('startbtn').addEventListener('click', ()=>{ sfx.click(); $('startbtn').classList.add('gone'); play(); });
$('startbtn').addEventListener('pointerenter', ()=>sfx.hover());
}
