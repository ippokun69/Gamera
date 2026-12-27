import * as D from './detection.js?v=26';
import {creerBoxe} from './boxe.js?v=26';
import {BASE} from './base-coups.js?v=26';
import {creerCoups,exemplesDeSeance,definirBase,fabriquer,noter,demo,exemple,trier,symbole,TYPES,NOMS,COULEURS} from './coups.js?v=26';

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
// Perspective douce : les obstacles sont déjà lisibles à mi-distance.
const P=d=>{const s=1/(1+Math.max(d,-.1)*3),s0=1/4,t=(s-s0)/(1-s0),hz=H*.34,by=H*.95;return{y:hz+(by-hz)*t,t}};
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

const ACTIONS={mur:['#F26B1D','Change de couloir'],bas:['#EE4266','Saute !'],haut:['#0E9F93','Baisse-toi !'],ennemi:['#8E5CE6','Tape !']};
// Dessin de l'action : flèche haut, bas, gauche, droite, ou poing.
const icone=(x,y,s,sens)=>{
  c.strokeStyle='#fff';c.fillStyle='#fff';c.lineWidth=s*.24;c.lineCap='round';c.lineJoin='round';
  if(sens==='poing'){c.beginPath();c.roundRect(x-s*.6,y-s*.45,s*1.1,s*.9,s*.3);c.fill();c.beginPath();c.moveTo(x+s*.7,y-s*.5);c.lineTo(x+s,y-s*.7);c.moveTo(x+s*.75,y);c.lineTo(x+s*1.1,y);c.moveTo(x+s*.7,y+s*.5);c.lineTo(x+s,y+s*.7);c.lineWidth=s*.14;c.stroke();return}
  if(sens==='croix'){c.beginPath();c.moveTo(x-s*.45,y-s*.45);c.lineTo(x+s*.45,y+s*.45);c.moveTo(x+s*.45,y-s*.45);c.lineTo(x-s*.45,y+s*.45);c.stroke();return}
  const [a,b]={haut:[0,-1],bas:[0,1],gauche:[-1,0],droite:[1,0]}[sens];
  c.beginPath();c.moveTo(x-a*s*.6,y-b*s*.6);c.lineTo(x+a*s*.6,y+b*s*.6);c.moveTo(x+a*s*.6-(a+b)*s*.5,y+b*s*.6-(b+a)*s*.5);c.lineTo(x+a*s*.6,y+b*s*.6);c.lineTo(x+a*s*.6-(a-b)*s*.5,y+b*s*.6-(b-a)*s*.5);c.stroke();
};
// Tapis de couleur devant chaque obstacle, et panneau au-dessus, lisible même de loin.
const drawAlertes=list=>{
  if(G.mode!=='play'&&G.mode!=='pause')return;
  for(const o of list){
    const A=ACTIONS[o.k];if(!A||o.ko||o.done||o.d<.02||o.d>.95)continue;
    const p=P(o.d),q=P(Math.max(0,o.d-.2)),b=(l,t)=>W/2+l*half(t),g=(o.lane-1)*2/3;
    c.globalAlpha=.45;c.fillStyle=A[0];c.beginPath();c.moveTo(b(g-.31,p.t),p.y);c.lineTo(b(g+.31,p.t),p.y);c.lineTo(b(g+.31,q.t),q.y);c.lineTo(b(g-.31,q.t),q.y);c.fill();c.globalAlpha=1;
  }
};
const drawPanneau=o=>{
  const A=ACTIONS[o.k];if(!A||o.ko||o.done||o.d<.12||o.d>.95||(G.mode!=='play'&&G.mode!=='pause'))return;
  const p=P(o.d),s=Math.max(H*.024,unit(p.t)*.42),x=laneX(o.lane,p.t),y=p.y-unit(p.t)*(o.k==='bas'?1.1:o.k==='haut'?2.7:2.3)-s*1.2;
  c.fillStyle=A[0];c.strokeStyle='#fff';c.lineWidth=s*.16;c.beginPath();c.arc(x,y,s*1.15,0,7);c.fill();c.stroke();
  icone(x,y,s*.85,{mur:'croix',bas:'haut',haut:'bas',ennemi:'poing'}[o.k]);
};
// Grande consigne en haut : quoi faire pour le prochain obstacle de TON couloir.
const drawConsigne=()=>{
  if(G.mode!=='play'||(enfant&&position.loin&&G.input==='cam'))return;
  const gene=G.objs.filter(o=>ACTIONS[o.k]&&!o.ko&&!o.done&&o.d>.02),o=gene.filter(o=>o.lane===G.lane&&o.d<.72).sort((a,b)=>a.d-b.d)[0];
  if(!o)return;
  const reste=o.d/Math.max(.05,G.speed*.55),tot=o.k!=='mur'&&reste>.95;
  let t=tot?{bas:'Prépare un saut',haut:'Prépare-toi à te baisser',ennemi:'Prépare un coup'}[o.k]:ACTIONS[o.k][1],ic=[{bas:'haut',haut:'bas',ennemi:'poing'}[o.k]];
  if(o.k==='mur'){
    const pris=l=>gene.some(x=>x.lane===l&&Math.abs(x.d-o.d)<.08),g=G.lane>0&&!pris(G.lane-1),d=G.lane<2&&!pris(G.lane+1);
    if(g&&!d){t='À gauche !';ic=['gauche']}else if(d&&!g){t='À droite !';ic=['droite']}
    else if(g&&d){t='Décale-toi !';ic=['gauche','droite']}
    else{const l=G.lane===0?2:0;t=l?'Tout à droite !':'Tout à gauche !';ic=[l?'droite':'gauche']}
  }
  const pres=1-o.d/.72,s=Math.min(W,H)*(o.k==='mur'?.05+.022*pres:tot?.042:.078),cx=W/2,cy=Math.max(H*.17,88);
  c.font=`800 ${s}px 'Baloo 2',sans-serif`;c.textBaseline='middle';c.textAlign='center';
  const tw=c.measureText(t).width,w=tw+s*(ic.length>1?4.4:3.4),dec=ic.length>1?0:s*.8;
  c.fillStyle=tot?'rgba(27,42,65,.88)':ACTIONS[o.k][0];rr(cx-w/2,cy-s*.85,w,s*1.7,s*.85);c.fill();c.strokeStyle='#fff';c.lineWidth=s*.09;c.stroke();
  c.fillStyle='#fff';c.fillText(t,cx+dec,cy+s*.06);
  if(ic.length>1){icone(cx-w/2+s*1.1,cy,s*.6,'gauche');icone(cx+w/2-s*1.1,cy,s*.6,'droite')}else icone(cx-w/2+s*1.15,cy,s*.6,ic[0]);
  c.textAlign='left';c.textBaseline='top';
};
const draw=()=>{
  if(G.jeu==='boxe'){boxe.dessin(['play','pause','pausePC','over'].includes(G.mode));return}
  c.save();
  if(G.shake>0)c.translate((Math.random()-.5)*14*G.shake,(Math.random()-.5)*14*G.shake);
  drawWorld();
  for(const o of [...G.deco].sort((a,b)=>b.d-a.d))if(o.d>-.05)drawDeco(o);
  const list=[...G.objs].sort((a,b)=>b.d-a.d);
  drawAlertes(list);
  for(const o of list)if(o.d>0)drawObj(o);
  for(const o of list)drawPanneau(o);
  drawPlayer();
  drawPosition();
  for(const o of list)if(o.d<=0)drawObj(o);
  drawConsigne();
  c.restore();
  drawHud();
};

