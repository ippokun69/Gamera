import * as D from './detection.js?v=18';
import {creerBoxe} from './boxe.js?v=18';

const $=i=>document.getElementById(i);
const cv=$('game'),c=cv.getContext('2d');
let W=0,H=0;
const fit=()=>{const r=Math.min(2,devicePixelRatio||1);W=cv.clientWidth;H=cv.clientHeight;cv.width=W*r;cv.height=H*r;c.setTransform(r,0,0,r,0,0)};
const ro=new ResizeObserver(fit);ro.observe(cv);fit();

/* ---------- état du jeu ---------- */
const G={mode:'menu',input:'key',lane:1,px:1,jumpT:0,crouch:false,crouchT:0,objs:[],deco:[],speed:.38,dist:0,coins:0,lives:3,hurt:0,spawn:1,best:0,t:0,shake:0};
const JUMP=.75;
let viesIllimitees=true;try{viesIllimitees=localStorage.getItem('c3c-vies')!=='3'}catch(e){}
const DECOS=['arbre','arbre','sapin','sapin','buisson','maison','panneau'];
function decoNeuf(d){return{k:DECOS[Math.floor(Math.random()*DECOS.length)],side:Math.random()<.5?-1:1,off:.18+Math.random()*.9,d,teinte:Math.random()}}
G.deco=Array.from({length:14},(_,i)=>decoNeuf(i/14));
const reset=()=>Object.assign(G,{lane:1,px:1,jumpT:0,crouch:false,crouchT:0,objs:[],deco:Array.from({length:14},(_,i)=>decoNeuf(i/14)),speed:.32,dist:0,coins:0,lives:3,hurt:0,spawn:1.2,shake:0,touches:0,jumpBuf:0,ennemis:0,punchT:0,punchCote:1});

/* ---------- sons ---------- */
let ac=null;
const beep=(f,d=.08,type='square',v=.06)=>{try{ac=ac||new AudioContext();const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=f;g.gain.value=v;g.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+d);o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+d)}catch(e){}};

/* ---------- actions ---------- */
const setLane=l=>{l=Math.max(0,Math.min(2,l));if(l!==G.lane){G.lane=l;beep(520,.05,'triangle')}};
const jump=()=>{if(G.mode!=='play')return;if(G.jumpT===0){G.jumpT=JUMP;G.jumpBuf=0;beep(660,.12,'triangle')}else G.jumpBuf=.25};
// Coup de poing : met K.-O. l'ennemi le plus proche dans le couloir du joueur.
const taper=(cote=1)=>{
  if(G.mode!=='play')return;
  G.punchT=.25;G.punchCote=cote;
  let cible=null;for(const o of G.objs)if(o.k==='ennemi'&&!o.ko&&o.lane===G.lane&&o.d<.3&&o.d>-.02&&(!cible||o.d<cible.d))cible=o;
  if(cible){cible.ko=true;cible.koT=0;cible.koCote=cote;G.ennemis++;G.shake=.15;beep(220,.08,'square',.08);setTimeout(()=>beep(440,.08,'square',.06),60)}
  else beep(300,.04,'triangle',.03);
};
const baisser=()=>{if(G.mode!=='play')return;if(G.jumpT>0)G.jumpT=0;G.crouchT=.7};
const air=()=>G.jumpT>.08&&G.jumpT<JUMP-.06;
const low=()=>G.crouch||G.crouchT>0;

// Répartition des obstacles : surtout des blocs à éviter en changeant de couloir (peu fatigant),
// quelques barrières à sauter et barres sous lesquelles se baisser, jamais sur les 3 couloirs à la fois
// sauf, rarement, une barre basse à passer en se baissant.
const POIDS={mur:.45,ennemi:.2,haut:.18,bas:.17};
const tirer=()=>{let r=Math.random();for(const [k,p] of Object.entries(POIDS)){if((r-=p)<0)return k}return'mur'};
let dernierSaut=0;
const spawnRow=()=>{
  const r=Math.random();
  if(r<.35){const l=Math.floor(Math.random()*3);for(let i=0;i<5;i++)G.objs.push({k:'coin',lane:l,d:1+i*.05});return}
  let t=G.dist<30?'mur':tirer();
  if(t==='bas'&&G.dist-dernierSaut<60)t='mur';
  if(t==='bas')dernierSaut=G.dist;
  const lanes=[0,1,2].sort(()=>Math.random()-.5);
  const n=t==='ennemi'?1:t==='mur'?(Math.random()<.55?1:2):t==='bas'?1:(Math.random()<.7?1:(G.dist>80&&Math.random()<.3?3:2));
  for(let i=0;i<n;i++)G.objs.push({k:t,lane:lanes[i],d:1});
  if(Math.random()<.5){const free=lanes.slice(n);if(free.length)for(let i=0;i<3;i++)G.objs.push({k:'coin',lane:free[0],d:1.12+i*.05})}
};

const hit=o=>{
  if(o.k==='coin'){G.coins++;o.gone=true;beep(990,.07,'square',.04);return}
  if(o.k==='ennemi'&&o.ko)return;
  if(o.k==='bas'&&air())return;
  if(o.k==='haut'&&low())return;
  if(G.hurt>0)return;
  G.hurt=1.3;G.shake=.35;G.touches++;beep(140,.3,'sawtooth',.08);
  if(viesIllimitees)return;
  G.lives--;
  if(G.lives<=0)over();
};

const update=dt=>{
  G.t+=dt;
  if(G.mode!=='play')return;
  if(G.jeu==='boxe'){boxe.maj(dt);return}
  const trop=G.input==='cam'&&enfant&&position.loin;
  G.frein=(G.frein??1)+((trop?.25:1)-(G.frein??1))*Math.min(1,dt*6);
  G.speed=Math.min(.85,.32+G.dist*.0009)*G.frein;
  G.dist+=G.speed*dt*12;
  G.px+=(G.lane-G.px)*Math.min(1,dt*20);
  G.jumpT=Math.max(0,G.jumpT-dt);G.crouchT=Math.max(0,G.crouchT-dt);
  if(G.jumpBuf>0){G.jumpBuf=Math.max(0,G.jumpBuf-dt);if(G.jumpT===0&&G.jumpBuf>0)jump()}
  G.hurt=Math.max(0,G.hurt-dt);G.shake=Math.max(0,G.shake-dt);
  G.spawn-=dt*G.frein;
  if(G.spawn<=0){spawnRow();G.spawn=Math.max(.85,1.7-G.dist*.002)}
  for(const o of G.objs){o.d-=G.speed*dt*.55;if(!o.done&&o.d<.035&&o.d>-.03&&o.lane===G.lane){o.done=true;hit(o)}}
  G.punchT=Math.max(0,G.punchT-dt);
  for(const o of G.objs)if(o.ko)o.koT+=dt;
  G.objs=G.objs.filter(o=>o.d>-.12&&!o.gone&&!(o.ko&&o.koT>.8));
  for(const o of G.deco){o.d-=G.speed*dt*.55;if(o.d<-.08)Object.assign(o,decoNeuf(1))}
};