const boxe=creerBoxe({c,couleurs:COULEURS,symbole,taille:()=>[W,H],beep,estEnfant:()=>enfant,fin:()=>over()});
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
const loop=now=>{const dt=Math.min(.05,(now-last)/1000);last=now;update(dt);draw();document.body.classList.toggle('sanscam',!camOn);document.body.classList.toggle('joue',G.mode==='play'||G.mode==='pause');requestAnimationFrame(loop)};
requestAnimationFrame(loop);

/* ---------- écrans ---------- */
const ov=$('ov'),menu=$('menu'),msg=$('msg'),end=$('end');
const screen=n=>{ov.hidden=n==='none';menu.hidden=n!=='menu';msg.hidden=n!=='msg';end.hidden=n!=='end'};
const say=(a,b='')=>{screen('msg');$('mBig').textContent=a;$('mSub').textContent=b};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const countdown=async(text,sub,n)=>{for(let i=n;i>0;i--){say(`${text} ${i}`,sub);beep(440,.08,'triangle');await sleep(1000)}};

const play=async()=>{document.activeElement?.blur?.();reset();boxe.reset();await countdown('Prêt ?',G.jeu==='boxe'?(G.input==='cam'?'Lève les poings devant toi':PC?'Gauche : A Z E R T · Droite : Q S D F G':'Touche, ou glisse pour crochet et uppercut'):G.input==='cam'?'Reste au centre, debout':(matchMedia('(pointer:coarse)').matches?'Glisse le doigt : gauche, droite, haut, bas':'Flèches pour jouer · Échap pour la pause'),3);beep(880,.2,'triangle');screen('none');G.mode='play'};
const over=()=>{
  if(G.jeu==='boxe'){
    G.mode='over';const b=boxe.B;let r=0;try{r=+localStorage.getItem('c3c-record-boxe')||0;if(b.score>r)localStorage.setItem('c3c-record-boxe',b.score)}catch(e){}
    beep(880,.3,'triangle');$('eT').textContent=b.score>r&&b.score>0?'Nouveau record !':'Fin du combat !';
    $('eS').textContent=`${b.score} points · ${b.kos} K.-O. · ${b.reussis} coup${b.reussis>1?'s':''} : ${b.notes.parfait} parfait${b.notes.parfait>1?'s':''}, ${b.notes.bien} bien, ${b.notes.presque} presque, ${b.notes.touche} mal formé${b.notes.touche>1?'s':''} · ${b.rates} cible${b.rates>1?'s':''} ratée${b.rates>1?'s':''} · meilleure série : ${b.meilleure} · record : ${Math.max(r,b.score)} points`;
    screen('end');$('bRecal').hidden=G.input!=='cam';return;
  }
  G.mode='over';G.best=Math.max(G.best,Math.floor(G.dist));try{localStorage.setItem('c3c-record',G.best)}catch(e){}$('eT').textContent=Math.floor(G.dist)>=G.best?'Nouveau record !':'Bien couru !';$('eS').textContent=`${Math.floor(G.dist)} m parcourus · ${G.coins} pièces · ${G.ennemis} ennemi${G.ennemis>1?'s':''} tapé${G.ennemis>1?'s':''}${viesIllimitees?` · ${G.touches} obstacle${G.touches>1?'s':''} touché${G.touches>1?'s':''}`:''} · record : ${G.best} m`;screen('end');$('bRecal').hidden=G.input!=='cam'};