/* ---------- dessin ---------- */
const P=d=>{const s=1/(1+Math.max(d,-.1)*7),s0=1/8,t=(s-s0)/(1-s0),hz=H*.34,by=H*.95;return{y:hz+(by-hz)*t,t}};
const half=t=>W*.04+Math.min(W,H*1.9)*.42*t;
const laneX=(l,t)=>W/2+(l-1)*half(t)*2/3;

const rr=(x,y,w,h,r)=>{c.beginPath();c.roundRect(x,y,w,h,r)};

const drawWorld=()=>{
  const hz=H*.34;
  c.fillStyle='#5BC0EB';c.fillRect(0,0,W,hz+2);
  c.fillStyle='#FFD23F';c.beginPath();c.arc(W*.82,hz*.42,Math.min(W,H)*.07,0,7);c.fill();
  c.fillStyle='#FFFFFF';
  for(const [x,y,s] of [[.15,.25,1],[.45,.15,.8],[.7,.3,.9]]){const cx=((x*W-G.t*12*s)%(W+200)+W+200)%(W+200)-100,u=Math.min(W,H)*.03*s,cy=Math.max(y*hz,Math.max(22,Math.min(W,H)*.06)*2.2+u*1.6);c.beginPath();c.arc(cx,cy,u*1.4,0,7);c.arc(cx+u*1.6,cy+u*.3,u,0,7);c.arc(cx-u*1.5,cy+u*.4,u*.9,0,7);c.fill()}
  c.fillStyle='#55A84F';c.beginPath();c.moveTo(0,hz);for(let x=0;x<=W;x+=W/12)c.lineTo(x,hz-Math.abs(Math.sin(x*.011+1))*H*.05);c.lineTo(W,hz);c.fill();
  c.fillStyle='#7BC950';c.fillRect(0,hz,W,H-hz);
  const a=P(1),b=P(-.1);
  c.fillStyle='#3D3D4E';c.beginPath();c.moveTo(W/2-half(a.t),a.y);c.lineTo(W/2+half(a.t),a.y);c.lineTo(W/2+half(b.t),b.y);c.lineTo(W/2-half(b.t),b.y);c.fill();
  c.fillStyle='#F4F4F8';
  for(const side of[-1,1]){c.beginPath();c.moveTo(W/2+side*half(a.t),a.y);c.lineTo(W/2+side*half(a.t)*1.06,a.y);c.lineTo(W/2+side*half(b.t)*1.06,b.y);c.lineTo(W/2+side*half(b.t),b.y);c.fill()}
  const off=(G.dist*.08)%.16;
  c.fillStyle='rgba(255,255,255,.85)';
  for(let d=1-off;d>-.1;d-=.16){const p1=P(d),p2=P(d-.07);for(const l of[-1/3,1/3]){const w1=half(p1.t)*.03+1,w2=half(p2.t)*.03+1;c.beginPath();c.moveTo(W/2+l*2*half(p1.t)-w1,p1.y);c.lineTo(W/2+l*2*half(p1.t)+w1,p1.y);c.lineTo(W/2+l*2*half(p2.t)+w2,p2.y);c.lineTo(W/2+l*2*half(p2.t)-w2,p2.y);c.fill()}}
};

const unit=t=>Math.min(W,H*1.9)*.085*t;

const drawDeco=o=>{
  const p=P(o.d),u=unit(p.t);if(u<1)return;
  const x=W/2+o.side*(half(p.t)*1.08+u*(1.2+o.off*3)),y=p.y;
  if(x<-u*4||x>W+u*4)return;
  c.fillStyle='rgba(0,0,0,.15)';c.beginPath();c.ellipse(x,y,u*.9,u*.2,0,0,7);c.fill();
  if(o.k==='arbre'){c.fillStyle='#7A5230';c.fillRect(x-u*.14,y-u*1.3,u*.28,u*1.3);c.fillStyle=o.teinte<.5?'#3E9A45':'#57B04C';c.beginPath();c.arc(x,y-u*1.75,u*.75,0,7);c.arc(x-u*.45,y-u*1.4,u*.5,0,7);c.arc(x+u*.45,y-u*1.4,u*.5,0,7);c.fill()}
  else if(o.k==='sapin'){c.fillStyle='#6B4426';c.fillRect(x-u*.1,y-u*.6,u*.2,u*.6);c.fillStyle='#2F7D3B';for(let i=0;i<3;i++){c.beginPath();c.moveTo(x,y-u*(2.6-i*.55));c.lineTo(x-u*(.5+i*.2),y-u*(1.3-i*.25));c.lineTo(x+u*(.5+i*.2),y-u*(1.3-i*.25));c.fill()}}
  else if(o.k==='buisson'){c.fillStyle='#4CA64A';c.beginPath();c.arc(x,y-u*.3,u*.45,0,7);c.arc(x-u*.4,y-u*.2,u*.32,0,7);c.arc(x+u*.4,y-u*.2,u*.32,0,7);c.fill()}
  else if(o.k==='maison'){const w=u*2.2,h=u*1.5;c.fillStyle=['#F7E1C3','#FBD2C4','#DDEBF7'][Math.floor(o.teinte*3)];c.fillRect(x-w/2,y-h,w,h);c.fillStyle='#C84B3A';c.beginPath();c.moveTo(x-w*.6,y-h);c.lineTo(x,y-h-u*1.1);c.lineTo(x+w*.6,y-h);c.fill();c.fillStyle='#5BC0EB';c.fillRect(x-w*.32,y-h*.7,w*.22,h*.28);c.fillRect(x+w*.1,y-h*.7,w*.22,h*.28);c.fillStyle='#7A5230';c.fillRect(x-w*.08,y-h*.45,w*.16,h*.45)}
  else if(o.k==='panneau'){c.fillStyle='#8B95A5';c.fillRect(x-u*.05,y-u*1.6,u*.1,u*1.6);c.fillStyle='#2E86DE';rr(x-u*.6,y-u*2.2,u*1.2,u*.7,u*.12);c.fill();c.fillStyle='#fff';c.fillRect(x-u*.4,y-u*1.9,u*.8,u*.1)}
};