/* ---------- clavier (test) ---------- */
const pause=()=>{if(G.mode==='play'){G.mode='pausePC';$('pause').hidden=false}else if(G.mode==='pausePC'){G.mode='play';$('pause').hidden=true}};
addEventListener('keydown',e=>{
  const k=e.key.toLowerCase();
  if(G.mode==='play'&&document.activeElement&&document.activeElement!==document.body)document.activeElement.blur();
  if(e.repeat&&G.mode==='play'&&e.key!=='ArrowDown')return;
  if(G.mode==='play'&&G.jeu==='boxe'){const i='azert'.indexOf(k),n='qsdfg'.indexOf(k);if(k.length===1&&(i>=0||n>=0)){boxe.coup(i>=0?-1:1,TYPES[i>=0?i:n]);e.preventDefault();return}}
  if(k==='f'){$('bFs').click();return}
  if(k==='d'){$('bDbg').click();return}
  if(k==='v'){$('bVoirCam').click();return}
  if(k==='escape'&&G.mode==='labo'){$('bLaboFin').click();return}
  if(k==='escape'&&(G.mode==='apprend'||G.mode==='seance')){$('bAppFin').click();return}
  if(k==='escape'&&G.mode==='video'){$('bVidFin').click();return}
  if(k==='escape'||k==='p'){if(G.mode==='play'||G.mode==='pausePC'){pause();e.preventDefault()}else if(G.mode==='over'){$('bMenu').click()}return}
  if(k==='enter'){if(G.mode==='menu'&&!menu.hidden){$('bCam').click();e.preventDefault()}else if(G.mode==='over'){$('bAgain').click();e.preventDefault()}return}
  if(G.mode!=='play')return;
  if(G.jeu==='boxe')return;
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
  if(G.jeu==='boxe'){const cote=(e.clientX-dx)<innerWidth/2?-1:1;boxe.coup(cote,Math.max(Math.abs(dx),Math.abs(dy))<30?(e.clientY<innerHeight*.5?'direct-tete':'direct-corps'):Math.abs(dx)>Math.abs(dy)?(e.clientY<innerHeight*.5?'crochet-tete':'crochet-corps'):'uppercut');return}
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
// Coups : profil appris par joueur (seulement des nombres, gardés sur cet appareil).
definirBase(BASE);
const cleCoups=()=>'c3c-coups5-'+(enfant?'enfant':'adulte');
let profilCoups=null;
const lireProfil=()=>{profilCoups=null;try{const p=JSON.parse(localStorage.getItem(cleCoups()));if(p&&Array.isArray(p.ex)&&p.ex.length)profilCoups=p}catch(e){}};
const coupsVus=[],gestesVus=[],journal=[];
const noterJournal=t=>{journal.unshift(t);journal.length=Math.min(journal.length,6);$('laboJournal').innerHTML=journal.map(x=>`<li>${x}</li>`).join('')};
const mainDe=b=>b==='G'?'gauche':'droite';
// Garde : droitier = pied et main gauches devant, gaucher = l'inverse.
let gaucher=false;try{gaucher=localStorage.getItem('c3c-garde')==='gaucher'}catch(e){}
const majGarde=()=>{$('bGarde').textContent=gaucher?'Garde : gaucher':'Garde : droitier'};
$('bGarde').addEventListener('click',()=>{gaucher=!gaucher;try{localStorage.setItem('c3c-garde',gaucher?'gaucher':'droitier')}catch(e){}majGarde()});majGarde();
// Sensibilité : multiplie la vitesse et l'ampleur minimales d'un coup.
const SENSI={faible:1.3,normale:1,forte:.75};
let sensi='normale';try{const s=localStorage.getItem('c3c-sensi');if(SENSI[s])sensi=s}catch(e){}
const enCombat=()=>G.mode==='play'&&G.jeu==='boxe';
const derniersCoups=[];
// Séance d'enregistrement : positions du squelette (des nombres, pas d'image) et ce que le moteur a répondu.
let seance=null;
const noterVu=(x,type,raison)=>{if(seance&&seance.actif)seance.vus.push({t:Math.round(x.g[x.g.length-1].t-seance.t0),bras:x.bras,type,raison,pic:+x.pic.toFixed(1),amp:+x.ampleur.toFixed(2)})};
const noterImage=(t,p)=>{
  if(!seance||!seance.actif)return;
  const e=n=>Math.round(n*1000),f=[Math.round(t-seance.t0)];
  for(let i=0;i<25;i++){const q=p.points[i];f.push(e(q.x),e(q.y),Math.round(q.v*100))}
  if(p.monde)for(let i=11;i<=16;i++){const q=p.monde[i];f.push(e(q.x),e(q.y),e(q.z))}
  seance.images.push(f);
};
const retenir=(txt,ok)=>{derniersCoups.unshift({txt,ok,t:performance.now()});derniersCoups.length=Math.min(3,derniersCoups.length)};
const coups=creerCoups({profil:()=>profilCoups,sensibilite:()=>SENSI[sensi],meneur:()=>gaucher?'D':'G',
  surGeste:x=>gestesVus.push(x),
  surCoup:x=>{coupsVus.push(x);noterVu(x,x.type,null);if(!enCombat())retenir(`${NOMS[x.type]}, ${mainDe(x.bras)}`,true);if(G.mode==='labo')noterJournal(`<b>${NOMS[x.type]}, main ${mainDe(x.bras)}</b> · sûr à ${x.sur} % · vitesse ${x.pic.toFixed(1)}`)},
  surRejet:x=>{noterVu(x,null,x.raison);if(!enCombat())retenir(`Ignoré (${mainDe(x.bras)}) : ${x.raison}`,false);if(G.mode==='labo')noterJournal(`Ignoré, main ${mainDe(x.bras)} : ${x.raison} · vitesse ${x.pic.toFixed(1)} · ampleur ${x.ampleur.toFixed(2)}`)}});
let dernierePose=null;
// Mode enfant : gestes parasites filtrés, centre fixe, et le jeu ralentit si le joueur s'éloigne trop sur le côté.
let enfant=false;try{enfant=localStorage.getItem('c3c-joueur')==='enfant'}catch(e){}
let voieVue=1,tVoie=0,tLoin=0;
// Hystérésis : il faut un geste franc pour ENTRER dans un état, et revenir nettement pour en SORTIR.
// Entre les deux seuils, rien ne change. Valeurs en hauteurs de torse, tenue en secondes.
const SEUILS={
  adulte:{couloir:.22,retour:.1,tenue:.05,saut:.14,finSaut:.05,vitesse:1.8,riseVite:.07,bas:.36,finBas:.18},
  enfant:{couloir:.4,retour:.18,tenue:.1,saut:.2,finSaut:.07,vitesse:2.2,riseVite:.1,bas:.42,finBas:.2},
};
let enBas=false,tEtat=0;
const LOIN=4.5; // au-delà de 4,5 fois le seuil de changement de couloir, on est « trop loin »
const position={off:0,loin:0};
let modeCouloir='position';try{if(localStorage.getItem('c3c-couloir')==='pas')modeCouloir='pas'}catch(e){}
const rvfc='requestVideoFrameCallback' in HTMLVideoElement.prototype;
const surImage=()=>{nouvelleImage=true;V.requestVideoFrameCallback(surImage)};

const lisser=p=>{const h=p.hanches;if(!lissage){lissage={ex:p.epaules.x,ey:p.epaules.y,el:p.epaules.l,hy:h?h.y:null};return lissage}const a=enfant?.55:.8;lissage.ex+=(p.epaules.x-lissage.ex)*a;lissage.ey+=(p.epaules.y-lissage.ey)*a;lissage.el+=(p.epaules.l-lissage.el)*a;lissage.hy=h?(lissage.hy==null?h.y:lissage.hy+(h.y-lissage.hy)*a):null;return lissage};

const OS=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]];
// Image de la caméra derrière le squelette (en miroir), seulement à l'écran : rien n'est enregistré ni envoyé.
let voirCam=true;try{voirCam=localStorage.getItem('c3c-voircam')!=='non'}catch(e){}
const fondCamera=(x,k)=>{
  x.fillStyle='#1B2A41';x.fillRect(0,0,k.width,k.height);
  if(!voirCam||!camOn||V.readyState<2)return;
  x.save();x.translate(k.width,0);x.scale(-1,1);x.drawImage(V,0,0,k.width,k.height);x.restore();
  x.fillStyle='rgba(27,42,65,.25)';x.fillRect(0,0,k.width,k.height);
};
const majVoirCam=()=>{$('bVoirCam').textContent=(voirCam?'Cacher ma caméra':'Voir ma caméra')+(PC?' (V)':'')};
const montrerVue=on=>{dbg.hidden=!on;$('bDbg').textContent=(on?'Cacher la détection':'Voir la détection')+(PC?' (D)':'')};
$('bVoirCam').addEventListener('click',()=>{voirCam=!voirCam;try{localStorage.setItem('c3c-voircam',voirCam?'oui':'non')}catch(e){}if(voirCam)montrerVue(true);majVoirCam()});
majVoirCam();if(voirCam)montrerVue(true);
// Profondeur estimée par l'IA : de combien le poignet est en avant de l'épaule, en cm (affichage seulement).
const avanceDe=(p,c)=>p&&p.monde?Math.round((p.monde[c<0?11:12].z-p.monde[c<0?15:16].z)*100):null;
const dessinerProfondeur=(x,k,p,profil)=>{
  if(!p||!p.monde)return;
  const u=k.width/320;
  for(const c of [-1,1]){
    const w=p.points[c<0?15:16];if(w.v<.4)continue;
    const a=avanceDe(p,c),q=Math.max(0,Math.min(1,a/55)),X=w.x*k.width,Y=w.y*k.height;
    // plus la main avance vers la caméra, plus le rond est grand et rouge
    x.fillStyle=`hsl(${Math.round(210-210*q)} 85% 52%)`;x.strokeStyle='#fff';x.lineWidth=1.5*u;x.beginPath();x.arc(X,Y,(5+11*q)*u,0,7);x.fill();x.stroke();
    x.font=`800 ${13*u}px 'Baloo 2',sans-serif`;x.textBaseline='alphabetic';x.lineWidth=3*u;x.strokeStyle='#1B2A41';x.lineJoin='round';const t=`${a} cm`,tw=x.measureText(t).width,tx=Math.max(2*u,Math.min(k.width-tw-2*u,X-tw/2)),ty=Math.max(14*u,Y-20*u);x.strokeText(t,tx,ty);x.fillStyle='#fff';x.fillText(t,tx,ty);
  }
  if(!profil)return;
  // Vue de côté : la caméra est à droite, donc un poing qui avance part vers la droite.
  const L=k.width*.3,H2=k.height*.36,x0=k.width-L-6*u,y0=6*u,m=p.monde;
  x.fillStyle='rgba(27,42,65,.85)';x.fillRect(x0,y0,L,H2);x.fillStyle='#fff';x.font=`700 ${9*u}px 'Baloo 2',sans-serif`;x.fillText('Vue de côté',x0+5*u,y0+11*u);
  const ez=(m[11].z+m[12].z)/2,ey=(m[11].y+m[12].y)/2,s=H2/1.15,PX=q=>Math.max(x0+3*u,Math.min(x0+L-3*u,x0+L*.32-(q.z-ez)*s)),PY=q=>Math.max(y0+14*u,Math.min(y0+H2-3*u,y0+H2*.45+(q.y-ey)*s));
  x.lineCap='round';x.lineWidth=5*u;x.strokeStyle='#C9D6E3';x.beginPath();x.moveTo(x0+L*.32,y0+H2*.45);x.lineTo(x0+L*.32,y0+H2*.92);x.stroke();
  for(const [a,b,c,f] of [[11,13,15,'#2E9BE6'],[12,14,16,'#EE4266']]){x.strokeStyle=f;x.lineWidth=3.5*u;x.beginPath();x.moveTo(PX(m[a]),PY(m[a]));x.lineTo(PX(m[b]),PY(m[b]));x.lineTo(PX(m[c]),PY(m[c]));x.stroke();x.fillStyle=f;x.beginPath();x.arc(PX(m[c]),PY(m[c]),4*u,0,7);x.fill()}
};
const dessinerSquelette=p=>{
  if(dbg.hidden)return;
  fondCamera(dx,dbg);
  // Derniers coups vus (vert) ou ignorés (gris), avec la raison.
  const nw=performance.now();
  requestAnimationFrame(()=>{let y=dbg.height-8;dx.font="700 15px 'Baloo 2',sans-serif";dx.textBaseline='alphabetic';for(const e of derniersCoups){if(nw-e.t>4000)continue;const w=dx.measureText(e.txt).width+12;dx.fillStyle=e.ok?'rgba(60,150,50,.92)':'rgba(27,42,65,.85)';dx.fillRect(4,y-16,Math.min(w,dbg.width-8),21);dx.fillStyle='#fff';dx.fillText(e.txt,10,y,dbg.width-20);y-=24}});
  if(!p)return;
  dx.strokeStyle='#7BC950';dx.lineWidth=3;dx.lineCap='round';
  for(const [a,b] of OS){const A=p.points[a],B=p.points[b];if(A.v<.4||B.v<.4)continue;dx.beginPath();dx.moveTo(A.x*dbg.width,A.y*dbg.height);dx.lineTo(B.x*dbg.width,B.y*dbg.height);dx.stroke()}
  dx.fillStyle='#FFD23F';dx.beginPath();dx.arc(p.nez.x*dbg.width,p.nez.y*dbg.height,6,0,7);dx.fill();
  dessinerProfondeur(dx,dbg,p,false);
  if(ref){dx.strokeStyle='rgba(255,255,255,.6)';dx.lineWidth=1;dx.setLineDash([4,4]);dx.beginPath();dx.moveTo(ref.ex*dbg.width,0);dx.lineTo(ref.ex*dbg.width,dbg.height);dx.stroke();dx.setLineDash([])}
};