const drawObj=o=>{
  const p=P(o.d),x=laneX(o.lane,p.t),y=p.y,u=unit(p.t);
  if(u<1)return;
  c.fillStyle='rgba(0,0,0,.18)';c.beginPath();c.ellipse(x,y,u*.9,u*.18,0,0,7);c.fill();
  if(o.k==='coin'){const b=y-u*.9-Math.sin(G.t*6+o.d*20)*u*.12;c.fillStyle='#E0A800';c.beginPath();c.ellipse(x,b,u*.42,u*.42,0,0,7);c.fill();c.fillStyle='#FFD23F';c.beginPath();c.ellipse(x,b,u*.32,u*.32,0,0,7);c.fill();return}
  if(o.k==='bas'){const w=u*1.7,h=u*.55;c.fillStyle='#EE4266';rr(x-w/2,y-h,w,h,u*.12);c.fill();c.fillStyle='#fff';for(let i=0;i<4;i++){c.beginPath();c.moveTo(x-w/2+w*(i/4)+u*.1,y-h);c.lineTo(x-w/2+w*(i/4)+u*.3,y-h);c.lineTo(x-w/2+w*(i/4)+u*.1,y);c.lineTo(x-w/2+w*(i/4)-u*.1,y);c.fill()}return}
  if(o.k==='haut'){const w=u*1.9,top=y-u*1.9;c.fillStyle='#1B2A41';c.fillRect(x-w/2,top,u*.14,u*1.9);c.fillRect(x+w/2-u*.14,top,u*.14,u*1.9);c.fillStyle='#2EC4B6';rr(x-w/2-u*.05,top,w+u*.1,u*.42,u*.12);c.fill();c.fillStyle='#fff';c.fillRect(x-w*.3,top+u*.15,w*.6,u*.1);return}
  if(o.k==='ennemi'){
    let ex=x,ey=y,a=0,al=1;
    if(o.ko){ex+=o.koCote*u*o.koT*7;ey-=u*o.koT*6-u*o.koT*o.koT*4;a=o.koT*9*o.koCote;al=Math.max(0,1-o.koT/.8)}
    c.save();c.globalAlpha=al;c.translate(ex,ey-u*.9);c.rotate(a);
    const b=Math.sin(G.t*8+o.lane)*u*.06;
    c.fillStyle='#8E5CE6';c.beginPath();c.moveTo(-u*.35,-u*.7+b);c.lineTo(-u*.2,-u*1.05+b);c.lineTo(-u*.05,-u*.72+b);c.fill();c.beginPath();c.moveTo(u*.35,-u*.7+b);c.lineTo(u*.2,-u*1.05+b);c.lineTo(u*.05,-u*.72+b);c.fill();
    c.beginPath();c.ellipse(0,b,u*.72,u*.82,0,0,7);c.fill();
    c.fillStyle='#fff';c.beginPath();c.arc(-u*.26,-u*.18+b,u*.17,0,7);c.arc(u*.26,-u*.18+b,u*.17,0,7);c.fill();
    c.fillStyle='#1B2A41';c.beginPath();c.arc(-u*.23,-u*.14+b,u*.08,0,7);c.arc(u*.23,-u*.14+b,u*.08,0,7);c.fill();
    c.strokeStyle='#1B2A41';c.lineWidth=Math.max(1,u*.07);c.lineCap='round';c.beginPath();c.moveTo(-u*.45,-u*.42+b);c.lineTo(-u*.12,-u*.32+b);c.moveTo(u*.45,-u*.42+b);c.lineTo(u*.12,-u*.32+b);c.stroke();
    c.fillStyle='#1B2A41';rr(-u*.3,u*.2+b,u*.6,u*.2,u*.08);c.fill();c.fillStyle='#fff';c.fillRect(-u*.2,u*.2+b,u*.12,u*.09);c.fillRect(u*.08,u*.2+b,u*.12,u*.09);
    if(o.ko){c.fillStyle='#FFD23F';c.font=`800 ${u*.6}px 'Baloo 2',sans-serif`;c.textAlign='center';c.fillText('POW !',0,-u*1.3);c.textAlign='left'}
    c.restore();return}
  if(o.k==='mur'){const w=u*1.75,h=u*2.3;c.fillStyle='#F9A03F';rr(x-w/2,y-h,w,h,u*.25);c.fill();c.fillStyle='#FFE3B8';rr(x-w*.36,y-h*.82,w*.72,h*.32,u*.12);c.fill();c.fillStyle='#1B2A41';c.beginPath();c.arc(x-w*.25,y-h*.12,u*.12,0,7);c.arc(x+w*.25,y-h*.12,u*.12,0,7);c.fill()}
};

const drawPlayer=()=>{
  const p=P(0),x=W/2+(G.px-1)*half(p.t)*2/3,u=unit(p.t)*1.05;
  const jh=G.jumpT>0?Math.sin(Math.PI*(1-G.jumpT/JUMP))*u*1.6:0;
  const sq=low()?.58:1,run=G.mode==='play'&&!G.jumpT?Math.sin(G.t*14):0;
  const by=p.y-u*.15-jh;
  if(G.hurt>0&&Math.floor(G.t*12)%2)return;
  c.fillStyle='rgba(0,0,0,.22)';c.beginPath();c.ellipse(x,p.y-u*.12,u*.7*(1-jh/(u*4)),u*.14,0,0,7);c.fill();
  c.fillStyle='#1B2A41';
  c.fillRect(x-u*.32,by-u*.5*sq+run*u*.08,u*.22,u*.5*sq);c.fillRect(x+u*.1,by-u*.5*sq-run*u*.08,u*.22,u*.5*sq);
  const bh=u*1.25*sq,bt=by-u*.45*sq-bh;
  c.fillStyle='#2EC4B6';rr(x-u*.62,bt+bh*.2,u*.3,bh*.55,u*.1);c.fill();
  c.fillStyle='#FF8C42';rr(x-u*.48,bt,u*.96,bh,u*.46);c.fill();
  c.fillStyle='#FFF1E0';rr(x-u*.28,bt+bh*.45,u*.56,bh*.45,u*.26);c.fill();
  c.fillStyle='#fff';c.beginPath();c.arc(x-u*.17,bt+bh*.25,u*.14,0,7);c.arc(x+u*.17,bt+bh*.25,u*.14,0,7);c.fill();
  c.fillStyle='#1B2A41';c.beginPath();c.arc(x-u*.15,bt+bh*.26,u*.07,0,7);c.arc(x+u*.19,bt+bh*.26,u*.07,0,7);c.fill();
  c.fillStyle='#EE4266';rr(x-u*.5,bt-u*.02,u*1,u*.16,u*.08);c.fill();
  if(G.punchT>0){const k=Math.sin(Math.PI*G.punchT/.25),sx=x+G.punchCote*u*(.5+k*.6),sy=bt+bh*.45-k*u*.35;c.strokeStyle='#FF8C42';c.lineWidth=u*.2;c.lineCap='round';c.beginPath();c.moveTo(x+G.punchCote*u*.4,bt+bh*.55);c.lineTo(sx,sy);c.stroke();c.fillStyle='#fff';c.beginPath();c.arc(sx,sy,u*.2,0,7);c.fill();c.strokeStyle='#1B2A41';c.lineWidth=u*.04;c.stroke()}
};

const heart=(x,y,s,on)=>{c.fillStyle=on?'#EE4266':'rgba(255,255,255,.55)';c.beginPath();c.moveTo(x,y+s*.3);c.bezierCurveTo(x,y,x-s*.5,y,x-s*.5,y+s*.3);c.bezierCurveTo(x-s*.5,y+s*.6,x,y+s*.8,x,y+s);c.bezierCurveTo(x,y+s*.8,x+s*.5,y+s*.6,x+s*.5,y+s*.3);c.bezierCurveTo(x+s*.5,y,x,y,x,y+s*.3);c.fill()};

const drawHud=()=>{
  if(G.mode!=='play'&&G.mode!=='pause')return;
  const s=Math.max(22,Math.min(W,H)*.06);
  c.font=`800 ${s}px 'Baloo 2',sans-serif`;c.textBaseline='top';
  c.fillStyle='rgba(27,42,65,.82)';rr(12,12,s*6.4,s*1.4,s*.5);c.fill();c.fillStyle='rgba(27,42,65,.82)';rr(W-24-s*2.6,10,s*2.6+12,s*1.4,s*.5);c.fill();
  c.fillStyle='#fff';c.fillText(`${Math.floor(G.dist)} m`,s*.6,12+s*.18);
  c.fillStyle='#FFD23F';c.beginPath();c.arc(s*4.3,12+s*.7,s*.36,0,7);c.fill();c.fillStyle='#fff';c.fillText(`${G.coins}`,s*4.85,12+s*.18);
  if(viesIllimitees){heart(W-24-s*.6,18,s*.9,true);c.fillStyle='#fff';c.textAlign='right';c.fillText('∞',W-24-s*1.3,12+s*.18);c.textAlign='left'}
  else for(let i=0;i<3;i++)heart(W-24-s*.6-i*s*1.1,18,s*.9,i<G.lives);
};

const draw=()=>{
  if(G.jeu==='boxe'){boxe.dessin(G.mode!=='menu'&&G.mode!=='labo');return}
  c.save();
  if(G.shake>0)c.translate((Math.random()-.5)*14*G.shake,(Math.random()-.5)*14*G.shake);
  drawWorld();
  for(const o of [...G.deco].sort((a,b)=>b.d-a.d))if(o.d>-.05)drawDeco(o);
  const list=[...G.objs].sort((a,b)=>b.d-a.d);
  for(const o of list)if(o.d>0)drawObj(o);
  drawPlayer();
  drawPosition();
  for(const o of list)if(o.d<=0)drawObj(o);
  c.restore();
  drawHud();
};

const boxe=creerBoxe({c,taille:()=>[W,H],beep,estEnfant:()=>enfant,fin:()=>over()});
G.jeu='course';try{if(localStorage.getItem('c3c-jeu')==='boxe')G.jeu='boxe'}catch(e){}
let last=performance.now();
// Mode enfant : réglette « où je suis » en bas, et grande flèche quand il faut revenir.
const drawPosition=()=>{
  if(!enfant||G.input!=='cam'||(G.mode!=='play'&&G.mode!=='pause'))return;
  const w=Math.min(W*.42,H*.75),h=Math.max(14,H*.034),x0=W/2-w/2,y=H-h-Math.max(6,H*.012),z=w/3;
  for(let i=0;i<3;i++){c.fillStyle=i===G.lane?'#FFD23F':'rgba(27,42,65,.75)';rr(x0+i*z+2,y,z-4,h,h/2);c.fill()}
  const o=Math.max(-LOIN,Math.min(LOIN,position.off)),a=Math.abs(o);
  const px=W/2+Math.sign(o)*(a<1?a*z/2:z/2+(a-1)/(LOIN-1)*z);
  c.fillStyle='#fff';c.strokeStyle=position.loin?'#EE4266':'#1B2A41';c.lineWidth=h*.18;c.beginPath();c.arc(px,y+h/2,h*.62,0,7);c.fill();c.stroke();
  if(!position.loin)return;
  const s=Math.min(W,H)*.1,sens=-position.loin,cx=W/2,cy=H*.3+Math.sin(performance.now()/120)*s*.06;
  c.font=`800 ${s*.62}px 'Baloo 2',sans-serif`;c.textAlign='center';c.textBaseline='middle';
  const t='Reviens au milieu !',tw=c.measureText(t).width;
  c.fillStyle='#EE4266';rr(cx-tw/2-s*1.7,cy-s*.75,tw+s*3.4,s*1.5,s*.75);c.fill();
  c.fillStyle='#fff';c.fillText(t,cx,cy);
  const fx=cx+sens*(tw/2+s*.85);
  c.beginPath();c.moveTo(fx+sens*s*.45,cy);c.lineTo(fx-sens*s*.25,cy-s*.45);c.lineTo(fx-sens*s*.25,cy+s*.45);c.fill();
  c.textAlign='left';c.textBaseline='top';
};
const loop=now=>{const dt=Math.min(.05,(now-last)/1000);last=now;update(dt);draw();document.body.classList.toggle('joue',G.mode==='play'||G.mode==='pause');requestAnimationFrame(loop)};
requestAnimationFrame(loop);

/* ---------- écrans ---------- */
const ov=$('ov'),menu=$('menu'),msg=$('msg'),end=$('end');
const screen=n=>{ov.hidden=n==='none';menu.hidden=n!=='menu';msg.hidden=n!=='msg';end.hidden=n!=='end'};
const say=(a,b='')=>{screen('msg');$('mBig').textContent=a;$('mSub').textContent=b};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const countdown=async(text,sub,n)=>{for(let i=n;i>0;i--){say(`${text} ${i}`,sub);beep(440,.08,'triangle');await sleep(1000)}};