const tick=()=>{
  requestAnimationFrame(tick);
  if(!camOn||!iaPrete||G.mode==='video')return;
  const now=performance.now();
  if(rvfc){if(!nouvelleImage)return;nouvelleImage=false}else{if(V.currentTime===derniereImage)return;derniereImage=V.currentTime}const dtc=Math.max(.016,(now-derniere)/1000);derniere=now;imgs++;if(now-tFps>1000){fps=imgs;imgs=0;tFps=now}
  let p=null;try{p=D.lirePose(V)}catch(e){}
  dessinerSquelette(p);dernierePose=p;
  $('etat').textContent=`IA : ${D.mode||'…'} · caméra : ${V.videoWidth}×${V.videoHeight} · corps : ${p?'vu':'pas vu'} · ${fps} img/s`;
  if(!p){lissage=null;if(base&&G.mode==='play'){lost+=1/30;if(lost>1){G.mode='pause';say('Je ne te vois plus','Reviens devant l’écran : épaules et tête visibles')}}return}
  lost=0;
  if(G.mode==='pause'){G.mode='play';screen('none')}
  const s=lisser(p);
  const jeu=G.mode==='play'&&G.jeu==='course', combat=G.mode==='play'&&G.jeu==='boxe', labo=['labo','apprend','seance'].includes(G.mode);
  if(G.mode==='seance')noterImage(now,p);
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
    const seuil=Math.max(.032,torse*S.couloir), retour=seuil*S.retour/S.couloir;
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
  for(const [nom,iw] of [['G',15],['D',16]])gestes['main'+nom]=P_[iw].v>=.4&&P_[iw].y<nez.y-.03;
  coupsVus.length=0;gestesVus.length=0;
  coups.image(now,P_,V.videoWidth/Math.max(1,V.videoHeight));
  for(const x of coupsVus){
    const cote=x.bras==='G'?-1:1;gestes[x.bras+x.type]=true;
    if(jeu)taper(cote);
  }
  if(combat)for(const x of gestesVus){
    const n=boxe.geste(x.bras==='G'?-1:1,x,{faible:-.3,normale:-.6,forte:-.8}[sensi]);
    if(n)retenir(`${n} (${mainDe(x.bras)})`,true);else if(x.type||x.pic>6)retenir(`${x.type?NOMS[x.type]+', hors cible':'Ignoré : '+x.raison} (${mainDe(x.bras)})`,false);
  }
  gestes.deuxBras=gestes.mainG&&gestes.mainD;
  const eg=P_[11],ed=P_[12],angle=Math.atan2(ed.y-eg.y,ed.x-eg.x)*180/Math.PI;
  gestes.pencheG=angle>14;gestes.pencheD=angle<-14;
  if(G.mode==='labo')majLabo(gestes);
};
requestAnimationFrame(tick);