const play=async()=>{document.activeElement?.blur?.();reset();boxe.reset();await countdown('Prêt ?',G.jeu==='boxe'?(G.input==='cam'?'Lève les poings devant toi':PC?'A et Z : tête · Q et S : corps':'Touche les cibles'):G.input==='cam'?'Reste au centre, debout':(matchMedia('(pointer:coarse)').matches?'Glisse le doigt : gauche, droite, haut, bas':'Flèches pour jouer · Échap pour la pause'),3);beep(880,.2,'triangle');screen('none');G.mode='play'};
const over=()=>{
  if(G.jeu==='boxe'){
    G.mode='over';const b=boxe.B;let r=0;try{r=+localStorage.getItem('c3c-record-boxe')||0;if(b.score>r)localStorage.setItem('c3c-record-boxe',b.score)}catch(e){}
    beep(880,.3,'triangle');$('eT').textContent=b.score>r&&b.score>0?'Nouveau record !':'Fin du combat !';
    $('eS').textContent=`${b.score} points · ${b.kos} K.-O. · ${b.reussis} coup${b.reussis>1?'s':''} réussi${b.reussis>1?'s':''} · ${b.rates} cible${b.rates>1?'s':''} ratée${b.rates>1?'s':''} · meilleure série : ${b.meilleure} · record : ${Math.max(r,b.score)} points`;
    screen('end');$('bRecal').hidden=G.input!=='cam';return;
  }
  G.mode='over';G.best=Math.max(G.best,Math.floor(G.dist));try{localStorage.setItem('c3c-record',G.best)}catch(e){}$('eT').textContent=Math.floor(G.dist)>=G.best?'Nouveau record !':'Bien couru !';$('eS').textContent=`${Math.floor(G.dist)} m parcourus · ${G.coins} pièces · ${G.ennemis} ennemi${G.ennemis>1?'s':''} tapé${G.ennemis>1?'s':''}${viesIllimitees?` · ${G.touches} obstacle${G.touches>1?'s':''} touché${G.touches>1?'s':''}`:''} · record : ${G.best} m`;screen('end');$('bRecal').hidden=G.input!=='cam'};

/* ---------- clavier (test) ---------- */
const pause=()=>{if(G.mode==='play'){G.mode='pausePC';$('pause').hidden=false}else if(G.mode==='pausePC'){G.mode='play';$('pause').hidden=true}};
addEventListener('keydown',e=>{
  const k=e.key.toLowerCase();
  if(G.mode==='play'&&document.activeElement&&document.activeElement!==document.body)document.activeElement.blur();
  if(e.repeat&&G.mode==='play'&&e.key!=='ArrowDown')return;
  if(k==='f'){$('bFs').click();return}
  if(k==='d'){$('bDbg').click();return}
  if(k==='escape'&&G.mode==='labo'){$('bLaboFin').click();return}
  if(k==='escape'||k==='p'){if(G.mode==='play'||G.mode==='pausePC'){pause();e.preventDefault()}else if(G.mode==='over'){$('bMenu').click()}return}
  if(k==='enter'){if(G.mode==='menu'&&!menu.hidden){$('bCam').click();e.preventDefault()}else if(G.mode==='over'){$('bAgain').click();e.preventDefault()}return}
  if(G.mode!=='play')return;
  if(G.jeu==='boxe'){const t={a:[-1,true],z:[1,true],q:[-1,false],s:[1,false]}[k];if(t){boxe.coup(...t);e.preventDefault()}return}
  if(e.key==='ArrowLeft')setLane(G.lane-1);
  else if(e.key==='ArrowRight')setLane(G.lane+1);
  else if(e.key==='ArrowUp'||e.key===' ')jump();
  else if(e.key==='ArrowDown')baisser();
  else if(k==='x'||k==='w'||k==='c')taper(k==='w'?-1:1);
  else return;
  e.preventDefault();
});
$('bReprendre').addEventListener('click',pause);
$('bPause').addEventListener('click',()=>{if(G.mode==='play')pause()});
$('bQuitter').addEventListener('click',()=>{$('pause').hidden=true;over()});

/* ---------- glisser du doigt (test sur téléphone) ---------- */
let doigt=null;
cv.addEventListener('pointerdown',e=>{doigt={x:e.clientX,y:e.clientY}});
cv.addEventListener('pointerup',e=>{
  if(!doigt||G.mode!=='play'){doigt=null;return}
  const dx=e.clientX-doigt.x,dy=e.clientY-doigt.y;doigt=null;
  if(G.jeu==='boxe'){boxe.coup(e.clientX<innerWidth/2?-1:1,e.clientY<innerHeight*.5);return}
  if(Math.max(Math.abs(dx),Math.abs(dy))<30){taper(e.clientX<innerWidth/2?-1:1);return}
  if(Math.abs(dx)>Math.abs(dy))setLane(G.lane+(dx>0?1:-1));
  else if(dy<0)jump();else baisser();
});
cv.addEventListener('pointercancel',()=>{doigt=null});
const PC=matchMedia('(pointer:fine)').matches;
if(!PC)$('bKey').textContent='Tester en glissant le doigt';
else{$('bKey').textContent='Jouer au clavier';$('bFs').textContent='Plein écran (F)';$('bDbg').textContent='Voir la détection (D)';$('bCam').textContent='Jouer avec la webcam (Entrée)'}

/* ---------- caméra + MediaPipe ---------- */
const V=$('cam'),dbg=$('dbg'),dx=dbg.getContext('2d');
let camOn=false,base=null,lane=1,lost=0,prevRise=0,lissage=null,iaPrete=false,derniere=0,derniereImage=-1,imgs=0,fps=0,tFps=0,eyPrec=null,ref=null,verrou=0,nouvelleImage=false,voie=1;
const mains={G:null,D:null};
const extension=(m,e,c_,w)=>{if(!m)return 0;const d=(a,b)=>Math.hypot(m[a].x-m[b].x,m[a].y-m[b].y,m[a].z-m[b].z);return d(e,w)/Math.max(.01,d(e,c_)+d(c_,w))};let dernierePose=null;
// Mode enfant : gestes parasites filtrés, centre fixe, et le jeu ralentit si le joueur s'éloigne trop sur le côté.
let enfant=false;try{enfant=localStorage.getItem('c3c-joueur')==='enfant'}catch(e){}
let voieVue=1,tVoie=0,tLoin=0;
// Hystérésis : il faut un geste franc pour ENTRER dans un état, et revenir nettement pour en SORTIR.
// Entre les deux seuils, rien ne change. Valeurs en hauteurs de torse, tenue en secondes.
const SEUILS={
  adulte:{couloir:.34,retour:.15,tenue:.05,saut:.14,finSaut:.05,vitesse:1.8,riseVite:.07,bas:.36,finBas:.18},
  enfant:{couloir:.55,retour:.24,tenue:.1,saut:.2,finSaut:.07,vitesse:2.2,riseVite:.1,bas:.42,finBas:.2},
};
let enBas=false,tEtat=0;
const LOIN=3.3; // au-delà de 3,3 fois le seuil de changement de couloir, on est « trop loin »
const position={off:0,loin:0};
let modeCouloir='position';try{if(localStorage.getItem('c3c-couloir')==='pas')modeCouloir='pas'}catch(e){}
const rvfc='requestVideoFrameCallback' in HTMLVideoElement.prototype;
const surImage=()=>{nouvelleImage=true;V.requestVideoFrameCallback(surImage)};

const lisser=p=>{const h=p.hanches;if(!lissage){lissage={ex:p.epaules.x,ey:p.epaules.y,el:p.epaules.l,hy:h?h.y:null};return lissage}const a=enfant?.55:.8;lissage.ex+=(p.epaules.x-lissage.ex)*a;lissage.ey+=(p.epaules.y-lissage.ey)*a;lissage.el+=(p.epaules.l-lissage.el)*a;lissage.hy=h?(lissage.hy==null?h.y:lissage.hy+(h.y-lissage.hy)*a):null;return lissage};

const OS=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]];
const dessinerSquelette=p=>{
  if(dbg.hidden)return;
  dx.fillStyle='#1B2A41';dx.fillRect(0,0,dbg.width,dbg.height);
  if(!p)return;
  dx.strokeStyle='#7BC950';dx.lineWidth=3;dx.lineCap='round';
  for(const [a,b] of OS){const A=p.points[a],B=p.points[b];if(A.v<.4||B.v<.4)continue;dx.beginPath();dx.moveTo(A.x*dbg.width,A.y*dbg.height);dx.lineTo(B.x*dbg.width,B.y*dbg.height);dx.stroke()}
  dx.fillStyle='#FFD23F';dx.beginPath();dx.arc(p.nez.x*dbg.width,p.nez.y*dbg.height,6,0,7);dx.fill();
  if(ref){dx.strokeStyle='rgba(255,255,255,.6)';dx.lineWidth=1;dx.setLineDash([4,4]);dx.beginPath();dx.moveTo(ref.ex*dbg.width,0);dx.lineTo(ref.ex*dbg.width,dbg.height);dx.stroke();dx.setLineDash([])}
};

const tick=()=>{
  requestAnimationFrame(tick);
  if(!camOn||!iaPrete)return;
  const now=performance.now();
  if(rvfc){if(!nouvelleImage)return;nouvelleImage=false}else{if(V.currentTime===derniereImage)return;derniereImage=V.currentTime}const dtc=Math.max(.016,(now-derniere)/1000);derniere=now;imgs++;if(now-tFps>1000){fps=imgs;imgs=0;tFps=now}
  let p=null;try{p=D.lirePose(V)}catch(e){}
  dessinerSquelette(p);dernierePose=p;
  $('etat').textContent=`IA : ${D.mode||'…'} · caméra : ${V.videoWidth}×${V.videoHeight} · corps : ${p?'vu':'pas vu'} · ${fps} img/s`;
  if(!p){lissage=null;if(base&&G.mode==='play'){lost+=1/30;if(lost>1){G.mode='pause';say('Je ne te vois plus','Reviens devant l’écran : épaules et tête visibles')}}return}
  lost=0;
  if(G.mode==='pause'){G.mode='play';screen('none')}
  const s=lisser(p);
  const jeu=G.mode==='play'&&G.jeu==='course', combat=G.mode==='play'&&G.jeu==='boxe', labo=G.mode==='labo';
  if(base&&ref&&!jeu&&!labo&&!combat){if(modeCouloir==='pas'&&!enfant)ref.ex=s.ex;else ref.ex=base.ex;ref.ey=s.ey;voieVue=1;tVoie=0;tLoin=0;enBas=false;tEtat=0;position.off=0;position.loin=0;eyPrec=null;prevRise=false;voie=1}
  if(!base||!ref||(!jeu&&!labo&&!combat))return;
  const echelle=Math.min(2.5,Math.max(.4,s.el/base.el));
  const torse=base.torse*echelle;
  const off=s.ex-ref.ex, S=enfant?SEUILS.enfant:SEUILS.adulte;
  if(modeCouloir==='pas'&&!enfant){
    // Mode « pas » : le repère suit le joueur ; on change de couloir avec un pas rapide.
    const seuil=Math.max(.04,torse*.3);
    verrou=Math.max(0,verrou-dtc);
    if(!verrou&&Math.abs(off)>seuil){voie=Math.max(0,Math.min(2,voie+(off>0?1:-1)));ref.ex=s.ex;verrou=.25}
    else ref.ex+=(s.ex-ref.ex)*Math.min(1,dtc/3);
  }else{
    // Mode « position » (par défaut) : gauche, centre ou droite selon où on se tient.
    // Seule petite correction : quand on reste dans le couloir du milieu, le centre se recale très lentement (environ 10 s).
    const seuil=Math.max(.05,torse*S.couloir), retour=seuil*S.retour/S.couloir;
    let l=voie;
    if(l===1){if(off>seuil)l=2;else if(off<-seuil)l=0}
    else if(l===2){if(off<retour)l=off<-seuil?0:1}
    else{if(off>-retour)l=off>seuil?2:1}
    // Il faut rester un court instant dans le nouveau couloir : un simple gigotement ne compte pas.
    if(l!==voieVue){voieVue=l;tVoie=0}else tVoie+=dtc;
    if(l!==voie&&tVoie>=S.tenue)voie=l;
    if(enfant){
      const bord=s.ex<.1?-1:s.ex>.9?1:0;
      const dehors=Math.abs(off)>seuil*(position.loin?LOIN*.8:LOIN)?Math.sign(off):bord;
      tLoin=dehors?tLoin+dtc:0;
      position.loin=tLoin>.25||(position.loin&&dehors)?dehors:0;position.off=off/seuil;
    }
    // En mode enfant le centre ne bouge jamais : les repères au sol restent justes.
    if(!enfant&&voie===1&&Math.abs(off)<retour)ref.ex+=(s.ex-ref.ex)*Math.min(1,dtc/10);
  }
  if(jeu)setLane(voie);
  const rise=(ref.ey-s.ey)/torse;
  // Saut : épaules déjà montées, ou qui montent vite (détection plus précoce).
  const vit=eyPrec==null?0:(eyPrec-s.ey)/torse/dtc; eyPrec=s.ey;
  const enSaut=prevRise?rise>S.finSaut:rise>S.saut||(vit>S.vitesse&&rise>S.riseVite);
  const saut=enSaut&&!prevRise;
  const accroupi=-rise>(enBas?S.finBas:S.bas);
  tEtat=(enSaut&&prevRise)||(accroupi&&enBas)?tEtat+dtc:0;enBas=accroupi;prevRise=enSaut;
  if(jeu){if(saut)jump();G.crouch=accroupi}
  if((!enSaut&&!accroupi&&G.jumpT===0)||tEtat>2.5)ref.ey+=(s.ey-ref.ey)*Math.min(1,dtc/1.2); // au-delà de 2,5 s, la hauteur se recale pour ne pas rester bloqué
  // Bras : coups de poing (poignet qui part vite en s'éloignant de l'épaule), mains levées, buste penché.
  const P_=p.points, nez=P_[0], gestes={voie,saut,accroupi};
  for(const [cote,iw,ie,ic] of [[-1,15,11,13],[1,16,12,14]]){
    const w=P_[iw],e=P_[ie],nom=cote<0?'G':'D';
    if(w.v<.4){mains[nom]=null;continue}
    // dist : bras vu à plat. ext : bras tendu en 3D (1 = tendu), indispensable pour un coup droit vers la caméra.
    const dist=Math.hypot(w.x-e.x,w.y-e.y)/torse, haut=(w.y-e.y)/torse, ext=extension(p.monde,ie,ic,iw);
    const m=mains[nom]||(mains[nom]={histo:[],arme:true,dernier:0,pic:0,picExt:0,attente:0});
    const h=m.histo;while(h.length&&now-h[0].t>250)h.shift();
    const minExt=Math.min(ext,...h.map(q=>q.ext)),avant=h[h.length-1];
    const v=avant?Math.hypot(w.x-avant.x,w.y-avant.y)/torse/Math.max(.016,(now-avant.t)/1000):0;
    // Bras le long du corps ou main levée au ciel : ce n'est pas un coup.
    const zone=haut<.75&&haut>-.7;
    const aPlat=avant&&v>3.2&&dist>avant.dist+.02&&dist>.55, droit=ext>.8&&ext-minExt>.16;
    let coup=false;
    if(m.arme){if(zone&&(aPlat||droit)&&now-m.dernier>250){coup=true;m.arme=false;m.dernier=now;m.pic=dist;m.picExt=ext;m.attente=now}}
    else{
      // Hystérésis : il faut ramener le bras avant que le coup suivant compte.
      m.pic=Math.max(m.pic,dist);m.picExt=Math.max(m.picExt,ext);
      if(now-m.dernier>150&&(dist<m.pic-.15||ext<m.picExt-.13))m.arme=true;
    }
    h.push({t:now,x:w.x,y:w.y,dist,ext,haut});
    gestes['main'+nom]=w.y<nez.y-.03;
    if(coup&&jeu)taper(cote);
    // Tête ou corps : on attend un court instant que le poing soit arrivé pour lire sa hauteur.
    if(m.attente&&now-m.attente>=90){
      const tete=haut<.28, il=h.find(q=>now-q.t<=100)||h[0], glisse=Math.abs(haut-il.haut);m.attente=0;
      // Un bras qui descend ou une main qui monte continue sa course de haut en bas : on l'ignore.
      if(zone&&glisse<.3){
        gestes['coup'+nom+(tete?'t':'c')]=true;
        if(combat)boxe.coup(cote,tete);
      }
    }
  }
  gestes.deuxBras=gestes.mainG&&gestes.mainD;
  const eg=P_[11],ed=P_[12],angle=Math.atan2(ed.y-eg.y,ed.x-eg.x)*180/Math.PI;
  gestes.pencheG=angle>14;gestes.pencheD=angle<-14;
  if(labo)majLabo(gestes);
};
requestAnimationFrame(tick);