const calibrer=async(pourBoxe=false)=>{
  G.mode='calib';base=null;ref=null;G.objs=[];
  // En boxe on se calibre dans sa vraie garde, de trois quarts.
  const garde=pourBoxe||G.jeu==='boxe';
  say(garde?'Mets-toi en garde':'Mets-toi au centre',garde?`De trois quarts, pied ${gaucher?'droit':'gauche'} devant, poings levés, à 2 ou 3 mètres.`:'Debout, en face de l’écran, à 2 ou 3 mètres');
  let vu=0;for(let i=0;i<60&&vu<20;i++){await sleep(50);if(lissage)vu++;else vu=0}
  if(vu<20){say('Je ne te vois pas','Recule un peu : tes épaules et ta tête doivent être bien visibles');await sleep(2500);return calibrer(pourBoxe)}
  await countdown('Ne bouge plus','Je mémorise ta position',2);
  let n=0,x=0,ey=0,hy=0;
  let el=0,nh=0;
  for(let i=0;i<20;i++){await sleep(40);if(lissage){x+=lissage.ex;ey+=lissage.ey;el+=lissage.el;if(lissage.hy!=null){hy+=lissage.hy;nh++}n++}}
  if(n<10)return calibrer(pourBoxe);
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
$('bDbg').addEventListener('click',()=>montrerVue(dbg.hidden));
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
const majJoueur=()=>{$('bJoueur').textContent=enfant?'Joueur : enfant':'Joueur : adulte';$('tipEnfant').hidden=!enfant||G.jeu==='boxe';$('bCouloir').hidden=enfant||G.jeu==='boxe';$('bVies').hidden=G.jeu==='boxe';lireProfil();$('bSeance').textContent=profilCoups?'Refaire une séance':'Séance d’apprentissage';$('sansProfil').hidden=!!profilCoups||G.jeu!=='boxe';majSensi()};
const majSensi=()=>{for(const b of document.querySelectorAll('.bSensi'))b.textContent='Sensibilité des coups : '+sensi};
for(const b of document.querySelectorAll('.bSensi'))b.addEventListener('click',()=>{const n=Object.keys(SENSI);sensi=n[(n.indexOf(sensi)+1)%n.length];try{localStorage.setItem('c3c-sensi',sensi)}catch(e){}majSensi()});
$('bJoueur').addEventListener('click',()=>{enfant=!enfant;try{localStorage.setItem('c3c-joueur',enfant?'enfant':'adulte')}catch(e){}if(ref&&base)ref.ex=base.ex;majJoueur()});
majJoueur();
const majCouloir=()=>{$('bCouloir').textContent=modeCouloir==='pas'?'Couloirs : par pas':'Couloirs : par position'};
$('bCouloir').addEventListener('click',()=>{modeCouloir=modeCouloir==='pas'?'position':'pas';try{localStorage.setItem('c3c-couloir',modeCouloir)}catch(e){}if(ref&&base)ref.ex=base.ex;majCouloir()});
majCouloir();

/* ---------- labo de détection : voir tout ce que la caméra reconnaît ---------- */
const GESTES=[['voie0','Couloir gauche'],['voie1','Couloir milieu'],['voie2','Couloir droite'],['saut','Saut'],['accroupi','Accroupi'],...['G','D'].flatMap(b=>TYPES.map(t=>[b+t,`${NOMS[t]} ${b==='G'?'gauche':'droit'}`])),['mainG','Main gauche levée'],['mainD','Main droite levée'],['deuxBras','Deux bras en l’air'],['pencheG','Penché à gauche'],['pencheD','Penché à droite']];
const compte={},allume={};
$('laboListe').innerHTML=GESTES.map(([id,nom])=>`<li id="g-${id}"${COULEURS[id.slice(1)]?` style="border-left:12px solid ${COULEURS[id.slice(1)][0]}"`:''}><span>${nom}</span><b>0</b></li>`).join('');
const lc=$('laboCanvas'),lx=lc.getContext('2d');
let precedents={};
const majLabo=g=>{
  const now=performance.now();
  const etat={voie0:g.voie===0,voie1:g.voie===1,voie2:g.voie===2,saut:g.saut,accroupi:g.accroupi,...Object.fromEntries(['G','D'].flatMap(b=>TYPES.map(t=>[b+t,g[b+t]]))),mainG:g.mainG,mainD:g.mainD,deuxBras:g.deuxBras,pencheG:g.pencheG,pencheD:g.pencheD};
  for(const [id] of GESTES){
    const on=!!etat[id];
    if(on&&!precedents[id]){compte[id]=(compte[id]||0)+1;$('g-'+id).querySelector('b').textContent=compte[id];if(id!=='voie1')beep(/^[GD]/.test(id)?330:520,.05,'triangle',.03)}
    if(on)allume[id]=now;
    $('g-'+id).classList.toggle('on',now-(allume[id]||0)<400);
    precedents[id]=on;
  }
};
const peindreCorps=(lx,lc)=>peindrePose(lx,lc,dernierePose);
const peindrePose=(lx,lc,p)=>{
  if(lc===fc){lx.fillStyle='#1B2A41';lx.fillRect(0,0,lc.width,lc.height)}else fondCamera(lx,lc);
  if(!p)return;
  lx.strokeStyle='#7BC950';lx.lineWidth=6;lx.lineCap='round';
  for(const [a,b] of OS){const A=p.points[a],B=p.points[b];if(A.v<.4||B.v<.4)continue;lx.beginPath();lx.moveTo(A.x*lc.width,A.y*lc.height);lx.lineTo(B.x*lc.width,B.y*lc.height);lx.stroke()}
  if(p.monde)dessinerProfondeur(lx,lc,p,true);
  else for(const i of [15,16]){const w=p.points[i];if(w.v<.5)continue;lx.fillStyle=i===15?'#2EC4B6':'#F08A5D';lx.beginPath();lx.arc(w.x*lc.width,w.y*lc.height,12,0,7);lx.fill()}
  lx.fillStyle='#FFD23F';lx.beginPath();lx.arc(p.nez.x*lc.width,p.nez.y*lc.height,12,0,7);lx.fill();
  if(ref){lx.strokeStyle='rgba(255,255,255,.5)';lx.lineWidth=2;lx.setLineDash([8,8]);lx.beginPath();lx.moveTo(ref.ex*lc.width,0);lx.lineTo(ref.ex*lc.width,lc.height);lx.stroke();lx.beginPath();lx.moveTo(0,ref.ey*lc.height);lx.lineTo(lc.width,ref.ey*lc.height);lx.stroke();lx.setLineDash([])}
};
const dessinLabo=()=>{if(G.mode!=='labo')return;requestAnimationFrame(dessinLabo);peindreCorps(lx,lc)};
$('bLabo').addEventListener('click',async()=>{
  beep(600,.05);
  if(!(await demarrerCamera()))return;
  G.input='cam';await calibrer();
  for(const [id] of GESTES){compte[id]=0;$('g-'+id).querySelector('b').textContent='0'}
  journal.length=0;$('laboJournal').innerHTML='<li>Frappe : chaque coup vu ou ignoré s’écrit ici.</li>';$('laboProfil').textContent=profilCoups?'Tes coups sont appris.':'Tes coups ne sont pas encore appris : fais une séance d’apprentissage.';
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

/* ---------- apprentissage des coups du joueur ---------- */
const ac2=$('appDemo'),ax=ac2.getContext('2d'),vc=$('appCorps'),vx=vc.getContext('2d');
let demoT0=-1e9;
let consigne=null,annule=false,passer=false;
$('bAppPasser').addEventListener('click',()=>{passer=true});
const REPS=3;
const dessinDemo=()=>{
  if(G.mode!=='apprend'&&G.mode!=='seance')return;
  requestAnimationFrame(dessinDemo);peindreCorps(vx,vc);
  const w=ac2.width,h=ac2.height,u=h*.36,X=w/2,Y=h*.42;
  ax.fillStyle='#EAF6FD';ax.fillRect(0,0,w,h);ax.lineCap='round';ax.lineJoin='round';
  ax.fillStyle='#C9D6E3';ax.beginPath();ax.roundRect(X-u*.36,Y-u*.08,u*.72,u*1.15,u*.2);ax.fill();ax.beginPath();ax.arc(X,Y-u*.42,u*.24,0,7);ax.fill();
  // Pendant la séance, le modèle ne bouge qu'au signal : il frappe en même temps que le joueur.
  const T=1700,q=G.mode==='seance'?Math.max(0,performance.now()-demoT0):performance.now()%T,k=q<450?q/450:q<750?1:q<1150?1-(q-750)/400:0;
  for(const c0 of [-1,1]){
    const actif=consigne&&consigne.type!=='rien'&&(consigne.bras==='G'?-1:1)===c0;
    let m=demo('direct-tete',0);
    if(actif)m=q<750?demo(consigne.type,k):(()=>{const f=demo(consigne.type,1),g=demo(consigne.type,0);return Object.fromEntries(Object.keys(f).map(n=>[n,g[n]+(f[n]-g[n])*k]))})();
    const s=-c0,ex=X+c0*u*.32,ey=Y+u*.05,P2=(x,y)=>[ex+s*x*u,ey+y*u],coul=actif?COULEURS[consigne.type][0]:'#9FB1C4';
    const [cx,cy]=P2(m.ex,m.ey),[wx,wy]=P2(m.wx,m.wy);
    ax.strokeStyle=coul;ax.lineWidth=u*.15;ax.beginPath();ax.moveTo(ex,ey);ax.lineTo(cx,cy);ax.lineTo(wx,wy);ax.stroke();
    ax.fillStyle=coul;ax.beginPath();ax.arc(wx,wy,u*(.1-m.wz*.13),0,7);ax.fill();ax.strokeStyle='#fff';ax.lineWidth=u*.025;ax.stroke();
  }
};
const afficherConsigne=(t,s,fait,total)=>{$('appTitre').textContent=t;const kc=consigne&&COULEURS[consigne.type];$('appTitre').style.cssText=kc?`background:${kc[0]};color:${kc[1]};border-radius:14px;padding:2px 18px`:'';$('appSous').textContent=s;$('appPoints').innerHTML=Array.from({length:total},(_,i)=>`<i class="${i<fait?'ok':''}"></i>`).join('')};
const AIDE={'direct-tete':'Tends le bras droit devant toi, à hauteur d’épaule','direct-corps':'Tends le bras devant toi, à hauteur du ventre','crochet-tete':'Coude levé et plié, le poing arrive de côté à hauteur de tête','crochet-corps':'Bras plié, le poing arrive de côté à hauteur du ventre',uppercut:'Bras plié, le poing part du ventre et monte vers le menton'};
const apprendre=async()=>{
  if(!(await demarrerCamera()))return;
  G.input='cam';garderEcranAllume();await calibrer(true);
  screen('none');annule=false;G.mode='apprend';$('apprend').hidden=false;$('appFin').hidden=true;$('seaFin').hidden=true;$('appZone').hidden=false;
  const ex=[],brut=[];let tDebut=0,tFin=0;
  coups.remise();coups.ecouter(x=>{const t=performance.now();if(!brut.length)tDebut=t;tFin=t;brut.push(x)});
  dessinDemo();
  const stop=()=>{coups.ecouter(null);consigne=null};
  for(const type of TYPES)for(const b of ['G','D']){
    consigne={type,bras:b};passer=false;let n=0,refus=0,attente=performance.now();
    const titre=`${NOMS[type]}, main ${mainDe(b)}`;
    afficherConsigne(titre,'Regarde le modèle…',0,REPS);beep(520,.1,'triangle');await sleep(1500);brut.length=0;
    afficherConsigne(titre,AIDE[type]+', puis reviens en garde.',0,REPS);
    while(n<REPS&&!passer){
      await sleep(40);if(annule){stop();return}
      const t=performance.now();
      if(t-attente>9000){attente=t;afficherConsigne(titre,'Je ne vois pas de geste assez grand. Frappe plus fort, ou place la caméra plus bas, à hauteur du ventre.',n,REPS)}
      if(!brut.length||(t-tFin<550&&t-tDebut<1500))continue;
      // Un essai = élan + coup + retour. On garde la partie qui ressemble au coup demandé, le reste sert de contre-exemple.
      const cand=brut.filter(x=>x.bras===b&&x.pic>4).sort((p,q)=>noter(q)-noter(p));brut.length=0;
      if(!cand.length)continue;
      if(cand[0].pic>6||refus>=1){
        ex.push(exemple(cand[0],type));for(const z of cand.slice(1))ex.push(exemple(z,'rien'));
        n++;refus=0;attente=t;beep(760,.1,'triangle');afficherConsigne(titre,n<REPS?'Vu ! Encore une fois.':'Parfait.',n,REPS);
      }else{refus++;beep(240,.1,'triangle');afficherConsigne(titre,'Je l’ai mal vu. Refais-le en entier, bien franc.',n,REPS)}
    }
    await sleep(500);
  }
  if(!ex.some(e=>e.type!=='rien')){stop();$('appZone').hidden=true;afficherConsigne('Aucun coup appris','Je n’ai pas vu de coup. Place la caméra à hauteur du ventre, recule un peu, puis recommence.',0,0);return}
  consigne={type:'rien'};afficherConsigne('Maintenant, bouge sans frapper','Reste en garde, sautille, gigote : j’apprends à ignorer ça.',0,0);await sleep(1200);brut.length=0;
  for(let i=0;i<150;i++){await sleep(40);if(annule){stop();return}}
  for(const z of brut)ex.push(exemple(z,'rien'));
  stop();
  const r=fabriquer(ex);let ok=true;try{localStorage.setItem(cleCoups(),JSON.stringify(r.profil))}catch(e){ok=false}
  majJoueur();if(!ok)profilCoups=r.profil;
  beep(880,.25,'triangle');$('appZone').hidden=true;$('appFin').hidden=false;
  $('appTitre').textContent='C’est appris !';$('appSous').textContent=`${r.bons} coups sur ${r.total} se distinguent bien des autres.`;$('appPoints').innerHTML='';
  const c=Object.entries(r.confus).map(([a,b])=>`${NOMS[a]} ressemble trop à : ${NOMS[b].toLowerCase()}.`);
  $('appBilan').textContent=c.length?c.join(' ')+' Si le jeu les confond, recommence en exagérant la différence.':'Tu peux jouer. Si la caméra change de place, refais l’apprentissage.';
};
$('bApprendre2').addEventListener('click',()=>{$('labo').hidden=true;apprendre()});
const quitterApp=()=>{annule=true;piste=null;pc.hidden=true;signal('');seance=null;$('seaFin').hidden=true;coups.ecouter(null);$('apprend').hidden=true;G.mode='menu';screen('menu');majJoueur()};
$('bAppFin').addEventListener('click',quitterApp);
$('bAppJouer').addEventListener('click',()=>{$('apprend').hidden=true;choisir('boxe');play()});

/* ---------- apprentissage à partir de vidéos ---------- */
const film=$('film'),fc=$('vidCorps'),fx=fc.getContext('2d');
let lecture=0;
$('vidType').innerHTML=TYPES.map(t=>`<option value="${t}">${NOMS[t]}</option>`).join('')+'<option value="rien">Aucun coup (bouger, gigoter)</option>';
const majVideo=()=>{
  const n={};for(const e of (profilCoups?profilCoups.ex:[]))n[e.type]=(n[e.type]||0)+1;
  $('vidBilan').innerHTML=[...TYPES,'rien'].map(t=>`<li class="${n[t]?'on':''}"><span>${NOMS[t]}</span><b>${n[t]||0}</b></li>`).join('');
  $('bVidVider').hidden=!profilCoups;
};
const dire=t=>{$('vidEtat').textContent=t};
const ouvrirVideo=()=>{screen('none');G.mode='video';$('video').hidden=false;dire('Choisis le coup montré dans la vidéo, puis le fichier.');fx.fillStyle='#1B2A41';fx.fillRect(0,0,fc.width,fc.height);majVideo()};
$('bVideo').addEventListener('click',()=>{beep(600,.05);ouvrirVideo()});
$('bVidFin').addEventListener('click',()=>{lecture++;film.pause();$('video').hidden=true;G.mode='menu';screen('menu');majJoueur()});
$('bVidVider').addEventListener('click',()=>{lecture++;film.pause();try{localStorage.removeItem(cleCoups())}catch(e){}majJoueur();majVideo();dire('Exemples effacés : le jeu reprend ses exemples de base.')});
$('bVidFichier').addEventListener('click',()=>$('vidFichier').click());
$('vidFichier').addEventListener('change',async()=>{
  const f=$('vidFichier').files[0],type=$('vidType').value;$('vidFichier').value='';if(!f)return;
  const moi=++lecture,url=URL.createObjectURL(f);let images=0,vues=0;
  try{
    if(!iaPrete){dire('Chargement de l’IA…');await D.chargerIA();iaPrete=true}
    const seg=[],c2=creerCoups({surCoup:()=>{}});c2.ecouter(s=>seg.push(s));
    film.src=url;film.muted=true;
    await new Promise((ok,non)=>{film.onloadeddata=ok;film.onerror=()=>non(new Error('format'))});
    let dernierT=-1;
    const analyser=t=>{
      images++;let p=null;try{p=D.lirePose(film)}catch(e){}
      fx.fillStyle='#1B2A41';fx.fillRect(0,0,fc.width,fc.height);
      if(p){
        vues++;
        c2.image(t*1000+1000,p.points,film.videoWidth/Math.max(1,film.videoHeight));
        const r=ref;ref=null;peindrePose(fx,fc,p);ref=r;
      }
      if(images%10===0)dire(`Analyse : ${Math.round(100*t/Math.max(.1,film.duration))} %. Laisse cette page affichée.`);
    };
    await new Promise((ok,non)=>{
      const arret=()=>moi!==lecture;
      film.onended=ok;film.onerror=()=>non(new Error('format'));
      const suite=()=>{if(arret()||film.ended)return ok();if(film.currentTime!==dernierT){dernierT=film.currentTime;analyser(dernierT)}rvfc?film.requestVideoFrameCallback(suite):requestAnimationFrame(suite)};
      rvfc?film.requestVideoFrameCallback(suite):requestAnimationFrame(suite);
      film.play().catch(non);
      const veille=setInterval(()=>{if(arret()){clearInterval(veille);ok()}else if(film.ended)clearInterval(veille)},200);
    });
    if(moi!==lecture)return;
    const neufs=trier(seg,type);
    if(vues<images*.5||!vues){dire('Je vois mal le corps dans cette vidéo. Il faut une seule personne, de face, tête et épaules visibles.');return}
    if(!neufs.some(e=>e.type===type)){dire(`Je n’ai trouvé aucun geste qui ressemble à : ${NOMS[type].toLowerCase()}. Vérifie le coup choisi, et que la personne est filmée de face.`);return}
    // On ajoute aux exemples déjà appris, en gardant les plus récents de chaque sorte.
    const par={};for(const e of [...neufs,...(profilCoups?profilCoups.ex:[])])(par[e.type]=par[e.type]||[]).push(e);
    const r=fabriquer(Object.values(par).flatMap(l=>l.slice(0,40)));profilCoups=r.profil;
    let ok=true;try{localStorage.setItem(cleCoups(),JSON.stringify(r.profil))}catch(e){ok=false}
    majVideo();beep(880,.2,'triangle');
    const c=Object.entries(r.confus).map(([a,b])=>`${NOMS[a]} ressemble parfois à : ${NOMS[b].toLowerCase()}.`).join(' ');
    dire(`${neufs.filter(e=>e.type===type).length} exemples ajoutés. ${c}${ok?'':' Attention : ils n’ont pas pu être enregistrés pour la prochaine fois.'}`);
  }catch(e){if(moi===lecture)dire(e&&e.message==='format'?'Chrome ne sait pas lire cette vidéo. Essaie un fichier MP4 (H.264) ou WebM.':'L’analyse a échoué : '+(e&&e.message||e))}
  finally{URL.revokeObjectURL(url)}
});

/* ---------- séance d'enregistrement : coups demandés au bip, puis analyse ---------- */
const SEA_REPS=4,SEA_ECART=2100;
const SEA_CYCLE=2900;
// Piste façon jeu de rythme : chaque coup glisse vers le cercle, on frappe quand il est dedans.
const pc=$('appPiste'),px2=pc.getContext('2d');let piste=null;
const COURT={'direct-tete':'Direct tête','direct-corps':'Direct corps','crochet-tete':'Crochet tête','crochet-corps':'Crochet corps',uppercut:'Uppercut'};
const dessinPiste=()=>{
  if(G.mode!=='seance'){pc.hidden=true;return}
  requestAnimationFrame(dessinPiste);pc.hidden=!piste;if(!piste)return;
  // Main gauche : le coup arrive par la gauche. Main droite : il arrive par la droite.
  const x=px2,w=pc.width,h=pc.height,cy=h*.42,R=h*.3,n=performance.now(),xc=s=>w/2+s*R*1.5;
  x.fillStyle='#1B2A41';x.fillRect(0,0,w,h);x.fillStyle='#33425C';x.fillRect(0,cy-5,w,10);
  const t0=piste.notes[0],coup=n>=piste.t&&n-piste.t<350;
  for(const s of [-1,1]){
    const moi=t0&&(t0.bras==='G'?-1:1)===s;
    x.fillStyle=coup&&moi?'#2E9E3F':'#0F1A2B';x.beginPath();x.arc(xc(s),cy,R*(coup&&moi?1.25:1.12),0,7);x.fill();x.strokeStyle='#fff';x.lineWidth=6;x.stroke();
    x.fillStyle='rgba(255,255,255,.55)';x.textAlign='center';x.textBaseline='middle';x.font=`800 ${R*.8}px 'Baloo 2',sans-serif`;x.fillText(s<0?'G':'D',xc(s),cy+2);
  }
  piste.notes.forEach((q,i)=>{
    const dt=(piste.t+i*piste.pas-n)/1000,s=q.bras==='G'?-1:1,X=xc(s)+s*Math.max(0,dt)*190;if(X>w+R||X<-R||dt<-.35)return;
    const z=dt<0?1+dt*2:1;x.globalAlpha=dt<0?Math.max(0,1+dt/.35):1;
    x.fillStyle=COULEURS[q.type][0];x.beginPath();x.arc(X,cy,R*.95*z,0,7);x.fill();
    symbole(x,X,cy,R*.95*z,q.type,q.bras);
    x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';x.font=`700 ${h*.17}px 'Baloo 2',sans-serif`;x.fillText(COURT[q.type],Math.max(R*1.6,Math.min(w-R*1.6,X)),h*.88);x.globalAlpha=1;
  });
};
const signal=(t,cl='')=>{const e=$('appSignal');e.hidden=!t;e.textContent=t||'';e.className=cl};
const faireSeance=async()=>{
  if(!(await demarrerCamera()))return;
  G.input='cam';garderEcranAllume();await calibrer(true);
  screen('none');annule=false;passer=false;G.mode='seance';demoT0=-1e9;$('apprend').hidden=false;$('appFin').hidden=true;$('seaFin').hidden=true;$('appZone').hidden=false;
  const brut=[],c2=creerCoups({surCoup:()=>{}});c2.ecouter(x=>brut.push(x));
  const s=seance={actif:true,t0:performance.now(),images:[],vus:[],essais:[]};
  coups.remise();piste=null;dessinDemo();dessinPiste();
  const pause=async ms=>{const fin=performance.now()+ms;while(performance.now()<fin){if(annule||passer)return;await sleep(25)}};
  // Un essai : « 2 », « 1 » (sons graves), puis FRAPPE (son aigu + vert + le modèle frappe), puis retour en garde.
  const demander=async(type,bras,serie,suite,pas)=>{
    piste={t:performance.now()+1200,pas,notes:suite};
    signal('2','attente');beep(330,.08,'triangle',.05);await pause(600);if(annule||passer)return;
    signal('1','attente');beep(330,.08,'triangle',.05);await pause(600);if(annule||passer)return;
    demoT0=performance.now();s.essais.push({t:Math.round(demoT0-s.t0),type,bras,serie});signal('FRAPPE !','go');beep(990,.22,'square',.09);await pause(800);
    signal('En garde','repos');await pause(900);
  };
  const montrer=async()=>{signal('Regarde, ne bouge pas','regarde');for(let i=0;i<2&&!annule&&!passer;i++){demoT0=performance.now();await pause(1500)}};
  const ordre=TYPES.flatMap(type=>['G','D'].map(bras=>({type,bras})));
  for(let i=0;i<ordre.length;i++){
    const {type,bras}=ordre[i],titre=`${NOMS[type]}, main ${mainDe(bras)}`;
    consigne={type,bras};passer=false;
    afficherConsigne(titre,`Série ${i+1} sur ${ordre.length+2}. Reste en garde de trois quarts. Regarde d’abord le modèle, puis frappe en même temps que lui, au « FRAPPE ! ».`,0,SEA_REPS);await montrer();
    for(let n=0;n<SEA_REPS&&!passer&&!annule;n++){afficherConsigne(titre,'Frappe quand c’est vert, en même temps que le modèle.',n,SEA_REPS);await demander(type,bras,'serie',Array(SEA_REPS-n).fill({type,bras}),SEA_CYCLE)}
    piste=null;
    if(annule)return;
  }
  // Coups mélangés : plus proche d'une vraie partie.
  passer=false;const mel=[...ordre].sort(()=>Math.random()-.5);
  consigne=null;afficherConsigne('Coups mélangés',`Série ${ordre.length+1} sur ${ordre.length+2}. Lis le coup affiché, puis frappe au « FRAPPE ! ».`,0,mel.length);signal('Prépare-toi','regarde');await pause(3000);
  for(let n=0;n<mel.length&&!passer&&!annule;n++){consigne=mel[n];afficherConsigne(`${NOMS[mel[n].type]}, main ${mainDe(mel[n].bras)}`,'Prépare ce coup, frappe quand c’est vert.',n,mel.length);piste={t:performance.now()+1900,pas:SEA_CYCLE+700,notes:mel.slice(n)};await pause(700);await demander(mel[n].type,mel[n].bras,'melange',mel.slice(n),SEA_CYCLE+700)}
  piste=null;
  if(annule)return;
  passer=false;consigne={type:'rien'};afficherConsigne('Bouge sans frapper',`Dernière série. Sautille, gigote, lève et baisse ta garde pendant 12 secondes.`,0,0);signal('Bouge !','go');await pause(1500);
  const r0=Math.round(performance.now()-s.t0);await pause(12000);if(annule)return;
  s.repos=[r0,Math.round(performance.now()-s.t0)];s.actif=false;consigne=null;signal('');beep(880,.3,'triangle');
  analyserSeance(s);
};
// Rejoue les positions enregistrées pour en tirer les exemples du joueur.
const exemplesDeFichier=(s,asp)=>{
  const gestes=[],c=creerCoups({surCoup:()=>{},meneur:()=>(s.garde?s.garde==='gaucher':gaucher)?'D':'G'});c.ecouter(x=>gestes.push(x));
  for(const f of s.images){const P=[];for(let i=0;i<25;i++)P.push({x:f[1+i*3]/1000,y:f[2+i*3]/1000,v:f[3+i*3]/100});c.image(f[0],P,asp)}
  return exemplesDeSeance(gestes,s.essais);
};
$('bCharger').addEventListener('click',()=>$('seaCharger').click());
$('seaCharger').addEventListener('change',async()=>{
  const f=$('seaCharger').files[0];$('seaCharger').value='';if(!f)return;const e=$('chargerEtat');e.hidden=false;
  try{
    e.textContent='Lecture de la séance…';const s=JSON.parse(await f.text());
    if(s.format!=='gamera-seance-1'||!Array.isArray(s.images)||!Array.isArray(s.essais))throw new Error('format');
    await sleep(30);const r=fabriquer(exemplesDeFichier(s,+s.aspect||4/3));if(!r.total)throw new Error('vide');
    let ok=true;try{localStorage.setItem(cleCoups(),JSON.stringify(r.profil))}catch(x){ok=false}majJoueur();if(!ok)profilCoups=r.profil;
    beep(880,.2,'triangle');e.textContent=`Séance apprise : ${r.total} coups, pour le joueur ${enfant?'enfant':'adulte'}.${ok?'':' Elle ne sera gardée que pour cette fois.'}`;
  }catch(x){e.textContent=x.message==='vide'?'Aucun coup trouvé dans cette séance.':'Ce fichier n’est pas une séance d’enregistrement.'}
});
const analyserSeance=s=>{
  const asp=V.videoWidth/Math.max(1,V.videoHeight);
  // Chaque coup demandé : ce que le moteur a répondu entre le bip et le bip suivant.
  const res={};let bons=0,vus=0,trop=0;const pris=new Set();
  for(const e of s.essais){
    const k=e.bras+e.type,o=res[k]=res[k]||{type:e.type,bras:e.bras,n:0,ok:0,autres:{}};o.n++;
    const l=s.vus.filter(v=>v.type&&v.t>e.t-350&&v.t<e.t+900&&!pris.has(v)),v=l.find(v=>v.bras===e.bras&&v.type===e.type)||l.find(v=>v.bras===e.bras)||l[0];
    if(v){vus++;pris.add(v)}
    if(v&&v.bras===e.bras&&v.type===e.type){o.ok++;bons++}
    else{
      const rj=s.vus.find(q=>!q.type&&q.bras===e.bras&&q.t>e.t-350&&q.t<e.t+900),m=v?(v.bras!==e.bras?'autre main':NOMS[v.type].toLowerCase()):rj?`ignoré, ${rj.raison}`:'rien vu';
      o.autres[m]=(o.autres[m]||0)+1;
    }
  }
  trop=s.vus.filter(v=>v.type&&!pris.has(v)).length;
  const ex=exemplesDeFichier(s,asp);
  s.exemples=ex;s.actif=false;
  $('appZone').hidden=true;$('seaFin').hidden=false;$('appPoints').innerHTML='';
  $('appTitre').textContent='Séance terminée';
  $('appSous').textContent=`${bons} coups bien reconnus sur ${s.essais.length} · ${vus} vus · ${trop} en trop`;
  $('seaBilan').innerHTML=Object.values(res).map(o=>`<li class="${o.ok===o.n?'on':''}"><span>${NOMS[o.type]}, ${mainDe(o.bras)}</span><b>${o.ok}/${o.n}</b><em>${Object.entries(o.autres).map(([m,n])=>`${n} × ${m}`).join(', ')}</em></li>`).join('');
  $('bSeaApprendre').disabled=!ex.some(e=>e.type!=='rien');$('bSeaApprendre').textContent='Améliorer mon profil';
  s.garde=gaucher?'gaucher':'droitier';s.fichier={format:'gamera-seance-1',version:26,date:new Date().toISOString(),joueur:enfant?'enfant':'adulte',sensibilite:sensi,garde:gaucher?'gaucher':'droitier',aspect:+asp.toFixed(3),profilAppris:!!profilCoups,profil:profilCoups,essais:s.essais,repos:s.repos,vus:s.vus,images:s.images};
};
$('bSeance').addEventListener('click',()=>{beep(600,.05);faireSeance()});
$('bSeaFichier').addEventListener('click',()=>{
  if(!seance||!seance.fichier)return;
  const a=document.createElement('a'),u=URL.createObjectURL(new Blob([JSON.stringify(seance.fichier)],{type:'application/json'}));
  a.href=u;a.download=`gamera-seance-${seance.fichier.date.slice(0,16).replace(/[:T]/g,'-')}.json`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);
});
$('bSeaApprendre').addEventListener('click',()=>{
  if(!seance||!seance.exemples)return;
  const r=fabriquer(seance.exemples);profilCoups=r.profil;let ok=true;try{localStorage.setItem(cleCoups(),JSON.stringify(r.profil))}catch(e){ok=false}
  $('bSeaApprendre').disabled=true;$('bSeaApprendre').textContent=ok?'Profil amélioré':'Profil amélioré pour cette fois';beep(880,.2,'triangle');
});