const calibrer=async()=>{
  G.mode='calib';base=null;ref=null;G.objs=[];
  say('Mets-toi au centre','Debout, en face du téléphone, à 2 ou 3 mètres');
  let vu=0;for(let i=0;i<60&&vu<20;i++){await sleep(50);if(lissage)vu++;else vu=0}
  if(vu<20){say('Je ne te vois pas','Recule un peu : tes épaules et ta tête doivent être bien visibles');await sleep(2500);return calibrer()}
  await countdown('Ne bouge plus','Je mémorise ta position',2);
  let n=0,x=0,ey=0,hy=0;
  let el=0,nh=0;
  for(let i=0;i<20;i++){await sleep(40);if(lissage){x+=lissage.ex;ey+=lissage.ey;el+=lissage.el;if(lissage.hy!=null){hy+=lissage.hy;nh++}n++}}
  if(n<10)return calibrer();
  // Hauteur du torse : épaules → hanches si les hanches sont vues, sinon estimée avec la largeur des épaules.
  const torse=nh>n/2?Math.max(.06,hy/nh-ey/n):Math.max(.06,el/n*1.3);
  base={ex:x/n,ey:ey/n,torse,el:el/n};ref={ex:base.ex,ey:base.ey};voieVue=1;tVoie=0;tLoin=0;enBas=false;tEtat=0;position.off=0;position.loin=0;verrou=0;prevRise=false;eyPrec=null;voie=1;
};

const demarrerCamera=async()=>{
  $('err').textContent='';
  var etape='';
  try{
    var etape='IA';
    if(!iaPrete){say('Chargement…','Préparation de l’IA de détection (quelques secondes)');await D.chargerIA();iaPrete=true}
    etape='caméra';
    if(!camOn){await D.ouvrirCamera(V);camOn=true;if(rvfc)V.requestVideoFrameCallback(surImage)}
    return true;
  }catch(e){
    screen('menu');
    $('err').textContent=e&&e.name==='NotAllowedError'?'La caméra a été refusée. Autorise-la dans les réglages du navigateur, puis réessaie.':e&&e.name==='NotFoundError'?'Aucune caméra trouvée sur cet appareil.':`Impossible de démarrer la détection (${etape}). Détail : ${e&&e.name||''} ${e&&e.message||e}`;
    return false;
  }
};

const garderEcranAllume=async()=>{try{await navigator.wakeLock?.request('screen')}catch(e){}};
const paysage=async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen()}catch(e){}try{await screen.orientation?.lock?.('landscape')}catch(e){}};

$('bCam').addEventListener('click',async()=>{beep(600,.05);paysage();if(!(await demarrerCamera()))return;G.input='cam';garderEcranAllume();await calibrer();play()});
$('bKey').addEventListener('click',()=>{beep(600,.05);G.input='key';play()});
$('bAgain').addEventListener('click',()=>play());
$('bRecal').addEventListener('click',async()=>{await calibrer();play()});
$('bMenu').addEventListener('click',()=>{G.mode='menu';G.objs=[];screen('menu')});
$('bDbg').addEventListener('click',()=>{dbg.hidden=!dbg.hidden;$('bDbg').textContent=(dbg.hidden?'Voir la détection':'Cacher la détection')+(PC?' (D)':'')});
$('bFs').addEventListener('click',async()=>{try{document.fullscreenElement?await document.exitFullscreen():await document.documentElement.requestFullscreen()}catch(e){}});

/* ---------- record ---------- */
try{G.best=+localStorage.getItem('c3c-record')||0}catch(e){}
screen('menu');

/* ---------- appli installable (PWA) ---------- */
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
let invite=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();invite=e;$('bInstall').hidden=false});
$('bInstall').addEventListener('click',async()=>{if(!invite)return;invite.prompt();try{await invite.userChoice}catch(e){}invite=null;$('bInstall').hidden=true});
addEventListener('appinstalled',()=>{$('bInstall').hidden=true});

/* ---------- recharger la page (et récupérer la dernière version) ---------- */
$('bMaj').addEventListener('click',async()=>{
  $('bMaj').textContent='Chargement…';
  try{const r=await navigator.serviceWorker?.getRegistration();await r?.update()}catch(e){}
  try{for(const k of await caches.keys())if(k.startsWith('gamera-'))await caches.delete(k)}catch(e){}
  location.replace(location.pathname+'?maj='+Date.now());
});

/* ---------- IA rapide (GPU) ou sûre (CPU) ---------- */
const majBoutonIA=()=>{$('bIA').textContent=D.mode==='CPU'?'IA : sûre (CPU)':'IA : rapide (GPU)'};
$('bIA').addEventListener('click',async()=>{const m=D.mode==='CPU'?'GPU':'CPU';$('bIA').textContent='Changement…';try{await D.changerMode(m)}catch(e){}majBoutonIA()});
setInterval(()=>{if(D.mode)majBoutonIA()},1000);

/* ---------- vies : illimitées ou 3 ---------- */
const majVies=()=>{$('bVies').textContent=viesIllimitees?'Vies : illimitées':'Vies : 3'};
$('bVies').addEventListener('click',()=>{viesIllimitees=!viesIllimitees;try{localStorage.setItem('c3c-vies',viesIllimitees?'inf':'3')}catch(e){}majVies()});
majVies();

/* ---------- couloirs : position fixe ou pas ---------- */
const majJoueur=()=>{$('bJoueur').textContent=enfant?'Joueur : enfant':'Joueur : adulte';$('tipEnfant').hidden=!enfant||G.jeu==='boxe';$('bCouloir').hidden=enfant||G.jeu==='boxe';$('bVies').hidden=G.jeu==='boxe'};
$('bJoueur').addEventListener('click',()=>{enfant=!enfant;try{localStorage.setItem('c3c-joueur',enfant?'enfant':'adulte')}catch(e){}if(ref&&base)ref.ex=base.ex;majJoueur()});
majJoueur();
const majCouloir=()=>{$('bCouloir').textContent=modeCouloir==='pas'?'Couloirs : par pas':'Couloirs : par position'};
$('bCouloir').addEventListener('click',()=>{modeCouloir=modeCouloir==='pas'?'position':'pas';try{localStorage.setItem('c3c-couloir',modeCouloir)}catch(e){}if(ref&&base)ref.ex=base.ex;majCouloir()});
majCouloir();

/* ---------- labo de détection : voir tout ce que la caméra reconnaît ---------- */
const GESTES=[['voie0','Couloir gauche'],['voie1','Couloir milieu'],['voie2','Couloir droite'],['saut','Saut'],['accroupi','Accroupi'],['coupGt','Gauche à la tête'],['coupGc','Gauche au corps'],['coupDt','Droite à la tête'],['coupDc','Droite au corps'],['mainG','Main gauche levée'],['mainD','Main droite levée'],['deuxBras','Deux bras en l’air'],['pencheG','Penché à gauche'],['pencheD','Penché à droite']];
const compte={},allume={};
$('laboListe').innerHTML=GESTES.map(([id,nom])=>`<li id="g-${id}"><span>${nom}</span><b>0</b></li>`).join('');
const lc=$('laboCanvas'),lx=lc.getContext('2d');
let precedents={};
const majLabo=g=>{
  const now=performance.now();
  const etat={voie0:g.voie===0,voie1:g.voie===1,voie2:g.voie===2,saut:g.saut,accroupi:g.accroupi,coupGt:g.coupGt,coupGc:g.coupGc,coupDt:g.coupDt,coupDc:g.coupDc,mainG:g.mainG,mainD:g.mainD,deuxBras:g.deuxBras,pencheG:g.pencheG,pencheD:g.pencheD};
  for(const [id] of GESTES){
    const on=!!etat[id];
    if(on&&!precedents[id]){compte[id]=(compte[id]||0)+1;$('g-'+id).querySelector('b').textContent=compte[id];if(id!=='voie1')beep(id.startsWith('coup')?330:520,.05,'triangle',.03)}
    if(on)allume[id]=now;
    $('g-'+id).classList.toggle('on',now-(allume[id]||0)<400);
    precedents[id]=on;
  }
};
const dessinLabo=()=>{
  if(G.mode!=='labo')return;
  requestAnimationFrame(dessinLabo);
  lx.fillStyle='#1B2A41';lx.fillRect(0,0,lc.width,lc.height);
  const p=dernierePose;if(!p)return;
  lx.strokeStyle='#7BC950';lx.lineWidth=6;lx.lineCap='round';
  for(const [a,b] of OS){const A=p.points[a],B=p.points[b];if(A.v<.4||B.v<.4)continue;lx.beginPath();lx.moveTo(A.x*lc.width,A.y*lc.height);lx.lineTo(B.x*lc.width,B.y*lc.height);lx.stroke()}
  for(const i of [15,16]){const w=p.points[i];if(w.v<.5)continue;lx.fillStyle=i===15?'#2EC4B6':'#F08A5D';lx.beginPath();lx.arc(w.x*lc.width,w.y*lc.height,12,0,7);lx.fill()}
  lx.fillStyle='#FFD23F';lx.beginPath();lx.arc(p.nez.x*lc.width,p.nez.y*lc.height,12,0,7);lx.fill();
  if(ref){lx.strokeStyle='rgba(255,255,255,.5)';lx.lineWidth=2;lx.setLineDash([8,8]);lx.beginPath();lx.moveTo(ref.ex*lc.width,0);lx.lineTo(ref.ex*lc.width,lc.height);lx.stroke();lx.beginPath();lx.moveTo(0,ref.ey*lc.height);lx.lineTo(lc.width,ref.ey*lc.height);lx.stroke();lx.setLineDash([])}
};
$('bLabo').addEventListener('click',async()=>{
  beep(600,.05);
  if(!(await demarrerCamera()))return;
  G.input='cam';await calibrer();
  for(const [id] of GESTES){compte[id]=0;$('g-'+id).querySelector('b').textContent='0'}
  screen('none');$('labo').hidden=false;G.mode='labo';dessinLabo();
});
$('bLaboFin').addEventListener('click',()=>{$('labo').hidden=true;G.mode='menu';screen('menu')});

/* ---------- choix du jeu ---------- */
const choisir=n=>{
  G.jeu=n;try{localStorage.setItem('c3c-jeu',n)}catch(e){}
  for(const x of ['course','boxe']){$('jeu-'+x).setAttribute('aria-pressed',x===n);for(const el of document.querySelectorAll('.pour-'+x))el.hidden=x!==n}
  majJoueur();
};
for(const x of ['course','boxe'])$('jeu-'+x).addEventListener('click',()=>{beep(520,.05,'triangle');choisir(x)});
choisir(G.jeu);
