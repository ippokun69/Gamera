import * as D from './detection.js?v=94';
import {creerRythme} from './rythme.js?v=94';
import {creerRing} from './ring.js?v=94';
import {creerDuel,ATTAQUES,VOL,RETOUR} from './duel.js?v=94';
import {creerActeur,IMPACT} from './acteur.js?v=94';
import {creerDefense} from './defense.js?v=94';
import {lireMix,reglerMix,allure,doser,estCoup,lire as lireDosage,regler as reglerDosage} from './dosage.js?v=94';
import {creerFilm,possible as filmPossible} from './film.js?v=94';
import {STYLES,NOMS_STYLE} from './adversaires.js?v=94';
import {creerSons} from './sons.js?v=94';
import {creerFusion} from './fusion3d.js?v=94';
import {creerSeconde,possible as secondePossible} from './seconde.js?v=94';
import {creerJoycons,possible as joyconPossible} from './joycon.js?v=94';
import {COUPS as A_COPIER,modeleDe,mesure,comparer} from './comparer.js?v=94';
import {creerMocap,creerStable} from './bras.js?v=94';
import {creerNavigation} from './navigation.js?v=94';
import {creerAdaptation} from './adapte.js?v=94';
import {creerParties} from './partie.js?v=94';
import {creerAimant} from './aimant.js?v=94';
import {creerCoups,creerRetour,exemple,exemplesDeSeance,fabriquer,demo,symbole,TYPES,NOMS,COULEURS} from './coups.js?v=94';

const $=i=>document.getElementById(i);
const cv=$('game'),c=cv.getContext('2d');
let W=0,H=0;
const fit=()=>{const r=Math.min(D.MOBILE?1.5:2,devicePixelRatio||1);W=cv.clientWidth;H=cv.clientHeight;cv.width=W*r;cv.height=H*r;c.setTransform(r,0,0,r,0,0)};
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
  if(G.jeu==='boxe'){boxe.maj(dt);if(parties.active)parties.suivre(duel.B);return}
  G.speed=Math.min(.85,.32+G.dist*.0009);
  G.dist+=G.speed*dt*12;
  G.px+=(G.lane-G.px)*Math.min(1,dt*20);
  G.jumpT=Math.max(0,G.jumpT-dt);G.crouchT=Math.max(0,G.crouchT-dt);
  if(G.jumpBuf>0){G.jumpBuf=Math.max(0,G.jumpBuf-dt);if(G.jumpT===0&&G.jumpBuf>0)jump()}
  G.hurt=Math.max(0,G.hurt-dt);G.shake=Math.max(0,G.shake-dt);
  G.spawn-=dt;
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
    if(o.ko){c.fillStyle='#FFD23F';c.font=`800 ${u*.6}px 'Barlow Condensed',sans-serif`;c.textAlign='center';c.fillText('POW !',0,-u*1.3);c.textAlign='left'}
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
  c.font=`800 ${s}px 'Barlow Condensed',sans-serif`;c.textBaseline='top';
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
  if(G.mode!=='play')return;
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
  c.font=`800 ${s}px 'Barlow Condensed',sans-serif`;c.textBaseline='middle';c.textAlign='center';
  const tw=c.measureText(t).width,w=tw+s*(ic.length>1?4.4:3.4),dec=ic.length>1?0:s*.8;
  c.fillStyle=tot?'rgba(27,42,65,.88)':ACTIONS[o.k][0];rr(cx-w/2,cy-s*.85,w,s*1.7,s*.85);c.fill();c.strokeStyle='#fff';c.lineWidth=s*.09;c.stroke();
  c.fillStyle='#fff';c.fillText(t,cx+dec,cy+s*.06);
  if(ic.length>1){icone(cx-w/2+s*1.1,cy,s*.6,'gauche');icone(cx+w/2-s*1.1,cy,s*.6,'droite')}else icone(cx-w/2+s*1.15,cy,s*.6,ic[0]);
  c.textAlign='left';c.textBaseline='top';
};
// Curseur de position : où se tient le joueur, en vrai, par rapport aux trois couloirs. La barre est alignée sur la piste :
// arrivé au bord d'une case, on change de couloir. Le rond est vert quand on est bien au milieu.
const place={x:null,vu:0,x_:0};
const placer=(off,seuil,retour,v,libre)=>{
  // Pour revenir au milieu, il faut s'en approcher davantage que pour le quitter : le bord affiché est toujours le vrai.
  const bg=!libre&&v===0?retour:seuil,bd=!libre&&v===2?retour:seuil,b=off<0?bg:bd,a=Math.abs(off);
  place.x=Math.sign(off)*(a<=b?a/b/3:Math.min(1,1/3+(a-b)/seuil*.45));place.centre=a<retour;place.libre=libre;place.t=performance.now();
};
const drawCurseur=()=>{
  if(G.mode!=='play'||G.input!=='cam'||place.x==null)return;
  const vu=performance.now()-place.t<400;place.x_+=(place.x-place.x_)*.35;
  const cx=W/2,l=half(1)*.985,h=Math.max(14,H*.026),y=H-h*1.15,r=h*.95;
  c.save();c.globalAlpha=vu?1:.45;
  c.fillStyle='rgba(27,42,65,.82)';rr(cx-l,y-h/2,l*2,h,h/2);c.fill();
  c.save();rr(cx-l,y-h/2,l*2,h,h/2);c.clip();
  if(!place.libre){c.fillStyle='rgba(255,210,63,.55)';c.fillRect(cx+(G.lane-1.5)*l*2/3,y-h/2,l*2/3,h);c.fillStyle='rgba(255,255,255,.75)';for(const k of [-1,1])c.fillRect(cx+k*l/3-h*.07,y-h/2,h*.14,h)}
  c.fillStyle='#fff';c.fillRect(cx-h*.1,y-h/2,h*.2,h);c.restore();
  c.strokeStyle='#fff';c.lineWidth=Math.max(2,h*.12);rr(cx-l,y-h/2,l*2,h,h/2);c.stroke();
  const x=cx+place.x_*(l-r);c.fillStyle=place.centre?'#7BC950':'#F26B1D';c.beginPath();c.arc(x,y,r,0,7);c.fill();c.lineWidth=Math.max(3,h*.2);c.stroke();
  c.restore();
};
const draw=()=>{
  if(G.jeu==='boxe'){const a=['play','pause','pausePC','over'].includes(G.mode);if(enRythme){const p=G.mode==='pause'||G.mode==='pausePC';if(p!==!!rythme.B.enPause)rythme.pause(p)}if(coach3)dessinerCoach();if(combat3)dessinerCombat3();if(enRythme)rythme.dessin(a,!!coach3);else if(combat3)duel.dessin(a&&!avatar.libre,oeil);else rythme.dessin(false);return}
  c.save();
  if(G.shake>0)c.translate((Math.random()-.5)*14*G.shake,(Math.random()-.5)*14*G.shake);
  drawWorld();
  for(const o of [...G.deco].sort((a,b)=>b.d-a.d))if(o.d>-.05)drawDeco(o);
  const list=[...G.objs].sort((a,b)=>b.d-a.d);
  drawAlertes(list);
  for(const o of list)if(o.d>0)drawObj(o);
  for(const o of list)drawPanneau(o);
  drawPlayer();
  for(const o of list)if(o.d<=0)drawObj(o);
  drawConsigne();
  c.restore();
  drawCurseur();drawHud();
};

const rythme=creerRythme({c,couleurs:COULEURS,symbole,taille:()=>[W,H],beep,fin:()=>over(),contexte:()=>{try{return ac=ac||new AudioContext()}catch(e){return null}}});
// Boxe et Rythme partagent la caméra, les manettes et la reconnaissance ; « boxe » est le jeu en cours.
const sons=creerSons(()=>{try{return ac=ac||new AudioContext()}catch(e){return null}});
// L'adversaire : un style choisi, ou une surprise à chaque combat (jamais deux fois le même de suite)
var styleVoulu='surprise',styleVu=null;try{const v=localStorage.getItem('c3c-style');if(NOMS_STYLE.includes(v))styleVoulu=v}catch(e){}
const prochainStyle=()=>{if(styleVoulu!=='surprise')return styleVu=styleVoulu;const l=NOMS_STYLE.filter(x=>x!==styleVu);return styleVu=l[Math.random()*l.length|0]};
const duel=creerDuel({c,couleurs:COULEURS,symbole,taille:()=>[W,H],beep,style:prochainStyle,fin:()=>over()});
var enRythme=false,boxe=duel;try{enRythme=localStorage.getItem('c3c-rythme')==='oui'}catch(e){}if(enRythme)boxe=rythme;
G.jeu='course';try{if(localStorage.getItem('c3c-jeu')==='boxe')G.jeu='boxe'}catch(e){}
let last=performance.now();
// ---------- filmer un combat entier ----------
const film=creerFilm();var filmer=false,combatFilme=null;try{filmer=localStorage.getItem('c3c-film')==='oui'}catch(e){}
const majFilm=()=>{if(!$('bFilmer'))return;$('bFilmer').textContent=filmer?'Filmer mes combats : oui':'Filmer mes combats : non';$('filmTip').hidden=!filmer||G.jeu!=='boxe'};
$('bFilmer').addEventListener('click',()=>{filmer=!filmer;try{localStorage.setItem('c3c-film',filmer?'oui':'non')}catch(e){}beep(500,.05,'triangle',.05);majFilm()});if(!filmPossible())$('bFilmer').remove();else majFilm();
// ---------- deuxième caméra, seulement pour enregistrer ----------
const seconde=secondePossible()&&!D.MOBILE?creerSeconde(D.BASE):null;var cam2=null;try{cam2=JSON.parse(localStorage.getItem('c3c-cam2')||'null')}catch(e){}
var cam1=null;try{cam1=localStorage.getItem('c3c-cam1')||null}catch(e){}
const camPrincipale=()=>{try{return V.srcObject.getVideoTracks()[0].getSettings().deviceId}catch(e){return cam1}};
const majCam2=()=>{$('bCam2').textContent='2e caméra : '+(cam2?cam2.nom.replace(/\s*\(.*$/,'').slice(0,22):'non')};
if(!seconde)$('bCam2').remove();else{
  majCam2();
  $('bCam2').addEventListener('click',async()=>{
    beep(500,.05,'triangle',.05);$('err').textContent='';
    try{
      if(!cam1){const f=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'}});cam1=f.getVideoTracks()[0].getSettings().deviceId||null;f.getTracks().forEach(t=>t.stop());try{localStorage.setItem('c3c-cam1',cam1||'')}catch(e){}}
      const l=await seconde.lister(camPrincipale());
      const i=cam2?l.findIndex(d=>d.nom===cam2.nom):-1;cam2=l[i+1]||null;seconde.fermer();
      if(!l.length)$('err').textContent='Aucune autre caméra trouvée. Branche ou connecte la deuxième, puis réessaie.';
    }catch(e){cam2=null;$('err').textContent='Impossible de lire la liste des caméras : '+e.message}
    try{localStorage.setItem('c3c-cam2',JSON.stringify(cam2))}catch(e){}
    if(cam2&&!filmer){filmer=true;try{localStorage.setItem('c3c-film','oui')}catch(e){}majFilm()}majCam2();
  });
}
// « Moi en 3D » : les deux caméras servent vraiment, pour calculer la profondeur
const fusion=creerFusion();
const ouvrirCam2=async()=>{try{const l=await seconde.lister(camPrincipale()),d=l.find(x=>x.nom===cam2.nom)||l.find(x=>x.id===cam2.id);if(d){await seconde.ouvrir(d.id,d.nom);await seconde.chauffer()}}catch(e){console.warn('[2e caméra]',e)}};
// Une seule écoute, tant que la 2e caméra est ouverte : elle sert à la profondeur, et à l'enregistrement quand on filme un combat
const suivreCam2=()=>{if(!seconde||!seconde.active)return;seconde.ecouter((t,p,w)=>{const[l,h]=seconde.taille();if(w)fusion.autre(t,p,w,l/Math.max(1,h));
  const s=seance;if(!s||!s.combat||!s.actif||!s.images2)return;const e=n=>Math.round(n*1e4),f=[Math.round(t-s.t0)];for(let i=0;i<25;i++)f.push(e(1-p[i][0]),e(p[i][1]),Math.round(p[i][2]*100));if(w)for(let i=11;i<=16;i++)f.push(...w[i].map(x=>Math.round(x*1000)));s.images2.push(f)})};
const fusionner=(now,p,pts)=>{
  if(G.mode!=='perso'&&!combat3||!seconde||!seconde.active||!p.monde)return;const n=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)},seul={};for(const c of['G','D']){const r=mocap.res[c];if(r&&r.h)seul[c]=[n(r.h),n(r.a)]}
  const f=fusion.principale(now,pts.map(q=>[1-q.x,q.y,q.v]),p.monde.map(q=>[q.x,q.y,q.z]),aspect(),seul);if(!f)return;
  for(const c of['G','D']){const r=mocap.res[c],d=f[c];if(!r||!d)continue;const L=mocap.longueurs[c],o=mocap.ref[c];r.h=d[0];r.a=d[1];r.zh=d[0][2];r.za=d[1][2];r.net=true;r.dir=null;r.brut=(L[0]*r.zh+L[1]*r.za)/(L[0]+L[1]);r.av=Math.max(-.2,Math.min(1.15,(r.brut-o.garde)/Math.max(.2,o.tendu-o.garde)));avancees[c]=Math.max(0,r.av);const T=avatar&&avatar.acteur&&avatar.acteur.tendu;if(combat3&&T&&T[c==='G'?'D':'G'])T[c==='G'?'D':'G'].a=avancees[c]}
  // l'orientation des épaules vient aussi des deux vues
  if(f.epaules!=null){const m=p.monde=p.monde.slice(),dx=Math.max(.05,Math.abs(m[11].x-m[12].x)),z=Math.tan(Math.max(-1.35,Math.min(1.35,f.epaules)))*dx/2,c=(m[11].z+m[12].z)/2;m[11]={...m[11],z:c+z};m[12]={...m[12],z:c-z}}
};
// Son image s'affiche sous celle de la première caméra, avec le squelette pendant un enregistrement.
const dbg2=$('dbg2'),d2=dbg2.getContext('2d');let tCam2=0;
const montrerCam2=()=>{
  const v=seconde&&camOn&&(G.mode==='perso'||voirCam&&!$('dbg').hidden)?seconde.video:null;if(dbg2.hidden===!!v)dbg2.hidden=!v;dbg2.classList.toggle('perso',G.mode==='perso');if(!v)return;const n=performance.now();if(n-tCam2<33)return;tCam2=n;
  const h=Math.round(dbg2.width*v.videoHeight/v.videoWidth)||240;if(dbg2.height!==h)dbg2.height=h;d2.save();d2.translate(dbg2.width,0);d2.scale(-1,1);d2.drawImage(v,0,0,dbg2.width,h);const p=seconde.points;
  if(p){d2.strokeStyle='#8FD3FF';d2.lineWidth=3;d2.lineCap='round';d2.beginPath();for(const[a,b]of OS){const A=p[a],B=p[b];if(!A||!B||A[2]<.4||B[2]<.4)continue;d2.moveTo(A[0]*dbg2.width,A[1]*h);d2.lineTo(B[0]*dbg2.width,B[1]*h)}d2.stroke()}d2.restore();
  if(!seconde.voit){d2.fillStyle='rgba(16,21,42,.72)';d2.fillRect(0,h*.36,dbg2.width,h*.28);d2.fillStyle='#FFD23F';d2.font=`700 ${Math.round(dbg2.width*.052)}px 'Barlow Condensed',sans-serif`;d2.textAlign='center';d2.textBaseline='middle';d2.fillText('Elle ne te voit pas.',dbg2.width/2,h*.45);d2.fillText('Déverrouille le téléphone ?',dbg2.width/2,h*.55)}
};
// Avant le combat : on l'ouvre si elle est là. Si elle manque, on joue normalement.
const preparerCam2=async()=>{
  if(!seconde||!cam2||enRythme||G.jeu!=='boxe'||G.input!=='cam'){seconde?.fermer();return}if(seconde.active){suivreCam2();return}
  await ouvrirCam2();suivreCam2();
};
const debutFilm=()=>{combatFilme=null;$('bEtude').hidden=true;$('eA').textContent='';if(G.jeu==='boxe'&&!enRythme&&G.input==='cam')parties.commencer({version:94,telephone:D.MOBILE,angle:cote20?20:0,garde:gaucher?'gaucher':'droitier',aspect:+aspect().toFixed(3),vue:vueFps?'fps':'3e',sensibilite:sensi,seances:nbSeances(),appris:adaptation.total,ajuste:!!(adaptation.bilan&&adaptation.bilan.W),joycons:['G','D'].filter(c=>joy.actif(c)).length,ia:[D.mode,D.modele],ecran:[innerWidth,innerHeight]});$('bFilm').hidden=$('bMesures').hidden=true;if(!filmer||enRythme||G.jeu!=='boxe')return;if(!film.commencer())return;seance=G.input==='cam'?{actif:true,combat:true,t0:performance.now(),images:[],vus:[],essais:[]}:null;
  if(seance&&seconde&&cam2)seance.images2=[]};
const finFilm=async()=>{
  if(!film.actif)return;const s=seance&&seance.combat?seance:null;if(s){s.actif=false;seance=null}const e=film.evenements(),video=await film.arreter();if(!video)return;
  combatFilme={video,date:new Date().toISOString().slice(0,16).replace(/[:T]/g,'-'),mesures:s?{format:'gamera-combat-1',version:94,angle:cote20?20:0,garde:gaucher?'gaucher':'droitier',aspect:+aspect().toFixed(3),vue:vueFps?'fps':'3e',sensibilite:sensi,profil:!!profilCoups,seances:nbSeances(),ia:{mode:D.mode,modele:D.modele,ms:Math.round(D.duree),ips:fps},bilan:{score:duel.B.score,touches:duel.B.reussis,bloques:duel.B.bloques,feintes:duel.B.feintes,issue:duel.B.issue,esquives:duel.B.esquives,parades:duel.B.parades,pris:duel.B.pris,contres:duel.B.contres},evenements:e,calib:{longueurs:mocap.longueurs,ref:mocap.ref},impacts:s.impacts||[],vus:s.vus,imu:s.imu||[],rapports:s.rapports||[],images:s.images,...(s.images2&&s.images2.length>60?{camera2:{nom:seconde.nom,taille:seconde.taille(),precision:1e4,ips:seconde.ips},images2:s.images2}:{})}:null};
  $('bFilm').textContent=`Télécharger la vidéo (${Math.max(1,Math.round(video.size/1e6))} Mo)`;$('bFilm').hidden=false;$('bMesures').hidden=!combatFilme.mesures;
  if(cam2){const m=combatFilme.mesures,n=m&&m.images2?m.images2.length:0;$('bMesures').textContent=n?'Télécharger les mesures (2 caméras)':'Télécharger les mesures';if(!n)$('eS').textContent+=' · 2e caméra non enregistrée'}
};
$('bFilm').addEventListener('click',()=>{const c=combatFilme;if(!c)return;const a=document.createElement('a'),u=URL.createObjectURL(c.video);a.href=u;a.download=`gamera-film-${c.date}.${c.video.type.includes('mp4')?'mp4':'webm'}`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),20000);c.pris=true;if(c.mesures)$('bMesures').hidden=false});
// Envoyer les dernières parties : la feuille de partage du téléphone, ou un téléchargement
$('bEtude').addEventListener('click',async()=>{
  const l=await parties.lire();if(!l.length)return;const nom=`gamera-parties-${new Date().toISOString().slice(0,16).replace(/[:T]/g,'-')}.txt`,f=new File([JSON.stringify({format:'gamera-parties-1',parties:l})],nom,{type:'text/plain'});
  try{if(D.MOBILE&&navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:'Parties Gamera'});return}}catch(e){if(e&&e.name==='AbortError')return}
  const a=document.createElement('a'),u=URL.createObjectURL(f);a.href=u;a.download=nom;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),20000);
});
$('bMesures').addEventListener('click',()=>{const c=combatFilme;if(c&&c.mesures)telecharger(`gamera-combat-${c.date}.json`,c.mesures)});
// Vitesse réelle pendant le jeu : si l'image reste sous 27 par seconde pendant 4 s, la 3D s'allège toute seule, en deux temps.
const cadence_={n:0,ms:0,poses:0,fn:0,fms:0,niveau:0};
const mesurerVitesse=ms=>{if(G.mode!=='play')return;if(ms<1000){cadence_.n++;cadence_.ms+=ms;cadence_.fn++;cadence_.fms+=ms}if(cadence_.fms>4000){if(cadence_.fn*1000/cadence_.fms<27&&combat3&&cadence_.niveau<2&&avatar)avatar.alleger(++cadence_.niveau);cadence_.fn=cadence_.fms=0}};
const direVitesse=()=>cadence_.ms>3000?`Vitesse : ${Math.round(cadence_.n*1000/cadence_.ms)} images/s, ${Math.round(cadence_.poses*1000/cadence_.ms)} suivis/s${cadence_.niveau?', mode léger':''} (${D.mode} ${D.modele}, ${Math.round(D.duree)} ms)`:'';
// Sur téléphone, le suivi du corps passe avant l'image : 30 images par seconde au plus, et 20 si le suivi tombe sous 14.
let ecartImages=30;
const loop=now=>{requestAnimationFrame(loop);if(now-last<(D.MOBILE?ecartImages:11))return;const dt=Math.min(.05,(now-last)/1000);mesurerVitesse(now-last);last=now;update(dt);if(G.mode!=='perso'&&G.mode!=='anim')draw();if(film.actif){const p=G.mode==='pausePC'||G.mode==='pause';film.pause(p);if(!p)film.image({fond:combat3?$('persoVue'):null,jeu:cv,camera:G.input==='cam'?V:null,points:dernierePose&&dernierePose.points,camera2:seconde&&seconde.video,points2:seconde&&seconde.points,B:duel.B,posture:avatar&&avatar.posture})}montrerCam2();document.body.classList.toggle('sanscam',!camOn);document.body.classList.toggle('libre',G.mode==='over'&&combat3&&avatar.libre);document.body.classList.toggle('joue',G.mode==='play'||G.mode==='pause')};
requestAnimationFrame(loop);

/* ---------- écrans ---------- */
const ov=$('ov'),menu=$('menu'),msg=$('msg'),end=$('end');
const screen=n=>{document.body.dataset.ecran=n;if(n==='menu'){sousMenu('mAccueil');fermerCombat3();if(rythme.B.enPause)rythme.pause(false);rythme.arreter()}ov.hidden=n==='none';menu.hidden=n!=='menu';msg.hidden=n!=='msg';end.hidden=n!=='end';if(n!==ecranVu){ecranVu=n;nav?.ecran()}};
var ecranVu='',nav=null;
const ECRANS=['mAccueil','mReglages','mAide','mAtelier'];
const sousMenu=id=>{for(const e of ECRANS)$(e).hidden=e!==id;document.body.dataset.menu=id;const f=$('filmTip');f.classList.toggle('hors',id!=='mAccueil');menu.scrollTop=0;nav?.ecran()};
const say=(a,b='')=>{screen('msg');$('mBig').textContent=a;$('mSub').textContent=b};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// Combat à la 3e personne : la scène 3D passe derrière le jeu, qui ne dessine plus que les cibles et les points.
var combat3=false,vueFps=matchMedia('(pointer:coarse)').matches,lecteurAdv=null,lecteurMoi=null,t3=0;try{const v=localStorage.getItem('c3c-vue');if(v)vueFps=v==='fps'}catch(e){}
// ---------- le coach du mode rythme ----------
var coach3=null,coachPret=null;
const fermerCoach=()=>{if(!coach3)return;coach3=null;avatar.vueCoach=false;avatar.gantsCoach=null;const p=$('persoVue');p.classList.remove('fond');$('perso').prepend(p);avatar.remise();majMiroir()};
const ouvrirCoach=async()=>{
  if(coach3)return;if(!(await preparerAvatar())||!avatar.aModele){$('err').textContent='';return}
  try{if(!coachPret){const[m,k]=await Promise.all([import('./animations.js?v=94'),import('./coach.js?v=94')]);coachPret=k.creerCoach(m.creerLecteur(avatar.V),ANIM_COUP)}}catch(e){console.warn('[coach]',e);return}
  avatar.remise();avatar.guide=null;avatar.vueCoach=true;coach3=coachPret;const p=$('persoVue');p.classList.add('fond');document.body.insertBefore(p,cv);t3=performance.now();
};
const dessinerCoach=()=>{
  const n=performance.now(),dt=Math.min(.1,(n-t3)/1000);t3=n;const{P,actif}=coach3.pose(rythme.B,rythme.temps1*4,gaucher);
  // le gant qui frappe prend la couleur du cercle ; comme dans un miroir, la main gauche est à gauche de l'écran
  const g={G:'#e8edf8',D:'#e8edf8',vif:null};if(actif){g.vif=actif.cote<0?'G':'D';g[g.vif]=COULEURS[actif.type][0]}
  avatar.gantsCoach=g;avatar.montrer(P);avatar.dessiner(dt);
};
const fermerCombat3=()=>{fermerCoach();if(!combat3)return;combat3=false;sons.arreter();avatar.vue3=false;avatar.sortir();const p=$('persoVue');p.classList.remove('fond');$('perso').prepend(p);avatar.remise();majMiroir()};
const ouvrirCombat3=async()=>{
  if(combat3)return;if(!(await preparerAvatar())||!avatar.aModele){$('err').textContent='';return}
  try{await avatar.preparerAdversaire(boxeurs[boxeur==='classique'?'pbr':'classique']);if(!lecteurAdv){const m=await import('./animations.js?v=94');lecteurAdv=m.creerLecteur(avatar.V);lecteurMoi=m.creerLecteur(avatar.V)}}catch(e){console.warn('[combat 3D]',e);return}
  // vu de dos, la main gauche du joueur doit être à gauche de l'écran : c'est la vue sans miroir
  avatar.remise();avatar.inverser(true);avatar.gaucher=gaucher;avatar.guide=null;avatar.vue3=combat3=true;ring.reset();niveauVu=1;avatar.entrer(ring);avatar.acteur=creerActeur({V:avatar.V,lecteur:lecteurMoi,anims:ANIM_MOI,...avatar.outils});boxe=duel;duel.reset();avatar.fps=vueFps;avatar.cote=cote20&&!gaucher?-1:1;duel.brancher({son:(n,...a)=>sons[n](...a),partir:cote=>avatar.acteur&&avatar.acteur.partir(cote),frapper:(...a)=>avatar.frapper3(...a),allure:(cote,type,vif,avance)=>avatar.acteur?allure(avatar.acteur.choisir(type,cote,!!avatar.gaucher),vif,avance):null,contact:(...a)=>avatar.contact3(...a),encaisser:(...a)=>avatar.encaisser(...a),defense:lireDefense,recevoir:(type,cote,quoi)=>{avatar.recevoir(type,cote,quoi);ring.pousse(quoi==='bloque'?.7:1.6)}},(cote,ms,f)=>{if(cote)joy.vibrer(cote<0?'G':'D',ms,f);else for(const k of['G','D'])joy.vibrer(k,ms,f)});defense.remise();retour.remise();poseAdv=null;const p=$('persoVue');p.classList.add('fond');document.body.insertBefore(p,cv);t3=performance.now();
};
const ring=creerRing(),fleches=new Set();var niveauVu=1,poseAdv=null,cibleAdv=null,esquiveVue=0,tRecul=-1e9;
// ---------- la défense du joueur ----------
// Avec la caméra : ses poings et sa tête. Au clavier : la garde est haute, Espace la baisse, W X B esquivent.
const lances={G:[],D:[]},// ce que faisait le corps pendant les 0,45 s du geste : le bras s'allonge-t-il ? l'autre main et le buste sont-ils calmes ?
  traits=x=>{const l=lances[x.bras],o=lances[x.bras==='G'?'D':'G'],z=l.map(p=>p[1]),a=o[0];x.avance=Math.max(0,...z);x.gain=z.length?x.avance-Math.min(...z):0;x.autre=a?Math.max(...o.map(p=>Math.hypot(p[2]-a[2],p[3]-a[3]))):9;x.bouge=bougeBuste();return x},hauteurs=[],bougeBuste=()=>{const l=hauteurs.map(h=>h[1]);return l.length>2?(Math.max(...l)-Math.min(...l))/(hauteurs[hauteurs.length-1][2]||.2):0};
const defense=creerDefense(),touches_={garde:'garde',quoi:null,t:-1e9};
const reculVu=()=>avatar&&avatar.mesureRecul<-.4;
// l'image a environ 0,1 s de retard, et un téléphone n'en analyse que 17 par seconde
const ventreVu=()=>performance.now()-defense.D.tVentre<200;
const lireDefense=()=>{
  const n=performance.now(),cam=G.input==='cam',d=cam?defense.D:touches_;
  // une esquive compte si elle a eu lieu juste avant l'impact ; l'image a environ 0,1 s de retard
  let quoi=n-d.t<(cam?380:420)?(cam?defense.D.der||defense.D.quoi:touches_.quoi):null;if(cam&&!quoi&&reculVu())quoi='recul';
  // la distance ne protège que si le joueur a vraiment reculé au joystick pendant l'attaque
  return{gaucher,lat:cam&&quoi==='bas'?d.derCote:0,garde:cam?d.posture:d.garde,ventre:cam&&ventreVu(),quoi,dist:n-tRecul<600?ring.dist:0,ecart:ring.dist};
};
const suivreEsquive=()=>{
  const cam=G.input==='cam',d=cam?defense.D:touches_,t=cam?d.debut||0:d.t;if(t===esquiveVue||!avatar.acteur)return;esquiveVue=t;const q=cam?d.quoi:d.quoi;if(q&&!duel.B.frappe)avatar.acteur.esquiver(q,cam?.3:.42);
};
// L'adversaire : sa garde, ou l'animation de son attaque. Un fondu court relie les deux.
const lireAdv=(id,t)=>{if(lecteurAdv.clip.id!==id)lecteurAdv.choisir(id);lecteurAdv.t=id==='garde'?t%lecteurAdv.duree:Math.max(0,Math.min(lecteurAdv.duree-.03,t));return lecteurAdv.pose()};
const doux=u=>u<=0?0:u>=1?1:u*u*(3-2*u);
const poserAdversaire=dt=>{
  const b=duel.B,a=b.attaque,S=poseAdv||(poseAdv={tg:0,f:1,der:null,photo:null,id:'garde'});S.tg+=dt;let id='garde',t=S.tg,frappe=null;
  if(a){
    const k=a.cote<0?0:1;id=ANIM_COUP[a.type][k];const im=IMPACT[id],v=1.1,x=a.t-a.prep-VOL,u=a.t/a.prep;t=u<1?Math.max(0,im-VOL*v)*doux(u):im+x*v;
    const M=avatar.derniere;
    // il vise la place habituelle de la tête (ou du ventre) : une esquive le laisse taper à côté
    if(S.tete&&!a.fait)cibleAdv=(a.type.endsWith('corps')?S.ventre:S.tete).clone();
    let c=cibleAdv;if(a.fait&&M&&a.quoi!=='esquive'&&x<.12)c=a.quoi==='bloque'?M.pG.clone().lerp(M.pD,.5):a.type.endsWith('corps')?M.c.clone().lerp(M.bassin,.55):M.tete.clone().lerp(M.crane,.35);
    if(c){const cr=a.type.startsWith('crochet');c=c.clone().add(avatar.V(cr?(a.cote<0?-1:1)*.3:0,0,a.quoi==='esquive'?-.1:.42))}
    const charge=u<1?doux(u/.55):Math.max(0,1-doux((x+VOL)/(VOL*.55)));
    frappe={main:a.cote<0?'G':'D',type:a.type,libre:x<.12?doux(a.t/.18):1-doux((x-.12)/.3),charge,b:x<-VOL?0:x<=0?doux((x+VOL)/VOL):x<.06?1:1-doux((x-.06)/.26),cible:c,lueur:u<1?doux(u/.35):Math.max(0,1-(x+VOL)/.3)};
  }else cibleAdv=null;
  {const M=avatar.derniere;if(M&&dt>0){const T=M.tete.clone().lerp(M.crane,.35),C=M.c.clone().lerp(M.bassin,.55),q=1-Math.exp(-dt/(a?3:.6));if(S.tete){S.tete.lerp(T,q);S.ventre.lerp(C,q)}else{S.tete=T;S.ventre=C}}}
  let P=lireAdv(id,t);if(S.id!==id){S.photo=S.der;S.f=0;S.id=id}
  if(S.photo&&S.f<1){S.f=Math.min(1,S.f+dt/.16);const q=doux(S.f);for(const n in P)if(S.photo[n])P[n].lerpVectors(S.photo[n],P[n],q)}
  // il esquive : le buste part de côté, se baisse ou recule, les pieds restent
  if(b.esq){const e=b.esq,k=doux(e.t/.09)*(1-doux((e.t-.3)/.32)),o=e.type==='cote'?[e.s*.62,-.2,-.05]:e.type==='bas'?[e.s*.12,-.82,.12]:[0,-.05,-.6];for(const n in P){if(!P[n].isVector3||/^[gao][GD]$/.test(n))continue;const ba=n==='bassin'||/^h[GD]$/.test(n)?.5:1;P[n].x+=o[0]*k*ba;P[n].y+=o[1]*k*ba;P[n].z+=o[2]*k*ba}}
  S.der={};for(const n in P)S.der[n]=P[n].clone();return{P,frappe};
};
// Déplacement : le joystick de la Joy-Con, ou les flèches du clavier
const manche=()=>{const[x,y]=joy.joystick(),a=(fleches.has('ArrowRight')?1:0)-(fleches.has('ArrowLeft')?1:0),b=(fleches.has('ArrowUp')?1:0)-(fleches.has('ArrowDown')?1:0);return a||b?[a,b]:[x,y]};
// Avec la caméra et sans Joy-Con, personne ne tient le joystick : le boxeur garde la bonne distance tout seul (voir ring.js).
// Une flèche du clavier reprend la main pour deux secondes.
let tFleche=-1e9;const piedsSeuls=()=>{const n=performance.now(),[x,y]=manche();if(x||y)tFleche=n;return G.input==='cam'&&!joy.actif('G')&&!joy.actif('D')&&n-tFleche>2000};
addEventListener('keyup',e=>{fleches.delete(e.key);if(e.key===' '||e.key==='c'||e.key==='C')touches_.garde='garde'});addEventListener('blur',()=>fleches.clear());
const ANIM_COUP={'direct-tete':['direct-g','direct-d'],'direct-corps':['direct-g-corps','direct-d-corps'],'crochet-tete':['crochet-g','crochet-d'],'crochet-corps':['crochet-g-corps','crochet-d-corps'],uppercut:['uppercut-g','uppercut-d']};
// Le personnage du joueur joue des coups filmés en vrai
// Chaque coup existe en trois versions : celle du boxeur (la plus propre, par défaut), et deux prises du joueur, filmées à la webcam.
// Le joueur choisit dans l'atelier, coup par coup ou toute une série.
let prises={};try{prises=JSON.parse(localStorage.getItem('c3c-prises'))||{}}catch(e){}
const priseDe=x=>prises[x]??'',ANIM_MOI={};const majPrises=()=>{for(const t in ANIM_COUP)ANIM_MOI[t]=ANIM_COUP[t].map(x=>priseDe(x)+x)};majPrises();
const oeil={point:(p,w,h)=>avatar.ecran(p,w,h),zone:(t,w,h)=>avatar.zones?avatar.ecran(t.endsWith('corps')?avatar.zones.corps:t==='uppercut'?{...avatar.zones.tete,y:avatar.zones.tete.y-.32}:avatar.zones.tete,w,h):null};
const dessinerCombat3=()=>{
  const n=performance.now(),dt=Math.min(.1,(n-t3)/1000);t3=n;const b=boxe.B,fige=G.mode==='pause'||G.mode==='pausePC';
  if(!fige){
    if(b.niveau!==niveauVu){niveauVu=b.niveau;ring.arrivee();avatar.nouvelAdversaire()}
    if(G.mode==='play'&&manche()[1]<-.35)tRecul=performance.now();b.seul=piedsSeuls();ring.maj(dt,{manche:G.mode==='play'?manche():[0,0],seul:b.seul&&G.mode==='play'&&!(b.repos>0),cible:!!b.ouverture||b.sonne>0||!!b.frappe,ko:b.ko||b.koJ,ecart:b.repos>0?2.2:b.style?b.style.ecart:0,attaque:b.attaque?(b.attaque.t>b.attaque.prep*.55?2:1):0});b.loin=G.mode==='play'&&!ring.aPortee;avatar.finKo=b.ko;avatar.koJ=b.koJ>0?Math.min(1,(2.8-b.koJ)*1.6):0;suivreEsquive();avatar.posture=b.repos>0?'relache':G.input!=='cam'?touches_.garde:b.attaque&&b.attaque.type.endsWith('corps')&&ventreVu()&&!defense.D.posture.startsWith('corps')?'corps':defense.D.posture;
    sons.public(AMBIANCE[decor]*(b.repos>0?.7:1)*(b.ko>0||b.koJ>0?1.5:1));sons.maj(dt,b.repos>0||b.koJ>0?0:Math.max(0,1-b.pvJ/b.pvJMax/.3),b.repos>0||b.koJ>0||G.mode!=='play'?0:duel.fatigue());if(avatar.acteur)avatar.acteur.las=b.repos>0||b.koJ>0?0:duel.fatigue();
    const adv=poserAdversaire(dt);
    avatar.placerAdversaire(adv.P,{frappe:adv.frappe,touche:b.touche/.3,cote:b.toucheCote,haut:b.toucheHaut,force:b.force||3,ko:b.ko>0?Math.min(1,(2.6-b.ko)*2):0,couleur:boxe.couleurAdversaire(),dt,garde:duel.posture});
    if(b.touche>.27&&!b.secoue){b.secoue=true;avatar.secouer((b.force||3)*.18);if(b.ko<=0)ring.recul(b.force||3)}else if(b.touche<=.2)b.secoue=false;
  }
  avatar.dessiner(fige?0:dt);
};
addEventListener('pointerdown',()=>{if(combat3&&G.mode==='play'&&duel.B.repos>0)duel.passer()});
const majVue3=()=>{$('bVue3').textContent=vueFps?'Vue : FPS':'Vue : 3e personne'};
const changerVue=()=>{vueFps=!vueFps;try{localStorage.setItem('c3c-vue',vueFps?'fps':'3e')}catch(e){}beep(500,.05,'triangle',.05);majVue3();if(avatar)avatar.fps=vueFps};
// Le décor : une vraie salle de boxe, une grande arène, ou l'ancien décor de nuit
// le public s'entend plus ou moins selon le lieu
const AMBIANCE={salle:.16,stade:.62,arene:.55,perso:.34,nuit:.12};
const DECORS_=[['salle','salle de boxe'],['stade','grand soir'],['arene','cirque'],['perso','le mien'],['nuit','nuit']];
var decor=(()=>{try{const d=localStorage.getItem('c3c-decor2');return DECORS_.some(x=>x[0]===d)?d:'salle'}catch(e){return'salle'}})(),monDecor=null;
const majDecor=()=>{$('bDecor').textContent='Décor : '+DECORS_.find(x=>x[0]===decor)[1]};
// L'image du joueur est rangée dans son navigateur : elle ne quitte jamais son appareil
const coffre=mode=>new Promise((ok,non)=>{const r=indexedDB.open('gamera',1);r.onupgradeneeded=()=>r.result.createObjectStore('decor');r.onerror=()=>non(r.error);r.onsuccess=()=>ok(r.result.transaction('decor',mode).objectStore('decor'))});
const parties=creerParties({coffre});
const chargerMonDecor=async()=>{if(monDecor)return monDecor;try{const s=await coffre('readonly');monDecor=await new Promise(ok=>{const q=s.get('image');q.onsuccess=()=>ok(q.result||null);q.onerror=()=>ok(null)})}catch(e){}return monDecor};
const mettreLeDecor=async()=>{if(decor==='perso'){const f=await chargerMonDecor();if(!f)decor='salle';else avatar.imagePerso(f)}const p=await avatar.decor(decor);if(p){$('err').textContent='Ce décor n’a pas pu se charger : '+p+'.';decor='salle';await avatar.decor(decor)}majDecor()};
const choisirDecor=d=>{decor=d;try{localStorage.setItem('c3c-decor2',decor)}catch(e){}majDecor();if(avatar)mettreLeDecor()};
$('bDecor').addEventListener('click',async()=>{await chargerMonDecor();const l=DECORS_.filter(x=>x[0]!=='perso'||monDecor);beep(500,.05,'triangle',.05);choisirDecor(l[(l.findIndex(x=>x[0]===decor)+1)%l.length][0])});majDecor();
$('bMonDecor').addEventListener('click',()=>$('fDecor').click());
$('fDecor').addEventListener('change',async()=>{const f=$('fDecor').files[0];$('fDecor').value='';if(!f)return;$('err').textContent='';monDecor=f;try{(await coffre('readwrite')).put(f,'image')}catch(e){}choisirDecor('perso');beep(700,.08,'triangle',.05)});
$('bVue3').addEventListener('click',changerVue);majVue3();
const countdown=async(text,sub,n,ms=1000)=>{for(let i=n;i>0;i--){say(`${text} ${i}`,sub);beep(440,.08,'triangle');await sleep(ms)}};

const play=async()=>{document.activeElement?.blur?.();reset();boxe.reset();gestesCombat.length=0;if(G.jeu==='boxe'&&enRythme){if(combat3)fermerCombat3();await ouvrirCoach()}else if(G.jeu==='boxe'){fermerCoach();await ouvrirCombat3();if(combat3)avatar.libre=false;if(!combat3){screen('menu');$('err').textContent='Le combat 3D n’a pas pu démarrer. Vérifie ta connexion, ou que l’accélération graphique est activée dans Chrome.';return}}else fermerCombat3();if(G.input==='cam'){const p2=preparerCam2();p2.then(()=>{if(G.mode==='menu')seconde?.fermer()});if(seconde&&cam2&&!seconde.active)await Promise.race([p2,sleep(2500)]);if(!(await sePlacer(true))){fermerCombat3();fermerCoach();G.mode='menu';seconde?.fermer();screen('menu');return}}else{seconde?.fermer();await countdown('Prêt ?',G.jeu==='boxe'?(PC?'Coups : A Z E R T et Q S D F G · Esquive : W X B · Garde basse : Espace':'Touche, ou glisse pour crochet et uppercut'):(PC?'Flèches pour jouer · Échap pour la pause':'Glisse le doigt : gauche, droite, haut, bas'),3,700)}mocap.auto=G.jeu==='boxe'&&!enRythme&&G.input==='cam';cadence_.n=cadence_.ms=cadence_.poses=cadence_.fn=cadence_.fms=0;beep(880,.2,'triangle');screen('none');G.mode='play';debutFilm()};
const chiffres=l=>{$('eC').innerHTML=l.map(([v,un,des])=>`<div><dd>${v}</dd><dt>${v>1?des:un}</dt></div>`).join('')};
const over=()=>{
  if(parties.active)parties.finir({issue:duel.B.issue,score:duel.B.score,touches:duel.B.reussis,bloques:duel.B.bloques,pris:duel.B.pris,esquives:duel.B.esquives,parades:duel.B.parades,contres:duel.B.contres,ms:Math.round(D.duree),dessin:cadence_.ms?Math.round(cadence_.n*1000/cadence_.ms):0,niveau:cadence_.niveau}).then(e=>{if(!e||G.mode!=='over')return;$('eE').textContent=`Partie étudiée : ${e.joues} coup${e.joues>1?'s':''} joué${e.joues>1?'s':''} sur ${e.vifs} geste${e.vifs>1?'s':''} vif${e.vifs>1?'s':''} vu${e.vifs>1?'s':''}${e.perdues>.05?`. Je t’ai perdu de vue ${Math.round(e.perdues*100)} % du temps`:''}.`;$('bEtude').hidden=false});$('eE').textContent='';
  if(mocap.auto){mocap.auto=false;try{localStorage.setItem('c3c-bras',JSON.stringify(mocap.memoire()))}catch(e){}}
  finFilm();if(enRythme){if(rythme.B.enPause)rythme.pause(false);rythme.arreter()}
  if(G.jeu==='boxe'){
    G.mode='over';const b=boxe.B;if(combat3&&G.input==='cam')avatar.libre=true;let r=0;const cle=enRythme?'c3c-record-rythme':'c3c-record-boxe';try{r=+localStorage.getItem(cle)||0;if(b.score>r)localStorage.setItem(cle,b.score)}catch(e){}
    beep(880,.3,'triangle');$('eT').textContent=b.score>r&&b.score>0?'Nouveau record':'Bien joué';
    chiffres(enRythme?[[b.reussis,'touché','touchés'],[b.notes.parfait,'parfait','parfaits'],[b.rates,'raté','ratés'],[b.meilleure,'meilleure série','meilleure série']]:[]);$('eStyle').textContent='';
    $('eS').textContent=`${b.score} points · record ${Math.max(r,b.score)}`;
    if(b.duel){
      $('eT').textContent={gagne:'Victoire par K.-O.',perdu:'K.-O. Défaite','points+':'Victoire aux points','points-':'Défaite aux points',egalite:'Match nul'}[b.issue]||'Combat arrêté';
      $('eStyle').textContent=(b.style?`Contre ${b.style.nom.toLowerCase()} · `:'')+`round ${b.round}`;
      chiffres([[b.reussis,'coup placé','coups placés'],[b.contres,'contre','contres'],[b.esquives+b.parades,'esquive ou blocage','esquives et blocages'],[b.pris,'coup pris','coups pris']]);
      $('eV').textContent=PC?'':direVitesse();$('eS').textContent=`${b.score} points · record ${Math.max(r,b.score)}${b.forceMax?` · frappe la plus forte ${b.forceMax.toFixed(1).replace('.',',')} g`:''}`;
    }
    screen('end');
    $('eA').textContent='';if(G.input==='cam')setTimeout(()=>{let n=0;try{apprendreCombat();n=adaptation.apprendre()}catch(e){console.warn('[apprentissage]',e)}if(n&&G.mode==='over')$('eA').textContent=direAppris(n)},120);
    return;
  }
  G.mode='over';G.best=Math.max(G.best,Math.floor(G.dist));try{localStorage.setItem('c3c-record',G.best)}catch(e){}$('eT').textContent=Math.floor(G.dist)>=G.best?'Nouveau record':'Bien couru';$('eStyle').textContent='';chiffres([[Math.floor(G.dist),'mètre','mètres'],[G.coins,'pièce','pièces'],[G.ennemis,'monstre tapé','monstres tapés'],...(viesIllimitees?[[G.touches,'obstacle touché','obstacles touchés']]:[])]);$('eS').textContent=`Record ${G.best} m`;screen('end');$('bRecal').hidden=G.input!=='cam'};

/* ---------- clavier (test) ---------- */
const pause=()=>{nav.ecran();if(G.mode==='play'){G.mode='pausePC';sons.public(0);$('pause').hidden=false}else if(G.mode==='pausePC'){G.mode='play';$('pause').hidden=true}};
addEventListener('keydown',e=>{
  const k=e.key.toLowerCase();
  if(G.mode==='play'&&document.activeElement&&document.activeElement!==document.body)document.activeElement.blur();
  if(e.repeat&&G.mode==='play'&&e.key!=='ArrowDown')return;
  if(G.mode==='play'&&G.jeu==='boxe'){const i='azert'.indexOf(k),n='qsdfg'.indexOf(k);if(k.length===1&&(i>=0||n>=0)){boxe.coup(i>=0?-1:1,TYPES[i>=0?i:n]);e.preventDefault();return}if(combat3){if(k===' '||k==='c'){touches_.garde=k===' '?'corps':'tete';e.preventDefault();return}const q={w:'gauche',x:'bas',b:'droite'}[k];if(q){touches_.quoi=q;touches_.t=performance.now();e.preventDefault();return}}}
  if(k==='f'){$('bFs').click();return}
  if(k==='d'){$('bDbg').click();return}
  if(k==='c'&&combat3){changerVue();return}
  if(k==='v'){$('bVoirCam').click();return}
  if(k==='escape'&&G.mode==='labo'){$('bLaboFin').click();return}
  if(k==='escape'&&(G.mode==='perso'||G.mode==='anim')){$('bPersoFin').click();return}
  if(k==='escape'&&(G.mode==='apprend'||G.mode==='seance')){$('bAppFin').click();return}
  if(k==='escape'||k==='p'){if(G.mode==='play'||G.mode==='pausePC'){pause();e.preventDefault()}else if(k==='escape')reculer();return}
  if(k==='enter'&&G.mode==='play'&&combat3&&duel.B.repos>0){duel.passer();e.preventDefault();return}
  if(G.mode!=='play'&&zoneMenu()&&e.target.type!=='range'){const d={ArrowLeft:'gauche',ArrowRight:'droite',ArrowUp:'haut',ArrowDown:'bas'}[e.key];if(d){nav.aller(d);e.preventDefault();return}
    if(k==='enter'&&!(document.activeElement&&zoneMenu().contains(document.activeElement))){nav.agir();e.preventDefault();return}}
  if(G.mode!=='play')return;
  if(G.jeu==='boxe'){if(e.key.startsWith('Arrow')){fleches.add(e.key);e.preventDefault()}return}
  if(e.key==='ArrowLeft')setLane(G.lane-1);
  else if(e.key==='ArrowRight')setLane(G.lane+1);
  else if(e.key==='ArrowUp'||e.key===' ')jump();
  else if(e.key==='ArrowDown')baisser();
  else if(k==='x'||k==='w'||k==='c')taper(k==='w'?-1:1);
  else return;
  e.preventDefault();
});
// ce que la manette ou les flèches commandent en ce moment ; rien pendant le combat, où le stick sert à se déplacer
const zoneMenu=()=>!$('pause').hidden?$('pause'):!ov.hidden&&!end.hidden?end:!ov.hidden&&!menu.hidden?$(document.body.dataset.menu):!$('perso').hidden?$('perso'):!$('apprend').hidden?$('apprend'):!$('labo').hidden?$('labo'):null;
const reculer=()=>{if(G.mode==='pausePC'){pause();return}if(depart&&depart.attend){depart.annule=true;return}if(G.mode==='over'){$('bMenu').click();return}if(G.mode==='perso'||G.mode==='anim'){$('bPersoFin').click();return}if(G.mode==='apprend'||G.mode==='seance'){$('bAppFin').click();return}if(G.mode==='labo'){$('bLaboFin').click();return}
  if(!ov.hidden&&!menu.hidden&&document.body.dataset.menu!=='mAccueil')$(document.body.dataset.menu).querySelector('.retour').click()};
nav=creerNavigation({zone:zoneMenu,retour:reculer,pause:()=>{if(G.mode==='play'||G.mode==='pausePC')pause();else if(G.mode==='menu'&&!menu.hidden&&!ov.hidden)$('bCam').click()},
  valider:()=>{if(G.mode==='play'&&combat3&&duel.B.repos>0){duel.passer();return true}return false},
  bip:n=>beep(n?460:520,.035,'triangle',.035),sentir:()=>{for(const c of['G','D'])if(joy.actif(c))joy.vibrer(c,22,.18)}});
setInterval(()=>{if(zoneMenu())nav.stick(...joy.joystick())},33);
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
if(!PC)$('bKey').textContent='Tester au doigt';
else $('bKey').textContent='Jouer au clavier';
for(const[b,e]of[['bAide','mAide'],['bReglages','mReglages'],['bAtelier','mAtelier']])$(b).addEventListener('click',()=>{beep(520,.05,'triangle',.05);sousMenu(e);nav.choix()});
for(const b of document.querySelectorAll('.retour'))b.addEventListener('click',()=>{beep(420,.05,'triangle',.05);const d=document.body.dataset.menu,de={mAide:'bAide',mReglages:'bReglages',mAtelier:'bAtelier'}[d];sousMenu(d==='mAtelier'?'mReglages':'mAccueil');nav.montrer($(de))});

/* ---------- caméra + MediaPipe ---------- */
const V=$('cam'),dbg=$('dbg'),dx=dbg.getContext('2d');
let camOn=false,base=null,lane=1,lost=0,prevRise=0,lissage=null,iaPrete=false,derniere=0,derniereImage=-1,imgs=0,fps=0,tFps=0,eyPrec=null,ref=null,verrou=0,nouvelleImage=false,voie=1;
// Coups : profil appris par joueur (seulement des nombres, gardés sur cet appareil).
const cleCoups=()=>'c3c-coups5-adulte';
let profilCoups=null;const adaptation=creerAdaptation();
// Le profil réunit les séances et les derniers combats. Tant qu'il y a peu d'exemples du joueur, la base du jeu complète.
const exemplesProfil=p=>[...(p.seances||[]).flat(),...(p.combats||[]).flat(),...((p.seances||[]).length||(p.combats||[]).length>1?[]:BASE)];
const lireProfil=()=>{profilCoups=null;try{const p=JSON.parse(localStorage.getItem(cleCoups()));if(p&&p.seances&&p.seances.length)p.ex=exemplesProfil(p);else if(p&&p.combats)return;if(p&&Array.isArray(p.ex)&&p.ex.length)profilCoups=p}catch(e){}};
const coupsVus=[],gestesVus=[],journal=[];
const noterJournal=t=>{journal.unshift(t);journal.length=Math.min(journal.length,6);$('laboJournal').innerHTML=journal.map(x=>`<li>${x}</li>`).join('')};
const mainDe=b=>b==='G'?'gauche':'droite';
// Garde : droitier = pied et main gauches devant, gaucher = l'inverse.
let gaucher=false;try{gaucher=localStorage.getItem('c3c-garde')==='gaucher'}catch(e){}
const majGarde=()=>{$('bGarde').textContent=gaucher?'Garde : gaucher':'Garde : droitier'};
$('bGarde').addEventListener('click',()=>{gaucher=!gaucher;try{localStorage.setItem('c3c-garde',gaucher?'gaucher':'droitier')}catch(e){}majGarde();majCote()});majGarde();
// Essai, décoché au départ : le téléphone est posé à 20° sur le côté (à droite pour un droitier), pour mieux voir les deux bras.
// La caméra du jeu passe de l'autre côté : le boxeur est alors tourné comme le joueur l'est devant son téléphone.
var cote20=false;try{cote20=localStorage.getItem('c3c-cote20')==='oui'}catch(e){}
const majCote=()=>{const b=$('bCote20');b.setAttribute('aria-checked',cote20);b.querySelector('small').textContent=`Pose-le à 20° sur ta ${gaucher?'gauche':'droite'} : 70 cm de côté si tu es à 2 m. Vue 3e personne.`};
$('bCote20').addEventListener('click',()=>{cote20=!cote20;beep(500,.05,'triangle',.05);
  // l'essai se joue à la 3e personne ; en le décochant, on retrouve la vue d'avant
  try{localStorage.setItem('c3c-cote20',cote20?'oui':'non');if(cote20)localStorage.setItem('c3c-vue-avant',vueFps?'fps':'3e');const v=cote20?'3e':localStorage.getItem('c3c-vue-avant');if(v&&vueFps!==(v==='fps'))changerVue()}catch(e){}majCote()});majCote();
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
/* Joy-Con : une dans chaque main. L'impact donne la main, le moment et la force ; la caméra donne le type de coup. */
let impact=null;const aimant=creerAimant();try{const f=localStorage.getItem('c3c-aimant');if(f!=null&&+f>=0&&+f<=1)aimant.force=+f}catch(e){}
const mocap=creerMocap(aimant),stable=creerStable(),aspect=()=>V.videoWidth/Math.max(1,V.videoHeight);
const joy=creerJoycons({
  surRapport:(c,t,n)=>{if(seance&&seance.actif)(seance.rapports=seance.rapports||[]).push([Math.round(t-seance.t0),c==='G'?0:1,n])},
  surBouton:nom=>{if(nom!=='stick'||G.mode!=='over')nav.bouton(nom)},
  surDonnee:(c,t,b)=>{mocap.J[c].capteur(t,b);if(seance&&seance.actif)(seance.imu=seance.imu||[]).push([Math.round(t-seance.t0),c==='G'?0:1,...b])},
  surImpact:(c,x)=>{
    if(seance&&seance.actif)(seance.impacts=seance.impacts||[]).push([Math.round(x.t-seance.t0),c,+x.force.toFixed(1)]);
    if(film.actif)film.impact(c,x.force);parties.impact(c,x.force);
    if(enCombat()){const r=boxe.impact(c==='G'?-1:1,x.force,{faible:3.8,normale:3.2,forte:2.5}[sensi]);if(r==='parti'){impact=null;joy.vibrer(c,45,.3)}else if(r){impact=null;joy.vibrer(c,x.force>=5?140:90,x.force>=5?.8:.6)}else impact={c,t:x.t,force:x.force}}else if(['perso','labo','seance'].includes(G.mode))frappes.push({c,t:x.t,force:x.force});
    if(G.mode==='perso'){$('persoForce').textContent=`Main ${mainDe(c)} : ${x.force.toFixed(1)} g`;joy.vibrer(c,70,.45)}
  },
  // manette reconnectée (après une mise en veille, par exemple) : contrôle discret
  surEtat:()=>{majJoy();if(['G','D'].some(c=>joy.M[c]&&joy.M[c].pret))setTimeout(()=>verifierSignal(false),300)}
});
const majJoy=()=>{
  const n=c=>joy.M[c]&&joy.M[c].pret,l=['G','D'].filter(n),bat=l.map(c=>joy.M[c].batterie).filter(v=>v!=null);$('joyVal').textContent=l.length===2?'connectées'+(bat.length&&Math.min(...bat)<=25?' · batterie faible':''):l.length?`ajouter la ${n('G')?'droite':'gauche'}`:'connecter';
  $('touchesJoy').hidden=!l.length;$('bJoy').setAttribute('aria-pressed',l.length===2);
};
// La Joy-Con sent le coup (la main, le moment) ; l'image dit seulement lequel. Un coup que l'image seule jugeait trop
// peu net est donc compté si la manette l'a senti au même moment.
const frappes=[],gestesRecents=[],dernierCoup={G:null,D:null};
const coupVu=x=>{dernierCoup[x.bras]={t:x.g[0].t,aide:!!x.aide};coupsVus.push(x);if(G.mode==='perso')montrerCoup(x);noterVu(x,x.type,x.aide?'senti par la Joy-Con':null);if(!enCombat())retenir(`${NOMS[x.type]}, ${mainDe(x.bras)}`,true);if(G.mode==='labo')noterJournal(`<b>${NOMS[x.type]}, main ${mainDe(x.bras)}</b> · sûr à ${x.sur} % · vitesse ${x.pic.toFixed(1)}`)};
const jugerFrappes=now=>{
  for(const x of gestesVus)gestesRecents.push(x);while(gestesRecents.length&&now-gestesRecents[0].g[0].t>1500)gestesRecents.shift();
  while(frappes.length&&now-frappes[0].t>370){
    const f=frappes.shift(),d=dernierCoup[f.c];if(d&&Math.abs(d.t-f.t)<(d.aide?450:350))continue;
    const x=gestesRecents.filter(x=>x.bras===f.c&&!x.type&&x.g[0].t>f.t-350&&x.g[0].t<f.t+130&&x.pic>=4&&x.etendue>=.5&&x.net>-.35).sort((a,b)=>b.net-a.net)[0];
    if(x){x.type=x.proche;x.aide=true;x.sur=Math.round(Math.max(20,Math.min(80,50+50*x.net)));coupVu(x);aimant.annoncer(x.bras,x.type,now)}
  }
};
// En combat : une première décision dès le pic de vitesse. Elle ne compte que si elle est sûre ; sinon on attend la suite du geste.
// Un geste devient un coup du combat. Avec une Joy-Con, c'est la force sentie qui écarte les doubles ; sans elle, le trajet de la main.
const retour=creerRetour(),frapper=(x,marge,m)=>{const pic=joy.pic(x.bras,x.g[0].t-450);if(pic==null&&retour.suite(x))return null;const n=duel.geste(x.bras==='G'?-1:1,traits(x),marge,m,pic);if(n)retour.joue(x);return n};
const gestesVite=[],coupsVite=creerCoups({profil:()=>profilCoups,meneur:()=>gaucher?'D':'G',vite:true,surCoup:()=>{},surGeste:x=>gestesVite.push(x)});
const coups=creerCoups({profil:()=>profilCoups,sensibilite:()=>SENSI[sensi],meneur:()=>gaucher?'D':'G',
  surGeste:x=>gestesVus.push(x),
  surCoup:x=>{const a=dernierCoup[x.bras];if(a&&a.aide&&Math.abs(x.g[0].t-a.t)<450)return;coupVu(x)},
  surRejet:x=>{noterVu(x,null,x.raison);if(!enCombat())retenir(`Ignoré (${mainDe(x.bras)}) : ${x.raison}`,false);if(G.mode==='labo')noterJournal(`Ignoré, main ${mainDe(x.bras)} : ${x.raison} · vitesse ${x.pic.toFixed(1)} · ampleur ${x.ampleur.toFixed(2)}`)}});
let dernierePose=null,avatar=null;
let voieVue=1,tVoie=0;
// Hystérésis : il faut un geste franc pour ENTRER dans un état, et revenir nettement pour en SORTIR.
// Entre les deux seuils, rien ne change. Valeurs en hauteurs de torse, tenue en secondes.
const S={couloir:.22,retour:.1,tenue:.05,saut:.14,finSaut:.05,vitesse:1.8,riseVite:.07,bas:.36,finBas:.18};
let enBas=false,tEtat=0;
let modeCouloir='position';try{if(localStorage.getItem('c3c-couloir')==='pas')modeCouloir='pas'}catch(e){}
const rvfc='requestVideoFrameCallback' in HTMLVideoElement.prototype;
let tImage=0;const surImage=(n,m)=>{const a=performance.now(),k=m&&m.captureTime;tImage=k>0&&k<=a&&a-k<400?k:a;nouvelleImage=true;V.requestVideoFrameCallback(surImage)};

const lisser=(p,dt=.033)=>{const h=p.hanches;if(!lissage){lissage={ex:p.epaules.x,ey:p.epaules.y,el:p.epaules.l,hy:h?h.y:null};return lissage}const a=1-Math.pow(.2,Math.min(3,dt/.033));lissage.ex+=(p.epaules.x-lissage.ex)*a;lissage.ey+=(p.epaules.y-lissage.ey)*a;lissage.el+=(p.epaules.l-lissage.el)*a;lissage.hy=h?(lissage.hy==null?h.y:lissage.hy+(h.y-lissage.hy)*a):null;return lissage};

const OS=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]];
// Image de la caméra derrière le squelette (en miroir), seulement à l'écran : rien n'est enregistré ni envoyé.
let voirCam=true;try{voirCam=localStorage.getItem('c3c-voircam')!=='non'}catch(e){}
const fondCamera=(x,k)=>{
  // téléphone debout : la caméra filme en hauteur, sa vignette aussi
  if(k===dbg&&V.videoWidth){const h=Math.round(k.width*V.videoHeight/V.videoWidth);if(Math.abs(k.height-h)>2)k.height=h}
  x.fillStyle='#1B2A41';x.fillRect(0,0,k.width,k.height);
  if(!voirCam||!camOn||V.readyState<2)return;
  x.save();x.translate(k.width,0);x.scale(-1,1);x.drawImage(V,0,0,k.width,k.height);x.restore();
  x.fillStyle='rgba(27,42,65,.25)';x.fillRect(0,0,k.width,k.height);
};
const majVoirCam=()=>{$('bVoirCam').textContent=(voirCam?'Cacher ma caméra':'Voir ma caméra')+(PC?' (V)':'')};
const montrerVue=on=>{dbg.hidden=!on;$('bDbg').textContent=(on?'Cacher la détection':'Voir la détection')+(PC?' (D)':'')};
$('bVoirCam').addEventListener('click',()=>{voirCam=!voirCam;try{localStorage.setItem('c3c-voircam',voirCam?'oui':'non')}catch(e){}if(voirCam)montrerVue(true);majVoirCam()});
majVoirCam();if(voirCam)montrerVue(true);
// Avancée des poings : 0 % en garde, 100 % bras tendu (mesurée par bras.js).
const avancees={G:null,D:null};
const dessinerAvancee=(x,k,p)=>{
  const u=k.width/320;
  for(const c of ['G','D']){
    const w=p.points[c==='G'?15:16];if(w.v<.4)continue;
    const a=avancees[c],X=w.x*k.width,Y=w.y*k.height;
    x.fillStyle=a==null?'#C9D6E3':`hsl(${Math.round(210-210*Math.min(1,a))} 85% 52%)`;x.strokeStyle='#fff';x.lineWidth=1.5*u;x.beginPath();x.arc(X,Y,(5+(a||0)*9)*u,0,7);x.fill();x.stroke();
    if(a==null)continue;
    x.font=`800 ${13*u}px 'Barlow Condensed',sans-serif`;x.textBaseline='alphabetic';x.textAlign='left';x.lineWidth=3*u;x.strokeStyle='#1B2A41';x.lineJoin='round';
    const t=`${Math.round(a*100)} %`,tw=x.measureText(t).width,tx=Math.max(2*u,Math.min(k.width-tw-2*u,X-tw/2)),ty=Math.max(14*u,Y-18*u);x.strokeText(t,tx,ty);x.fillStyle='#fff';x.fillText(t,tx,ty);
  }
};
const dessinerSquelette=p=>{
  if(dbg.hidden||D.MOBILE&&G.mode==='play')return;// pendant un combat au téléphone, on garde toute la puissance pour le suivi
  fondCamera(dx,dbg);
  // Derniers coups vus (vert) ou ignorés (gris), avec la raison.
  const nw=performance.now();
  requestAnimationFrame(()=>{let y=dbg.height-8;dx.font="700 15px 'Barlow Condensed',sans-serif";dx.textBaseline='alphabetic';for(const e of derniersCoups){if(nw-e.t>4000)continue;const w=dx.measureText(e.txt).width+12;dx.fillStyle=e.ok?'rgba(60,150,50,.92)':'rgba(27,42,65,.85)';dx.fillRect(4,y-16,Math.min(w,dbg.width-8),21);dx.fillStyle='#fff';dx.fillText(e.txt,10,y,dbg.width-20);y-=24}});
  if(!p)return;
  dx.strokeStyle='#7BC950';dx.lineWidth=3;dx.lineCap='round';
  for(const [a,b] of OS){const A=p.points[a],B=p.points[b];if(A.v<.4||B.v<.4)continue;dx.beginPath();dx.moveTo(A.x*dbg.width,A.y*dbg.height);dx.lineTo(B.x*dbg.width,B.y*dbg.height);dx.stroke()}
  dx.fillStyle='#FFD23F';dx.beginPath();dx.arc(p.nez.x*dbg.width,p.nez.y*dbg.height,6,0,7);dx.fill();
  dessinerAvancee(dx,dbg,p);
  if(ref){dx.strokeStyle='rgba(255,255,255,.6)';dx.lineWidth=1;dx.setLineDash([4,4]);dx.beginPath();dx.moveTo(ref.ex*dbg.width,0);dx.lineTo(ref.ex*dbg.width,dbg.height);dx.stroke();dx.setLineDash([])}
};

// Donne à l'IA l'image la plus récente dès qu'elle est libre ; le résultat arrive dans « traiter ».
const tick=()=>{
  requestAnimationFrame(tick);
  if(!camOn||!iaPrete)return;
  if(!rvfc){if(V.currentTime===derniereImage)return;tImage=performance.now();nouvelleImage=true}
  if(nouvelleImage&&D.envoyer(V,tImage)){nouvelleImage=false;derniereImage=V.currentTime}
};
// Si l'IA reste trop lente plusieurs secondes de suite, on allège le modèle tout seul.
let lentes=0;
const surveiller=async()=>{
  if(G.mode==='optim'||document.hidden||D.cadence&&fps>=20){lentes=0;return}
  if(++lentes<4)return;lentes=0;const n={heavy:'full',full:'lite'}[D.modele];if(n&&D.duree>30&&await D.changerModele(n))D.retenir();
};
let posesVues=0;
const ouvertureDe=x=>{const o=duel.B.ouverture;return o&&o.t>.15&&o.cote===(x.bras==='G'?-1:1)?o.type:null};
const traiter=(p,now)=>{
  posesVues++;if(G.mode==='play')parties.image(now,p);
  const dtc=Math.min(.5,Math.max(.012,(now-derniere)/1000));derniere=now;imgs++;const reel=performance.now();if(reel-tFps>1000){fps=Math.round(imgs*1000/(reel-tFps));if(D.MOBILE&&G.mode==='play')ecartImages=fps<14?46:fps>18?30:ecartImages;imgs=0;tFps=reel;surveiller()}
  if(G.mode==='optim')return;if(p&&G.mode==='play')cadence_.poses++;
  avancees.G=avancees.D=null;
  let pts=p&&p.points;
  if(p&&G.jeu==='boxe'){pts=stable.image(now,p.points,aspect());const r=mocap.image(now,pts,aspect(),joy.actif);for(const c of ['G','D'])avancees[c]=Math.max(0,r[c].av);if(calPose)for(const c of ['G','D'])if(joy.actif(c))mocap.J[c].pose(now,mocap.vue(pts,aspect(),c))}
  if(p&&combat3){const g=pts[11],d=pts[12],l=Math.hypot((g.x-d.x)*aspect(),g.y-d.y),a=hauteurs.length?hauteurs[hauteurs.length-1][2]:l;hauteurs.push([now,(g.y+d.y)/2,Math.max(l,a*.997)]);while(now-hauteurs[0][0]>450)hauteurs.shift()}
  if(p&&combat3)for(const c of['G','D']){const r=mocap.res[c],l=lances[c];if(r&&r.h){const L=mocap.longueurs&&mocap.longueurs[c]||[1,.9],n=v=>v[2]/(Math.hypot(...v)||1);const w=pts[c==='G'?15:16],u=hauteurs[hauteurs.length-1][2]||.2,x=(w.x-(pts[11].x+pts[12].x)/2)*aspect()/u,y=(w.y-(pts[11].y+pts[12].y)/2)/u;l.push([now,(L[0]*n(r.h)+L[1]*n(r.a))/(L[0]+L[1]),x,y]);if(avatar&&avatar.acteur){const t=avatar.acteur.tendu||(avatar.acteur.tendu={});t[c==='G'?'D':'G']={a:avancees[c]||0,y}}}while(l.length&&now-l[0][0]>450)l.shift()}
  // après les mesures des coups : leurs seuils ont été réglés avec une seule caméra, la deuxième n'améliore que le personnage
  if(p&&G.jeu==='boxe')fusionner(now,p,pts);
  if(p&&combat3)defense.image(performance.now(),pts,aspect(),!!duel.B.frappe||duel.B.t-Math.max(duel.B.der[-1],duel.B.der[1])<.25);
  dernierePose=p;if(G.mode==='perso')peindreCorps(pcx,pcam);else dessinerSquelette(p);
  $('etat').textContent=`IA : ${D.mode||'…'} · caméra : ${V.videoWidth}×${V.videoHeight} · corps : ${p?'vu':'pas vu'} · ${fps} img/s · ${Math.round(D.duree)} ms`;
  if(!p){lissage=null;if(base&&G.mode==='play'){lost+=1/30;if(lost>1){G.mode='pause';say('Je ne te vois plus','Reviens devant l’écran : épaules et tête visibles')}}return}
  lost=0;
  if(G.mode==='pause'){G.mode='play';screen('none')}
  const s=lisser(p,dtc);
  const jeu=G.mode==='play'&&G.jeu==='course', combat=G.mode==='play'&&G.jeu==='boxe', labo=['labo','apprend','seance','perso'].includes(G.mode);
  if((G.mode==='perso'||combat3)&&avatar){avatar.mocap=mocap.res;avatar.elan=aimant.force;for(const c of ['G','D'])avatar.orient[c]=joy.actif(c)&&mocap.J[c].pret?u=>mocap.J[c].orienter(u):null;if(G.mode==='perso')etatPerso()}
  if((G.mode==='perso'||combat3)&&avatar)avatar.poser({...p,points:pts},V.videoWidth/Math.max(1,V.videoHeight),avancees,base,dtc);
  if(copie&&mocap.res.G&&mocap.res.D){const m=p.monde,a=m?Math.atan2(m[12].z-m[11].z,Math.max(.05,Math.abs(m[11].x-m[12].x)))*180/Math.PI:0;copie.ep+=(a-copie.ep)*Math.min(1,dtc*7);copie.l.push({t:now,res:{...mocap.res},ep:copie.ep});if(copie.l.length>400)copie.l.shift()}
  if(G.mode==='seance'||G.mode==='perso'||seance&&seance.combat)noterImage(now,p);
  if(base&&ref&&!jeu&&!labo&&!combat){if(modeCouloir==='pas')ref.ex=s.ex;else ref.ex=base.ex;ref.ey=s.ey;voieVue=1;tVoie=0;enBas=false;tEtat=0;eyPrec=null;prevRise=false;voie=1}
  if(!base||!ref||(!jeu&&!labo&&!combat))return;
  const echelle=Math.min(2.5,Math.max(.4,s.el/base.el));
  const torse=base.torse*echelle;
  const off=s.ex-ref.ex;
  if(modeCouloir==='pas'){
    // Mode « pas » : le repère suit le joueur ; on change de couloir avec un pas rapide.
    const seuil=Math.max(.04,torse*.3);
    verrou=Math.max(0,verrou-dtc);
    if(!verrou&&Math.abs(off)>seuil){voie=Math.max(0,Math.min(2,voie+(off>0?1:-1)));ref.ex=s.ex;verrou=.25}
    else ref.ex+=(s.ex-ref.ex)*Math.min(1,dtc/3);
    const l=Math.max(.032,torse*S.couloir);placer(s.ex-base.ex,l,l*S.retour/S.couloir,1,true);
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
    if(voie===1&&Math.abs(off)<retour)ref.ex+=(s.ex-ref.ex)*Math.min(1,dtc/10);
    placer(off,seuil,retour,voie,false);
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
  if(combat&&boxe===duel){gestesVite.length=0;coupsVite.image(now,P_,aspect());retour.image(now,P_,aspect());for(const x of gestesVite){const ouv=ouvertureDe(x),n=x.net>=(-.4)&&frapper(x,-.4,1);parties.geste(x,true,!!n,ouv);if(n){if(ouv)adaptation.ajouter(x.v,ouv,.4);retenir(`${NOMS[x.proche]} (${mainDe(x.bras)})`,true)}}}
  coups.image(now,P_,V.videoWidth/Math.max(1,V.videoHeight));if(!combat)jugerFrappes(now);
  for(const x of coupsVus){
    const cote=x.bras==='G'?-1:1;gestes[x.bras+x.type]=true;
    if(jeu)taper(cote);
  }
  for(const x of gestesVus)if(x.pic>=5&&x.etendue>=.7&&(x.type||x.net>=-.35))aimant.annoncer(x.bras,x.type||x.proche,now);
  if(combat&&boxe===duel){for(const x of gestesVus){
    // sans séance apprise, le jeu devine mal les coups : on est alors plus tolérant
    const ouv=ouvertureDe(x),n=frapper(x,{faible:-.4,normale:-.7,forte:-.9}[sensi],{faible:1.25,normale:1,forte:.8}[sensi]);
    parties.geste(x,false,!!n,ouv);if(n&&ouv)adaptation.ajouter(x.v,ouv,.4);
    if(n)retenir(`${n} (${mainDe(x.bras)})`,true);else if(x.pic>6)retenir(`Ignoré (${mainDe(x.bras)})`,false)}}
  else if(combat)for(const x of gestesVus){
    gestesCombat.push(x);if(gestesCombat.length>1500)gestesCombat.shift();
    const q=boxe.qualifier(x.bras==='G'?-1:1,x);if(q!=null){if(q)retenir(`${q} (${mainDe(x.bras)}, senti par la Joy-Con)`,true);continue}
    if(impact&&impact.c===x.bras)x.force=impact.force;
    const n=boxe.geste(x.bras==='G'?-1:1,x,{faible:-.6,normale:-.8,forte:-1}[sensi],{faible:1.25,normale:1,forte:.75}[sensi]);
    if(n&&impact&&impact.c===x.bras&&boxe.B.texte)boxe.B.texte.pts=`${boxe.B.texte.pts||''} · ${impact.force.toFixed(1)} g`;
    if(n){joy.vibrer(x.bras,n.startsWith('Parfait')?140:80,n.startsWith('Parfait')?.75:.5);if(impact&&impact.c===x.bras)impact=null}
    if(n)retenir(`${n} (${mainDe(x.bras)})`,true);else if(x.type||x.pic>6)retenir(`${x.type?NOMS[x.type]+', hors cible':'Ignoré : '+x.raison} (${mainDe(x.bras)})`,false);
  }
  if(impact&&now-impact.t>400)impact=null;
  gestes.deuxBras=gestes.mainG&&gestes.mainD;
  const eg=P_[11],ed=P_[12],angle=Math.atan2(ed.y-eg.y,ed.x-eg.x)*180/Math.PI;
  gestes.pencheG=angle>14;gestes.pencheD=angle<-14;
  if(G.mode==='labo')majLabo(gestes);
};
D.quandPose(traiter);requestAnimationFrame(tick);

// Laisse le temps de se placer : au moins 4 s, puis on attend que le joueur ne bouge plus (12 s au maximum), puis 3, 2, 1.
const prendrePose=async(titre,aide,tenir)=>{
  say(titre,aide+' · Prends ton temps');beep(520,.12,'triangle');const t0=performance.now();let avant=null,calme=0;
  while(performance.now()-t0<4000||(calme<700&&performance.now()-t0<12000)){
    await sleep(100);const p=dernierePose&&dernierePose.points;if(!p){calme=0;avant=null;continue}
    const q=[p[15].x,p[15].y,p[16].x,p[16].y];calme=avant&&Math.max(...q.map((v,i)=>Math.abs(v-avant[i])))<.018?calme+100:0;avant=q;
  }
  await countdown(tenir,'Ne bouge plus',3);
};
/* Réglage automatique de la capture : cadence de la caméra, modèle le plus précis que le PC suit, et lumière. */
let reglage=null;try{reglage=localStorage.getItem('c3c-reglage2')}catch(e){}
const optimiser=async()=>{
  const avant=G.mode;G.mode='optim';
  const image=()=>new Promise(r=>rvfc?V.requestVideoFrameCallback(r):requestAnimationFrame(r));
  const ips=async ms=>{let n=0;const t=performance.now();while(performance.now()-t<ms){await image();n++}return n*1000/(performance.now()-t)};
  const temps=async ms=>{await sleep(500);const l=[],t=performance.now();while(performance.now()-t<ms){await sleep(35);l.push(D.duree)}l.sort((a,b)=>a-b);return l[Math.floor(l.length*.8)]||99};
  try{
    if(D.mode==='CPU'){say('Premier lancement','Je règle la caméra, quelques secondes');try{await D.changerMode('GPU')}catch(e){}}
    say('Premier lancement','Je règle la caméra, quelques secondes');
    await D.changerCadence(V,60);await sleep(600);let cam=await ips(900);
    await D.changerModele('full');const tF=await temps(900);
    const ok=D.mode==='GPU'&&await D.changerModele('heavy'),tH=ok?await temps(900):99;
    // Il faut finir chaque image avant la suivante, avec de la marge. À 60 images/s, un poing rapide est bien mieux suivi.
    const rapide=cam>45,lourd=tH<(rapide?12:24);
    if(rapide&&!lourd&&tF>13){await D.changerCadence(V,30);await sleep(500);cam=await ips(1000)}
    const prend=tH<(cam>45?12:24)?'heavy':'full';await D.changerModele(prend);D.retenir();
    // Lumière
    const k=document.createElement('canvas');k.width=80;k.height=60;const x=k.getContext('2d');x.drawImage(V,0,0,80,60);const d=x.getImageData(0,0,80,60).data,L=[];for(let i=0;i<d.length;i+=4)L.push(.3*d[i]+.59*d[i+1]+.11*d[i+2]);
    const moy=L.reduce((a,b)=>a+b)/L.length,brule=L.filter(v=>v>245).length/L.length;
    const conseils=[];if(moy<85)conseils.push('Image sombre : ajoute de la lumière devant toi, le flou diminuera.');if(brule>.12)conseils.push('Une zone est trop claire : ferme le rideau ou tourne-toi.');if(cam<=45)conseils.push('Ta webcam ne donne pas 60 images par seconde : les coups très rapides seront un peu flous.');
    reglage=`Capture : ${Math.round(cam)} images par seconde, ${D.mode==='GPU'?'carte graphique':'processeur (plus lent)'}, modèle ${prend==='heavy'?'très précis':'normal'} (${Math.round(prend==='heavy'?tH:tF)} ms par image). ${conseils.join(' ')||'Lumière correcte.'}`;
    try{localStorage.setItem('c3c-reglage2',reglage)}catch(e){}
    beep(880,.2,'triangle');if(conseils.length&&brule>.12||moy<85){say('Un conseil',conseils[0]);await sleep(2600)}
  }finally{G.mode=avant;lissage=null;coups.remise()}
};
// Pendant que les bras sont tendus : attend que chaque manette soit à la verticale et envoie des mesures (6 s au plus).
const verifierManettes=async l=>{
  for(let i=0;i<60;i++){
    const muettes=l.filter(c=>joy.cadence(c)<5),penchees=l.filter(c=>!muettes.includes(c)&&mocap.J[c].droite<.8);if(!muettes.length&&!penchees.length)return;
    if(penchees.length)say('Redresse la Joy-Con '+penchees.map(mainDe).join(' et '),'Bien à la verticale, bras toujours tendus');else say('Signal faible',`Je reçois mal la Joy-Con ${muettes.map(mainDe).join(' et ')}. Reste bras tendus.`);
    await sleep(100);
  }
};
let calPose=false;
// Longueurs des os du personnage : celles du joueur (en largeurs d'épaules, le torse valant 1,85 largeur).
const majMesures=()=>{const L=mocap.longueurs;avatar.mesures=Object.fromEntries(['G','D'].map(c=>[c,{haut:L[c][0]*1.85,avant:L[c][1]*1.85}]))};
// Mise en place rapide : dès que le joueur est vu, 3, 2, 1, et sa position est mémorisée pendant le décompte.
// L'allonge et la garde ne se mesurent plus bras tendus : le jeu les apprend pendant les combats (voir bras.js) et les retient.
try{mocap.reprendre(JSON.parse(localStorage.getItem('c3c-bras')))}catch(e){}
var depart=null;
const milieu=l=>{l=l.slice().sort((a,b)=>a-b);return l[l.length>>1]};
const memoriserPlace=l=>{
  const m=k=>milieu(l.map(x=>x[k])),h=l.filter(x=>x.hy!=null).map(x=>x.hy-x.ey),ex=m('ex'),ey=m('ey'),el=m('el');
  // Hauteur du torse : épaules → hanches si les hanches sont vues, sinon estimée avec la largeur des épaules.
  base={ex,ey,torse:h.length>l.length/2?Math.max(.06,milieu(h)):Math.max(.06,el*1.3),el};ref={ex,ey};voieVue=1;tVoie=0;enBas=false;tEtat=0;verrou=0;prevRise=false;eyPrec=null;voie=1;
};
// Premier combat sur un téléphone : on essaie la carte graphique puis le processeur, pendant que le ring s'affiche, et on garde
// ce qui suit le corps le plus vite. Sur certains téléphones, la 3D et le suivi se gênent sur la carte graphique.
const reglerTelephone=async()=>{
  const compter=async()=>{await sleep(900);const a=posesVues,t=performance.now();await sleep(2200);return(posesVues-a)*1000/(performance.now()-t)};
  G.mode='calib';say('Premier lancement','Je cherche le réglage le plus rapide pour ton téléphone');
  let g=0,c=0;try{if(D.mode!=='GPU')await D.changerMode('GPU')}catch(e){}g=D.mode==='GPU'?await compter():0;
  if(g<22){try{await D.changerMode('CPU');c=await compter()}catch(e){}if(g>=c*.95)try{await D.changerMode('GPU')}catch(e){}}
  reglage=`Téléphone : carte graphique ${g.toFixed(0)} suivis/s, processeur ${c?c.toFixed(0)+' suivis/s':'non essayé'}`;try{localStorage.setItem('c3c-reglage-tel',reglage)}catch(e){}lissage=null;coups.remise();
};
const sePlacer=async()=>{
  if(D.MOBILE){let r=null;try{r=localStorage.getItem('c3c-reglage-tel')}catch(e){}if(!r&&combat3)await reglerTelephone()}
  else if(!reglage)await optimiser();
  const moi=depart={attend:true,annule:false},boxeur_=G.jeu==='boxe',titre=boxeur_?'En garde !':'Place-toi au centre',aide=!boxeur_?'Debout, face à l’écran':cote20&&combat3?`Téléphone sur ta ${gaucher?'gauche':'droite'}, garde droit devant toi`:'Poings levés devant ton visage';
  G.mode='calib';base=null;ref=null;G.objs=[];if(avatar)majMesures();
  try{
    say(titre,aide);
    for(;;){
      // on attend de bien voir le joueur
      let vu=0,t0=performance.now();while(vu<5){await sleep(50);if(moi.annule)return false;vu=lissage?vu+1:0;if(performance.now()-t0>2500)say('Je ne te vois pas','Recule : ta tête et tes épaules doivent être dans l’image')}
      const l=[];let perdu=0;
      for(let i=3;i>0&&perdu<8;i--){say(String(i),titre+' '+aide);beep(440,.08,'triangle');for(let k=0;k<14&&perdu<8;k++){await sleep(50);if(moi.annule)return false;if(lissage){perdu=0;if(i<3)l.push({...lissage})}else perdu++}}
      if(perdu>=8||l.length<8)continue;
      memoriserPlace(l);for(const c of['G','D'])if(joy.actif(c))mocap.J[c].figer();return true;
    }
  }finally{moi.attend=false}
};
const calibrer=async(pourBoxe=false)=>{
  if(!reglage)await optimiser();
  G.mode='calib';base=null;ref=null;G.objs=[];
  // En boxe on se calibre dans sa vraie garde, de trois quarts.
  const garde=pourBoxe||G.jeu==='boxe';
  const manettes=['G','D'].filter(c=>joy.actif(c)),jc=manettes.length>0;for(const c of ['G','D'])mocap.J[c].recommencer();
  if(garde){
    // Bras tendus devant : l'avancée maximale, et une position connue pour chaque Joy-Con.
    await prendrePose('Tends les deux bras devant toi',jc?'Vers la caméra, bras bien tendus, Joy-Con bien droites, à la verticale':'Vers la caméra, bras bien tendus, poings fermés',jc?'Reste bras tendus, Joy-Con à la verticale':'Reste bras tendus');
    if(jc){await verifierManettes(manettes);say('Parfait, ne bouge plus','Je mesure tes bras tendus');await sleep(500)}
    mocap.noter();calPose=jc;await sleep(1500);calPose=false;mocap.fixer('tendu');if(avatar)majMesures();beep(660,.1,'triangle');say('C’est bon','Relâche les bras');await sleep(1600);
  }
  say(garde?'Mets-toi en garde':'Mets-toi au centre',garde?`De trois quarts, pied ${gaucher?'droit':'gauche'} devant, poings levés, à 2 ou 3 mètres.`:'Debout, en face de l’écran, à 2 ou 3 mètres');
  let vu=0;for(let i=0;i<60&&vu<20;i++){await sleep(50);if(lissage)vu++;else vu=0}
  if(vu<20){say('Je ne te vois pas','Recule un peu : tes épaules et ta tête doivent être bien visibles');await sleep(2500);return calibrer(pourBoxe)}
  if(garde)await prendrePose('Mets-toi en garde',`De trois quarts, pied ${gaucher?'droit':'gauche'} devant, poings levés`,'Garde la position');
  else await countdown('Ne bouge plus','Je mémorise ta position',3);
  let n=0,x=0,ey=0,hy=0;
  let el=0,nh=0;
  if(garde){mocap.noter();calPose=jc}
  for(let i=0;i<(garde?35:20);i++){await sleep(40);if(lissage){x+=lissage.ex;ey+=lissage.ey;el+=lissage.el;if(lissage.hy!=null){hy+=lissage.hy;nh++}n++}}
  if(garde){calPose=false;mocap.fixer('garde');
    const rate=[];for(const c of manettes){if(!mocap.J[c].conclure())rate.push(c);mocap.J[c].figer()}
    if(rate.length){say('Joy-Con mal reçue',`Main ${rate.map(mainDe).join(' et ')} : pas assez de mesures. L’image prend le relais pour cette main.`);await sleep(3500)}}
  if(n<10)return calibrer(pourBoxe);
  // Hauteur du torse : épaules → hanches si les hanches sont vues, sinon estimée avec la largeur des épaules.
  const torse=nh>n/2?Math.max(.06,hy/nh-ey/n):Math.max(.06,el/n*1.3);
  base={ex:x/n,ey:ey/n,torse,el:el/n};ref={ex:base.ex,ey:base.ey};voieVue=1;tVoie=0;enBas=false;tEtat=0;verrou=0;prevRise=false;eyPrec=null;voie=1;
};

let promIA=null;const chargerDetection=()=>promIA||(promIA=D.chargerIA().then(()=>{iaPrete=true}).catch(e=>{promIA=null;throw e}));
// Pendant que le joueur est au menu, le jeu charge déjà la détection (si la caméra est autorisée) et le ring : « Jouer » démarre alors tout de suite.
setTimeout(async()=>{if(G.mode!=='menu')return;try{const p=await navigator.permissions.query({name:'camera'});if(p.state==='granted'&&(reglage||D.MOBILE))await chargerDetection()}catch(e){}if(G.mode==='menu'&&G.jeu==='boxe'&&!enRythme&&!avatar)creerLe3D().catch(()=>{})},900);
const demarrerCamera=async()=>{
  $('err').textContent='';
  var etape='';
  try{
    var etape='IA';
    if(!iaPrete){say('Chargement…','Quelques secondes');await chargerDetection()}
    etape='caméra';
    if(!camOn){await D.ouvrirCamera(V,cam1);camOn=true;cam1=camPrincipale()||cam1;try{localStorage.setItem('c3c-cam1',cam1||'')}catch(e){};if(rvfc)V.requestVideoFrameCallback(surImage)}
    return true;
  }catch(e){
    screen('menu');
    $('err').textContent=e&&e.name==='NotAllowedError'?'La caméra a été refusée. Autorise-la dans les réglages du navigateur, puis réessaie.':e&&e.name==='NotFoundError'?'Aucune caméra trouvée sur cet appareil.':`Impossible de démarrer la détection (${etape}). Détail : ${e&&e.name||''} ${e&&e.message||e}`;
    return false;
  }
};

const garderEcranAllume=async()=>{try{await navigator.wakeLock?.request('screen')}catch(e){}};
const paysage=async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen()}catch(e){}try{await window.screen.orientation?.lock?.(G.jeu==='boxe'&&!enRythme?'portrait':'landscape')}catch(e){}};

$('bCam').addEventListener('click',async()=>{beep(600,.05);paysage();if(!(await demarrerCamera()))return;G.input='cam';garderEcranAllume();play()});
$('bKey').addEventListener('click',()=>{beep(600,.05);G.input='key';play()});
$('bAgain').addEventListener('click',()=>play());
$('bRecal').addEventListener('click',async()=>{beep(600,.05);if(!(await demarrerCamera()))return;if(!(await preparerAvatar()))return;G.input='cam';await calibrer(true);try{localStorage.setItem('c3c-bras',JSON.stringify(mocap.memoire()))}catch(e){}G.mode='menu';screen('menu');$('chargerEtat').hidden=false;$('chargerEtat').textContent='Calibration enregistrée.'});
$('bMenu').addEventListener('click',()=>{G.mode='menu';seconde?.fermer();G.objs=[];screen('menu')});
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
  $('bMaj').textContent='Un instant…';$('bMaj').disabled=true;
  try{const r=await navigator.serviceWorker?.getRegistration();await r?.update()}catch(e){}
  try{for(const k of await caches.keys())if(k.startsWith('gamera-'))await caches.delete(k)}catch(e){}
  location.replace(location.pathname+'?maj='+Date.now());
});

// Nouvelle version publiée : la page se recharge toute seule, mais seulement au menu, jamais pendant une partie.
// Une seule tentative par version, pour ne jamais tourner en rond si le site n'est pas encore à jour partout.
const MOI=+(new URL(import.meta.url).searchParams.get('v')||0);
const chercherMaj=async()=>{
  if(combatFilme&&!combatFilme.pris)return;if(!MOI||document.hidden||G.mode!=='menu'||menu.hidden||$('bMaj').disabled)return;
  try{const r=await fetch('./sw.js?verif='+Date.now(),{cache:'no-store'});if(!r.ok)return;const v=+(/VERSION = 'v(\d+)'/.exec(await r.text())||[])[1];
    if(v>MOI&&sessionStorage.getItem('c3c-maj')!==String(v)&&G.mode==='menu'&&!menu.hidden){sessionStorage.setItem('c3c-maj',String(v));$('bMaj').click()}}catch(e){}
};
setTimeout(chercherMaj,2500);setInterval(chercherMaj,45000);addEventListener('visibilitychange',()=>setTimeout(chercherMaj,400));

/* ---------- IA rapide (GPU) ou sûre (CPU) ---------- */
const majBoutonIA=()=>{$('bIA').textContent=D.mode==='CPU'?'IA : sûre (CPU)':'IA : rapide (GPU)'};
$('bIA').addEventListener('click',async()=>{const m=D.mode==='CPU'?'GPU':'CPU';$('bIA').textContent='Changement…';try{await D.changerMode(m)}catch(e){}majBoutonIA()});
setInterval(()=>{if(D.mode)majBoutonIA()},1000);

/* ---------- vies : illimitées ou 3 ---------- */
const majVies=()=>{$('bVies').textContent=viesIllimitees?'Vies : illimitées':'Vies : 3'};
$('bVies').addEventListener('click',()=>{viesIllimitees=!viesIllimitees;try{localStorage.setItem('c3c-vies',viesIllimitees?'inf':'3')}catch(e){}majVies()});
majVies();

/* ---------- couloirs : position fixe ou pas ---------- */
// Le jeu retient les 4 dernières séances : plus il voit de tes coups, mieux il les reconnaît.
// De chaque séance on garde les coups et les 250 autres gestes les plus vifs. Une séance déjà apprise est remplacée, pas comptée deux fois.
const GARDEES=4,memeSeance=(a,b)=>{const c=l=>l.filter(e=>e.type!=='rien').slice(0,3),x=c(a),y=c(b);return x.length>2&&y.length>2&&x.every((e,i)=>e.type===y[i].type&&e.v.reduce((s,v,k)=>s+Math.abs(v-y[i].v[k]),0)<e.v.length*.02)};
const apprendreSeance=exemples=>{
  const tri=l=>[...l.filter(e=>e.type!=='rien'),...l.filter(e=>e.type==='rien').sort((a,b)=>b.pic-a.pic).slice(0,250)].map(({w,...e})=>e);
  if(!exemples.some(e=>e.type!=='rien'))throw new Error('vide');
  for(const e of exemples)if(e.type!=='rien')adaptation.ajouter(e.v,e.type);adaptation.apprendre();
  const p=profilCoups,avant=p?(p.seances||(p.combats?[]:[p.ex])):[],l=[...avant.filter(x=>!memeSeance(x,exemples)),tri(exemples)].slice(-GARDEES);
  const combats=p&&p.combats||[],res=fabriquer(exemplesProfil({seances:l,combats}));profilCoups={...res.profil,seances:l,combats};let ok=true;
  // les exemples sont déjà dans « seances » : on ne les enregistre pas deux fois
  try{const{ex,...reste}=profilCoups;localStorage.setItem(cleCoups(),JSON.stringify(reste))}catch(e){ok=false}
  return{ok,seances:l.length,total:res.total};
};
// Pendant un combat, le jeu sait quel coup il demandait : chaque coup qui touche devient un exemple. Pas besoin de séance.
const gestesCombat=[];
const apprendreCombat=()=>{
  if(!boxe.B.histoire.length){gestesCombat.length=0;return 0}const H=boxe.B.histoire,G_=gestesCombat.splice(0),pris=new Map(),flous=new Set(),nouveau=!profilCoups||!(profilCoups.seances||[]).length;
  for(const h of H){const main=h.cote<0?'G':'D',l=G_.filter(x=>x.bras===main);
    if(!h.ok){for(const x of l)if(x.g[0].t>h.debut-200&&x.g[0].t<h.t+300)flous.add(x);continue}
    const x=l.filter(x=>!pris.has(x)&&x.g[0].t>h.t-500&&x.g[0].t<h.t+350&&x.pic>=4.5&&x.etendue>=.7).sort((a,b)=>b.pic-a.pic)[0];if(!x)continue;
    // un joueur déjà connu qui fait clairement un autre coup : on n'apprend pas une erreur
    if(!nouveau&&x.type&&x.type!==h.type){flous.add(x);continue}pris.set(x,h.type)}
  for(const[x,t]of pris)adaptation.ajouter(x.v,t);
  // sans séance, l'ajustement ci-dessus suffit et fait mieux que l'ancienne base ; avec des séances, elles restent la référence
  if(pris.size<8||nouveau)return pris.size;
  const ex=G_.filter(x=>pris.has(x)||!flous.has(x)).map(x=>exemple(x,pris.get(x)||'rien')).map(({w,...e})=>e),lot=[...ex.filter(e=>e.type!=='rien'),...ex.filter(e=>e.type==='rien').sort((a,b)=>b.pic-a.pic).slice(0,60)];
  const p=profilCoups||{},combats=[...(p.combats||[]),lot].slice(-4),seances=p.seances||[],res=fabriquer(exemplesProfil({seances,combats}));profilCoups={...res.profil,seances,combats};
  try{const{ex:_,...reste}=profilCoups;localStorage.setItem(cleCoups(),JSON.stringify(reste))}catch(e){}
  return pris.size;
};
const direAppris=n=>{const b=adaptation.bilan,p=v=>Math.round(v*100);return`J’ai appris ${n} de tes coups (${adaptation.total} en tout).`+(!profilCoups&&b&&b.W&&b.apres>b.avant+.02?` Je te reconnais mieux : ${p(b.avant)} % → ${p(b.apres)} %.`:'')};
const nbSeances=()=>profilCoups?(profilCoups.seances||[0]).length:0;
const direProfil=q=>`Ton profil : ${q.total} coups, ${q.seances} séance${q.seances>1?'s':''}.${q.ok?'':' Gardé seulement pour cette fois.'}`;
const majJoueur=()=>{majFilm();$('bCouloir').hidden=G.jeu==='boxe';$('bVies').hidden=G.jeu==='boxe';lireProfil();$('sansProfil').hidden=!!profilCoups||G.jeu!=='boxe';majSensi()};
const majSensi=()=>{for(const b of document.querySelectorAll('.bSensi'))b.textContent='Sensibilité : '+sensi};
for(const b of document.querySelectorAll('.bSensi'))b.addEventListener('click',()=>{const n=Object.keys(SENSI);sensi=n[(n.indexOf(sensi)+1)%n.length];try{localStorage.setItem('c3c-sensi',sensi)}catch(e){}majSensi()});
majJoueur();
const majCouloir=()=>{$('bCouloir').textContent=modeCouloir==='pas'?'Couloirs : par pas':'Couloirs : par position'};
$('bCouloir').addEventListener('click',()=>{modeCouloir=modeCouloir==='pas'?'position':'pas';try{localStorage.setItem('c3c-couloir',modeCouloir)}catch(e){}if(ref&&base)ref.ex=base.ex;majCouloir()});
majCouloir();

/* ---------- labo de détection : voir tout ce que la caméra reconnaît ---------- */
const GESTES=[['voie0','Couloir gauche'],['voie1','Couloir milieu'],['voie2','Couloir droite'],['saut','Saut'],['accroupi','Accroupi'],...['G','D'].flatMap(b=>TYPES.map(t=>[b+t,`${NOMS[t]} ${b==='G'?'gauche':'droit'}`])),['mainG','Main gauche levée'],['mainD','Main droite levée'],['deuxBras','Deux bras en l’air'],['pencheG','Penché à gauche'],['pencheD','Penché à droite']];
const compte={},allume={};
for(const e of document.querySelectorAll('.ico'))symbole(e.getContext('2d'),56,56,52,e.dataset.coup,'G');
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
  fondCamera(lx,lc);
  if(!p)return;
  lx.strokeStyle='#7BC950';lx.lineWidth=6;lx.lineCap='round';
  for(const [a,b] of OS){const A=p.points[a],B=p.points[b];if(A.v<.4||B.v<.4)continue;lx.beginPath();lx.moveTo(A.x*lc.width,A.y*lc.height);lx.lineTo(B.x*lc.width,B.y*lc.height);lx.stroke()}
  if(G.jeu==='boxe'&&avancees.G!=null)dessinerAvancee(lx,lc,p);
  else for(const i of [15,16]){const w=p.points[i];if(w.v<.5)continue;lx.fillStyle=i===15?'#2EC4B6':'#F08A5D';lx.beginPath();lx.arc(w.x*lc.width,w.y*lc.height,12,0,7);lx.fill()}
  lx.fillStyle='#FFD23F';lx.beginPath();lx.arc(p.nez.x*lc.width,p.nez.y*lc.height,12,0,7);lx.fill();
  if(ref){lx.strokeStyle='rgba(255,255,255,.5)';lx.lineWidth=2;lx.setLineDash([8,8]);lx.beginPath();lx.moveTo(ref.ex*lc.width,0);lx.lineTo(ref.ex*lc.width,lc.height);lx.stroke();lx.beginPath();lx.moveTo(0,ref.ey*lc.height);lx.lineTo(lc.width,ref.ey*lc.height);lx.stroke();lx.setLineDash([])}
};
const dessinLabo=()=>{if(G.mode!=='labo')return;requestAnimationFrame(dessinLabo);peindreCorps(lx,lc)};
$('bLabo').addEventListener('click',async()=>{
  beep(600,.05);
  if(!(await demarrerCamera()))return;
  G.input='cam';if(!(await sePlacer())){G.mode='menu';screen('menu');return}
  for(const [id] of GESTES){compte[id]=0;$('g-'+id).querySelector('b').textContent='0'}
  journal.length=0;$('laboJournal').innerHTML='<li>Frappe : chaque coup vu ou ignoré s’écrit ici.</li>';$('laboPoings').textContent=['G','D'].filter(c=>joy.M[c]).map(c=>`Joy-Con ${mainDe(c)} : ${Math.round(joy.cadence(c))} mesures/s`).join(' · ')||'Avancée des poings mesurée par l’image.';$('laboProfil').textContent=profilCoups?'Tes coups sont appris.':'Tes coups ne sont pas encore appris : fais une séance d’apprentissage.';
  screen('none');$('labo').hidden=false;G.mode='labo';dessinLabo();
});
$('bLaboFin').addEventListener('click',()=>{$('labo').hidden=true;G.mode='menu';screen('menu');sousMenu('mAtelier')});

/* ---------- choix du jeu ---------- */
const choisir=m=>{
  const n=m==='rythme'?'boxe':m;enRythme=m==='rythme';boxe=enRythme?rythme:duel;try{localStorage.setItem('c3c-rythme',enRythme?'oui':'non')}catch(e){}
  G.jeu=n;try{localStorage.setItem('c3c-jeu',n)}catch(e){}
  $('jeu-rythme').setAttribute('aria-pressed',m==='rythme');for(const x of ['course','boxe']){$('jeu-'+x).setAttribute('aria-pressed',x===m);for(const el of document.querySelectorAll('.pour-'+x))el.hidden=x!==n}
  $('bStyle').hidden=m!=='boxe';document.body.dataset.jeu=m;majJoueur();
};
for(const x of ['course','boxe','rythme'])$('jeu-'+x).addEventListener('click',()=>{beep(520,.05,'triangle');choisir(x)});
choisir(G.jeu==='boxe'&&enRythme?'rythme':G.jeu);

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
$('bApprendre2').addEventListener('click',()=>{$('labo').hidden=true;faireSeance()});
const quitterApp=()=>{annule=true;piste=null;pc.hidden=true;signal('');seance=null;$('seaFin').hidden=true;coups.ecouter(null);$('apprend').hidden=true;G.mode='menu';screen('menu');majJoueur()};
$('bAppFin').addEventListener('click',quitterApp);
$('bAppJouer').addEventListener('click',()=>{$('apprend').hidden=true;choisir('boxe');play()});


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
    x.fillStyle='rgba(255,255,255,.55)';x.textAlign='center';x.textBaseline='middle';x.font=`800 ${R*.8}px 'Barlow Condensed',sans-serif`;x.fillText(s<0?'G':'D',xc(s),cy+2);
  }
  piste.notes.forEach((q,i)=>{
    const dt=(piste.t+i*piste.pas-n)/1000,s=q.bras==='G'?-1:1,X=xc(s)+s*Math.max(0,dt)*190;if(X>w+R||X<-R||dt<-.35)return;
    const z=dt<0?1+dt*2:1;x.globalAlpha=dt<0?Math.max(0,1+dt/.35):1;
    x.fillStyle=COULEURS[q.type][0];x.beginPath();x.arc(X,cy,R*.95*z,0,7);x.fill();
    symbole(x,X,cy,R*.95*z,q.type,q.bras);
    x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';x.font=`700 ${h*.17}px 'Barlow Condensed',sans-serif`;x.fillText(COURT[q.type],Math.max(R*1.6,Math.min(w-R*1.6,X)),h*.88);x.globalAlpha=1;
  });
};
const signal=(t,cl='')=>{const e=$('appSignal');e.hidden=!t;e.textContent=t||'';e.className=cl};
const faireSeance=async()=>{
  if(!(await demarrerCamera()))return;
  G.input='cam';garderEcranAllume();if(!(await sePlacer())){G.mode='menu';screen('menu');return}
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
  const points=f=>{const P=[];for(let i=0;i<25;i++)P.push({x:f[1+i*3]/1000,y:f[2+i*3]/1000,v:f[3+i*3]/100});return P};
  const gestes=[],c=creerCoups({surCoup:()=>{},meneur:()=>(s.garde?s.garde==='gaucher':gaucher)?'D':'G'});c.ecouter(x=>{x.g[0].t-=1000;gestes.push(x)});
  for(const f of s.images)c.image(f[0]+1000,points(f),asp);
  return exemplesDeSeance(gestes,s.essais);
};
$('bCharger').addEventListener('click',()=>$('seaCharger').click());
$('seaCharger').addEventListener('change',async()=>{
  const l=[...$('seaCharger').files];$('seaCharger').value='';if(!l.length)return;const e=$('chargerEtat');e.hidden=false;let q=null;const refus=[];
  // de la plus ancienne à la plus récente
  const lues=[];for(const f of l)try{e.textContent=`Lecture de ${f.name}…`;const s=JSON.parse(await f.text());if(s.format!=='gamera-seance-1'||!Array.isArray(s.images)||!Array.isArray(s.essais))throw 0;lues.push([s,f.name])}catch(x){refus.push(f.name)}
  lues.sort((a,b)=>String(a[0].date).localeCompare(String(b[0].date)));
  for(const[s,n]of lues)try{e.textContent='Le jeu apprend tes coups…';await sleep(30);q=apprendreSeance(exemplesDeFichier(s,+s.aspect||4/3))}catch(x){refus.push(n)}
  $('sansProfil').hidden=!!profilCoups;if(q)beep(880,.2,'triangle');
  e.textContent=[q&&direProfil(q),refus.length&&`Pas une séance : ${refus.join(', ')}`].filter(Boolean).join('\n');
});
// Deux clics pour tout oublier : le premier prévient.
let oubli=0;$('bOublier').addEventListener('click',()=>{const b=$('bOublier');if(performance.now()-oubli>4000){oubli=performance.now();b.textContent='Sûr ? Clique encore';setTimeout(()=>{b.textContent='Oublier mes coups'},4000);return}
  oubli=0;adaptation.oublier();b.textContent='Oublier mes coups';try{localStorage.removeItem(cleCoups())}catch(e){}majJoueur();$('chargerEtat').hidden=false;$('chargerEtat').textContent='Profil effacé.'});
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
  $('bSeaApprendre').disabled=!ex.some(e=>e.type!=='rien');$('bSeaApprendre').textContent='Ajouter à mon profil';
  s.garde=gaucher?'gaucher':'droitier';s.fichier={format:'gamera-seance-1',version:94,date:new Date().toISOString(),sensibilite:sensi,garde:gaucher?'gaucher':'droitier',aspect:+asp.toFixed(3),profilAppris:!!profilCoups,profilSeances:profilCoups?(profilCoups.seances||[0]).length:0,essais:s.essais,repos:s.repos,vus:s.vus,imu:s.imu||[],rapports:s.rapports||[],calib:{longueurs:mocap.longueurs,ref:mocap.ref,axes:{G:mocap.J.G.axe,D:mocap.J.D.axe}},impacts:s.impacts||[],aimant:aimant.force,seances:nbSeances(),ia:{mode:D.mode,modele:D.modele,ms:Math.round(D.duree),apart:D.apart,ips:fps},images:s.images};
};
$('bSeance').addEventListener('click',()=>{beep(600,.05);faireSeance()});
$('bSeaFichier').addEventListener('click',()=>{if(seance&&seance.fichier)telecharger(`gamera-seance-${seance.fichier.date.slice(0,16).replace(/[:T]/g,'-')}.json`,seance.fichier)});
$('bSeaApprendre').addEventListener('click',()=>{
  if(!seance||!seance.exemples)return;
  let q;try{q=apprendreSeance(seance.exemples)}catch(e){return}
  $('bSeaApprendre').disabled=true;$('bSeaApprendre').textContent='Séance ajoutée ✓';$('appSous').textContent=direProfil(q);beep(880,.2,'triangle');
});

/* ---------- personnage 3D : voir comment le jeu comprend nos gestes ---------- */
const montrerCoup=x=>{
  const [f,t]=COULEURS[x.type],e=$('persoCoup');avatar?.frappe(x.bras,f);
  e.textContent=`${NOMS[x.type]}, main ${mainDe(x.bras)}`;e.style.background=f;e.style.color=t;e.classList.add('on');clearTimeout(montrerCoup.t);montrerCoup.t=setTimeout(()=>e.classList.remove('on'),1100);
};
const etatCam2=()=>!seconde||!cam2?'':!seconde.active?'<i class="faible"></i>2e caméra absente<br>':fusion.prete?`<i class="bon"></i>Profondeur : 2 caméras (${Math.round(Math.abs(fusion.angle))}° d’écart)<br>`:!seconde.voit?'<i class="faible"></i>La 2e caméra ne te voit pas<br>':Math.abs(fusion.angle)&&Math.abs(fusion.angle)<18?'<i class="faible"></i>Mets la 2e caméra plus sur le côté<br>':'<i class="moyen"></i>2 caméras : bouge les bras, je me règle…<br>';
const etatPerso=()=>{
  if(performance.now()-(etatPerso.t||0)<500)return;etatPerso.t=performance.now();
  const etat=c=>{if(!joy.M[c])return null;const n=joy.cadence(c),r=mocap.res[c];return`<i class="${n>=45?'bon':n>=20?'moyen':'faible'}"></i>${c==='G'?'Gauche':'Droite'} ${Math.round(n)}/s${r&&r.part>.05?'':' · image seule'}`},l=['G','D'].map(etat).filter(Boolean);
  $('persoInfo').innerHTML=etatCam2()+(l.length?l.join('<br>'):seconde&&seconde.active&&fusion.prete?'':'Profondeur : image seule')+`<br>Appris : ${nbSeances()} séance${nbSeances()>1?'s':''}, ${(profilCoups&&profilCoups.combats||[]).length} combat${(profilCoups&&profilCoups.combats||[]).length>1?'s':''}`;
};
const pcam=$('persoCam'),pcx=pcam.getContext('2d');
// Force de l'aimant : 0, 25, 50, 75 ou 100 %, à essayer en direct.
const majAimant=()=>{$('bAimant').textContent=aimant.force?`Aimant ${Math.round(aimant.force*100)} %`:'Aimant : non'};
// Miroir (ma gauche à gauche de l'écran) ou vue normale (comme face à quelqu'un)
let miroir3D=true;try{miroir3D=localStorage.getItem('c3c-miroir3d')!=='non'}catch(e){}
const majMiroir=()=>{$('bMiroir').textContent=miroir3D?'Miroir : oui':'Miroir : non';if(avatar)avatar.inverser(!miroir3D)};
$('bMiroir').addEventListener('click',()=>{miroir3D=!miroir3D;try{localStorage.setItem('c3c-miroir3d',miroir3D?'oui':'non')}catch(e){}beep(500,.05,'triangle',.05);majMiroir()});majMiroir();
$('bAimant').addEventListener('click',()=>{aimant.force=aimant.force>=1?0:Math.round(aimant.force*4+1)/4;try{localStorage.setItem('c3c-aimant',aimant.force)}catch(e){}beep(400+aimant.force*400,.06,'triangle',.05);majAimant()});majAimant();
let tPerso=0;const bouclePerso=()=>{if(G.mode!=='perso')return;requestAnimationFrame(bouclePerso);const n=performance.now();if(n-tPerso<14)return;avatar.dessiner(Math.min(.1,(n-tPerso)/1000));tPerso=n};
// Personnage 3D : le modèle du jeu, ou le fichier .glb choisi par le joueur (gardé seulement dans cette page).
// Deux boxeurs au choix ; l'adversaire prend l'autre, pour qu'on ne les confonde pas
const boxeurs={realiste:'./modele/boxeur-realiste.glb?v=94',classique:'./modele/boxeur.glb?v=94',pbr:'./modele/boxeur-pbr.glb?v=94'};
var boxeur='realiste',boxeurVu=null,monBoxeur=null;try{const b=localStorage.getItem('c3c-boxeur');if(b==='classique'||b==='mien'||b==='pbr')boxeur=b}catch(e){}
// Le fichier .glb choisi par le joueur est rangé dans son navigateur, comme son décor : il ne quitte jamais son appareil
const chargerMonBoxeur=async()=>{if(monBoxeur)return monBoxeur;try{const s=await coffre('readonly');monBoxeur=await new Promise(ok=>{const q=s.get('boxeur');q.onsuccess=()=>ok(q.result||null);q.onerror=()=>ok(null)})}catch(e){}return monBoxeur};
const habiller=async()=>{if(boxeurVu===boxeur)return;const b=boxeur;try{let src=boxeurs[b];if(b==='mien'){const f=await chargerMonBoxeur();if(!f)throw new Error('fichier absent');src=await f.arrayBuffer()}await avatar.charger(src);boxeurVu=b}catch(e){console.warn('[modèle 3D]',e);if(b==='mien'){boxeur='realiste';majBoxeur();await habiller()}}};
const majStyle=()=>{$('bStyle').textContent='Adversaire : '+(styleVoulu==='surprise'?'surprise':STYLES[styleVoulu].nom.toLowerCase())};
$('bStyle').addEventListener('click',()=>{const l=['surprise',...NOMS_STYLE];styleVoulu=l[(l.indexOf(styleVoulu)+1)%l.length];try{localStorage.setItem('c3c-style',styleVoulu)}catch(e){}beep(500,.05,'triangle',.05);majStyle()});majStyle();
const SONS=[['complet','complets'],['sansvoix','sans la voix du coach'],['non','coupés']];var sonVoulu='complet';try{const v=localStorage.getItem('c3c-sons');if(SONS.some(x=>x[0]===v))sonVoulu=v}catch(e){}
const majSons=()=>{sons.reg.effets=sonVoulu!=='non';sons.reg.voix=sonVoulu==='complet';$('bSons').textContent='Sons : '+SONS.find(x=>x[0]===sonVoulu)[1]};
$('bSons').addEventListener('click',()=>{sonVoulu=SONS[(SONS.findIndex(x=>x[0]===sonVoulu)+1)%3][0];try{localStorage.setItem('c3c-sons',sonVoulu)}catch(e){}majSons();sons.coup(1,'tete');});majSons();
const majBoxeur=()=>{$('bBoxeur').textContent='Boxeur : '+{realiste:'réaliste',pbr:'musclé',classique:'classique',mien:'le mien'}[boxeur]};
$('bBoxeur').addEventListener('click',async()=>{{const l=['realiste','pbr','classique',...(await chargerMonBoxeur()?['mien']:[])];boxeur=l[(l.indexOf(boxeur)+1)%l.length]}try{localStorage.setItem('c3c-boxeur',boxeur)}catch(e){}beep(500,.05,'triangle',.05);majBoxeur();if(avatar)await habiller()});majBoxeur();
let promAvatar=null;const creerLe3D=()=>promAvatar||(promAvatar=import('./avatar.js?v=94').then(m=>m.creerAvatar($('persoVue'))).catch(e=>{promAvatar=null;throw e}));
const preparerAvatar=async()=>{
  if(avatar){await habiller();return true}say('Chargement…','Le ring se prépare');
  try{avatar=await creerLe3D()}
  catch(e){screen('menu');$('err').textContent='Le personnage 3D n’a pas pu se charger. Vérifie ta connexion, ou que l’accélération graphique est activée dans Chrome.';return false}
  await mettreLeDecor();await habiller();
  return true;
};
$('bModele').addEventListener('click',()=>$('fModele').click());
// Essaie le fichier ; s'il a un squelette reconnu, il devient le boxeur du joueur, dans les combats aussi
const adopter=async(f,dire)=>{
  if(!f)return;try{const d=await f.arrayBuffer();if(avatar)await avatar.charger(d);else await(await import('./modele.js?v=94')).chargerModele(await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js'),d);
    monBoxeur=f;boxeur='mien';boxeurVu=avatar?'mien':null;try{localStorage.setItem('c3c-boxeur','mien');(await coffre('readwrite')).put(f,'boxeur')}catch(e){}majBoxeur();dire('Ton boxeur est prêt','go')}
  catch(e){dire(`Modèle refusé : ${e.message}. Envoie-le à Claude pour qu’il ajoute le squelette.`,'attente')}
};
$('fModele').addEventListener('change',async()=>{const f=$('fModele').files[0];$('fModele').value='';await adopter(f,consignePerso);setTimeout(()=>consignePerso(''),5000)});
$('bMonBoxeur').addEventListener('click',()=>$('fMonBoxeur').click());
$('fMonBoxeur').addEventListener('change',async()=>{const f=$('fMonBoxeur').files[0];$('fMonBoxeur').value='';$('err').textContent='';await adopter(f,t=>{$('err').textContent=t+'.'});beep(700,.08,'triangle',.05)});
let lecteur=null;
const ecran3D=mode=>{fermerCombat3();const a=mode==='anim';screen('none');$('perso').hidden=false;$('perso').classList.toggle('anim',a);for(const n of ['animListe','animBarre','dosage'])$(n).hidden=!a;for(const n of ['persoCam','persoInfo','bAimant','bMiroir','bPersoTest','bBuste','bCopie'])$(n).hidden=a;$('persoForce').textContent='';avatar.decale=a&&innerWidth>900?Math.round(innerWidth*.09):0;G.mode=mode};
// Liste des animations : une ligne par coup, main gauche et main droite côte à côte. En haut, on passe de ses propres gestes
// à ceux du boxeur : le même coup reste affiché, pour comparer.
const COUPS_LISTE=[['Direct','direct','tête'],['Direct','direct','corps'],['Crochet','crochet','tête'],['Crochet','crochet','corps'],['Uppercut','uppercut','']];
let idsClips=[],source='';const SOURCES=[['Boxeur',''],['Moi','moi-'],['Moi, avant','ancien-']],garderPrises=()=>{try{localStorage.setItem('c3c-prises',JSON.stringify(prises))}catch(e){}majPrises();beep(660,.08,'triangle',.05);majLecteur()};
const jouerClip=id=>{lecteur.choisir(id);lecteur.joue=true;const m=COUP_CLIP.exec(id);if(m)source=m[1]||'';majLecteur()};
const COUP_CLIP=/^(moi-|ancien-)?((?:direct|crochet|uppercut)-.*)/;
const ordreClips=()=>[...COUPS_LISTE.flatMap(([,t,z])=>['g','d'].map(c=>`${source}${t}-${c}${z==='corps'?'-corps':''}`)),...idsClips.filter(i=>!COUP_CLIP.test(i))].filter(i=>idsClips.includes(i));
const rangerClips=l=>{
  idsClips=l.map(c=>c.id);const L=$('animListe'),el=(n,t,cl)=>{const e=document.createElement(n);if(t)e.textContent=t;if(cl)e.className=cl;return e},
    bouton=(t,f)=>{const b=el('button',t);b.type='button';b.addEventListener('click',f);return b};
  const h=el('div','','asource');for(const[t,v]of SOURCES){const b=bouton(t,()=>{const m=COUP_CLIP.exec(lecteur.clip.id);source=v;if(m&&idsClips.includes(v+m[2]))jouerClip(v+m[2]);else majLecteur()});b.dataset.source=v;h.append(b)}
  const g=el('div','','agrille');for(const[n,t,z]of COUPS_LISTE){const e=el('span',n);if(z)e.append(el('i',z==='corps'?' au corps':' à la tête'));g.append(e);for(const c of['g','d']){const b=bouton(c==='g'?'Gauche':'Droite',()=>jouerClip(source+b.dataset.coup));b.dataset.coup=`${t}-${c}${z==='corps'?'-corps':''}`;b.setAttribute('aria-label',`${n} ${z} ${b.textContent}`);g.append(b)}}
  const a=el('div','','aautres');for(const c of l)if(!COUP_CLIP.test(c.id)){const b=bouton(c.nom,()=>jouerClip(c.id));b.dataset.id=c.id;a.append(b)}
  const tout=bouton('',()=>{for(const x of Object.values(ANIM_COUP).flat())if(idsClips.includes(source+x))prises[x]=source;garderPrises()});tout.id='aTout';
  L.replaceChildren(h,g,tout,el('b','Garde, esquives, enchaînements'),a);
};
const clipVoisin=d=>{const o=ordreClips(),i=o.indexOf(lecteur.clip.id);jouerClip(o[(i+d+o.length)%o.length])};
$('aPris').addEventListener('click',()=>{const m=COUP_CLIP.exec(lecteur.clip.id);if(!m)return;prises[m[2]]=m[1]||'';garderPrises()});
$('aAvant').addEventListener('click',()=>clipVoisin(-1));$('aApres').addEventListener('click',()=>clipVoisin(1));
$('bAnim').addEventListener('click',async()=>{
  beep(600,.05);if(!(await preparerAvatar()))return;
  if(!lecteur){
    const m=await import('./animations.js?v=94');lecteur=m.creerLecteur(avatar.V);
    rangerClips(m.CLIPS);
  }
  avatar.remise();ecran3D('anim');majLecteur();boucleAnim();
});
const majLecteur=()=>{
  majDosage();const id=lecteur.clip.id;for(const b of $('animListe').querySelectorAll('button')){const c=b.dataset.coup;b.setAttribute('aria-pressed',b.dataset.source!=null?b.dataset.source===source:c?source+c===id:b.dataset.id===id);if(c){b.disabled=!idsClips.includes(source+c);b.classList.toggle('pris',priseDe(c)===source)}}
  {const l=Object.values(ANIM_COUP).flat().filter(x=>idsClips.includes(source+x)),ok=l.every(x=>priseDe(x)===source);$('aTout').textContent=ok?'✓ Toute la série sert en combat':'Utiliser toute la série en combat';$('aTout').disabled=ok}
  const mc=COUP_CLIP.exec(id),pris=mc&&priseDe(mc[2])===(mc[1]||'');$('aPris').hidden=!mc;$('aPris').textContent=pris?'✓ Utilisé en combat':'Utiliser en combat';$('aPris').setAttribute('aria-pressed',!!pris);
  $('aNom').textContent=lecteur.clip.nom.replace(/ \((filmé|ancien)\)/,'');
  $('aLire').textContent=lecteur.joue?'❚❚':'▶';$('aLire').setAttribute('aria-label',lecteur.joue?'Pause':'Lecture');$('aVitesse').textContent='×'+String(lecteur.vitesse).replace('.',',');$('aMiroir').setAttribute('aria-pressed',lecteur.miroir);
};
$('aLire').addEventListener('click',()=>{lecteur.joue=!lecteur.joue;majLecteur()});
$('aVitesse').addEventListener('click',()=>{lecteur.vitesse={1:.5,.5:.25,.25:1}[lecteur.vitesse];majLecteur()});
$('aMiroir').addEventListener('click',()=>{lecteur.miroir=!lecteur.miroir;majLecteur()});
$('aTemps').addEventListener('input',()=>{lecteur.joue=false;lecteur.t=$('aTemps').value/1000*lecteur.duree*.999;majLecteur()});
// Réglages du coup affiché : on voit le résultat tout de suite, et le combat s'en sert
let poseGarde=null;const doserPose=(P,k)=>{
  if(Math.abs(k-1)<.004)return P;if(!poseGarde){const t=lecteur.t,id=lecteur.clip.id;lecteur.choisir('garde');poseGarde=lecteur.pose();lecteur.choisir(id);lecteur.t=t}
  const L={};for(const c of['G','D'])L[c]=[P['s'+c].distanceTo(P['c'+c]),P['c'+c].distanceTo(P['p'+c]),P['h'+c].distanceTo(P['g'+c]),P['g'+c].distanceTo(P['a'+c])];
  const g={};for(const n in poseGarde){const p=poseGarde[n];g[n]=p.clone();if(lecteur.miroir)g[n].x*=-1}if(lecteur.miroir)for(const n of Object.keys(g))if(n.length===2&&n[1]==='G'){const o=n[0]+'D',t=g[n];g[n]=g[o];g[o]=t}
  doser(P,g,k);for(const c of['G','D']){P['c'+c]=avatar.outils.plier(P['s'+c],P['p'+c],L[c][0],L[c][1],P['c'+c]);P['g'+c]=avatar.outils.plier(P['h'+c],P['a'+c],L[c][2],L[c][3],P['g'+c])}return P;
};
const majDosage=()=>{const id=lecteur.clip.id,ok=estCoup(id);const bx=COUP_CLIP.test(id)&&!/^(moi|ancien)-/.test(id);lecteur.mix=bx?lireMix():0;$('lMix').hidden=!bx;$('dMix').value=Math.round(lireMix()*100);$('dMixV').textContent=Math.round(lireMix()*100)+' %';$('dosage').hidden=!ok;if(!ok)return;const r=lireDosage(id);$('dAmp').value=Math.round(r.a*100);$('dVit').value=Math.round(r.v*100);$('dAmpV').textContent=Math.round(r.a*100)+' %';$('dVitV').textContent=Math.round(r.v*100)+' %'};
for(const n of['dAmp','dVit'])$(n).addEventListener('input',()=>{reglerDosage(lecteur.clip.id,$('dAmp').value/100,$('dVit').value/100);majDosage()});
$('dMix').addEventListener('input',()=>{reglerMix($('dMix').value/100);majDosage()});
$('dRemise').addEventListener('click',()=>{if(!$('lMix').hidden)reglerMix(.35);reglerDosage(lecteur.clip.id,1,1);majDosage()});
let tAnim=0;const boucleAnim=()=>{if(G.mode!=='anim')return;requestAnimationFrame(boucleAnim);const n=performance.now();if(n-tAnim<14)return;const cp=estCoup(lecteur.clip.id),rg=cp?lireDosage(lecteur.clip.id):null;lecteur.avancer(Math.min(.1,(n-tAnim)/1000)*(rg?rg.v:1));tAnim=n;if(lecteur.joue)$('aTemps').value=lecteur.t/lecteur.duree*1000;avatar.montrer(rg?doserPose(lecteur.pose(),rg.a):lecteur.pose());avatar.dessiner()};
$('bPerso').addEventListener('click',async()=>{
  beep(600,.05);if(!(await demarrerCamera()))return;
  if(!(await preparerAvatar()))return;
  G.input='cam';garderEcranAllume();avatar.remise();avatar.gaucher=gaucher;
  if(seconde&&cam2&&!seconde.active){say('Un instant…','Ouverture de la 2e caméra');await ouvrirCam2()}
  suivreCam2();
  if(!(await sePlacer())){seconde?.fermer();G.mode='menu';screen('menu');return}
  etatPerso.t=0;
  majMiroir();ecran3D('perso');bouclePerso();
});
// Test des gants : positions connues demandées une par une, pour vérifier l'avancée mesurée.
const ETAPES=[
  ['garde','Reste en garde',4,null],
  ['collees','En garde, gants collés l’un contre l’autre',6.5,null],
  ['tendu-G','Bras GAUCHE tendu vers la tête, garde-le',6.5,'G'],['garde','Reviens en garde',2.5,null],
  ['tendu-D','Bras DROIT tendu vers la tête, garde-le',6.5,'D'],['garde','Reviens en garde',2.5,null],
  ['corps-G','Bras GAUCHE tendu vers le ventre, garde-le',6.5,'G'],['garde','Reviens en garde',2.5,null],
  ['corps-D','Bras DROIT tendu vers le ventre, garde-le',6.5,'D'],['garde','Reviens en garde',2.5,null],
  ['moitie-G','Bras GAUCHE à moitié tendu',6.5,'G'],['moitie-D','Bras DROIT à moitié tendu',6.5,'D'],['garde','Reviens en garde',2.5,null],
  ['croisees','Croise et décroise lentement tes deux mains devant toi',6,null],
  ['epaules','Garde les poings au menton, tourne les épaules à gauche puis à droite',6,null],
  ['rapide-G','3 directs rapides du GAUCHE, à la tête',6.5,'G'],['rapide-D','3 directs rapides du DROIT, à la tête',6.5,'D'],
  ['rapide-corps-G','3 directs rapides du GAUCHE, au corps',6.5,'G'],['rapide-corps-D','3 directs rapides du DROIT, au corps',6.5,'D'],
  ['crochets','4 crochets : gauche, droite, gauche, droite',8,null],['uppercuts','4 uppercuts : gauche, droite, gauche, droite',8,null],
];
// Test court du buste : se pencher, reculer, tourner.
const ETAPES_BUSTE=[
  ['garde','Reste en garde',4,null],
  ['penche','Penche le buste EN AVANT et reste',6.5,'G'],['garde','Reviens en garde',3,null],
  ['recule','Recule le buste EN ARRIÈRE et reste',6.5,'D'],['garde','Reviens en garde',3,null],
  ['tourne-G','Tourne le buste, épaule GAUCHE devant, et reste',6.5,'G'],['tourne-D','Tourne le buste, épaule DROITE devant, et reste',6.5,'D'],['garde','Reviens en garde',3,null],
  ['accroupi','Plie les genoux, dos droit, et reste',6.5,null],['garde','Reviens en garde',3,null],
  ['rapide-recule','3 esquives rapides en arrière',7,'D'],
];
let testGants=0,fichierGants=null,copie=null;
const consignePerso=(t,cl='')=>{const e=$('persoTest');e.hidden=!t;e.textContent=t||'';e.className=cl};
const telecharger=(nom,donnees)=>{const a=document.createElement('a'),u=URL.createObjectURL(new Blob([JSON.stringify(donnees)],{type:'application/json'}));a.href=u;a.download=nom;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000)};
const lancerTest=async(liste,buste)=>{
  const moi=++testGants;$('bPersoTest').hidden=$('bBuste').hidden=$('bCopie').hidden=true;$('bPersoFichier').hidden=true;$('persoBilan').hidden=true;
  const s=seance={actif:true,t0:performance.now(),images:[],vus:[],essais:[]},etapes=[],mes=[];
  for(const [id,texte,duree,main] of liste){
    consignePerso(`${etapes.length+1}/${liste.length} · ${texte}`,main?'go':'attente');beep(main?880:440,.12,'triangle',.06);const t=performance.now();etapes.push({id,t:Math.round(t-s.t0),duree:duree*1000});
    while(performance.now()-t<duree*1000){
      await sleep(40);if(moi!==testGants)return;
      // on laisse le temps de lire et de prendre la position avant de mesurer ; les coups rapides comptent en entier
      if(id.startsWith('rapide')||performance.now()-t>(duree>6?3300:1300))mes.push({id,t:Math.round(performance.now()-s.t0),G:avancees.G,D:avancees.D,...Object.fromEntries(['G','D'].map(c=>{const r=mocap.res[c]||{},a=aimant.etat[c]||{};return['e'+c,[r.zh,r.za,r.part,r.dw,a.part,a.net,a.distance].map(v=>v==null?null:+v.toFixed(2))]}))});
    }
  }
  s.actif=false;consignePerso('Test terminé','go');beep(880,.3,'triangle');setTimeout(()=>{if(moi===testGants)consignePerso('')},1500);
  const pc_=v=>v==null?'pas mesuré':`${Math.round(v*100)} %`,val=(ids,c,f)=>{const l=mes.filter(m=>ids.includes(m.id)&&m[c]!=null).map(m=>m[c]).sort((a,b)=>a-b);return l.length<5?null:f==='max'?l[Math.floor(l.length*.97)]:l[l.length>>1]};
  const lignes=[['En garde, attendu 0 %',['garde','garde']],['Bras à moitié, attendu vers 50 %',['moitie-G','moitie-D']],['Bras tendu à la tête, attendu 100 %',['tendu-G','tendu-D']],['Bras tendu au corps, attendu vers 90 %',['corps-G','corps-D']],['Gants collés, attendu 0 %',['collees','collees']],['Directs rapides, le plus loin',['rapide-G','rapide-D'],'max']];
  const vu=c=>{const l=mes.map(m=>m[c]);return l.length?Math.round(100*l.filter(v=>v!=null).length/l.length):0};
  if(buste)$('persoBilan').innerHTML='<p style="margin:6px 0;font-size:18px">Merci ! Télécharge le test et envoie-le à Claude.</p>';else $('persoBilan').innerHTML=`<table><tr><th>Position</th><th>Gauche</th><th>Droite</th></tr>${lignes.map(([n,[g,d],f])=>`<tr><td>${n}</td><td>${pc_(val([g],'G',f))}</td><td>${pc_(val([d],'D',f))}</td></tr>`).join('')}<tr><td>Poing mesuré pendant le test</td><td>${vu('G')} %</td><td>${vu('D')} %</td></tr></table>`;
  $('persoBilan').hidden=false;$('bPersoTest').hidden=$('bBuste').hidden=$('bCopie').hidden=false;$('bPersoFichier').hidden=false;
  fichierGants={nom:buste?'buste':'gants',format:'gamera-gants-1',version:94,date:new Date().toISOString(),garde:gaucher?'gaucher':'droitier',aspect:+(V.videoWidth/Math.max(1,V.videoHeight)).toFixed(3),aimant:aimant.force,seances:nbSeances(),ia:{mode:D.mode,modele:D.modele,ms:Math.round(D.duree),apart:D.apart,ips:fps},etapes,mesures:mes.map(m=>({id:m.id,t:m.t,eG:m.eG,eD:m.eD,G:m.G==null?null:+m.G.toFixed(2),D:m.D==null?null:+m.D.toFixed(2)})),vus:s.vus,imu:s.imu||[],rapports:s.rapports||[],calib:{longueurs:mocap.longueurs,ref:mocap.ref,axes:{G:mocap.J.G.axe,D:mocap.J.D.axe}},impacts:s.impacts||[],images:s.images};
  seance=null;
};
$('bPersoTest').addEventListener('click',()=>lancerTest(ETAPES,false));$('bBuste').addEventListener('click',()=>lancerTest(ETAPES_BUSTE,true));
$('bPersoFichier').addEventListener('click',()=>{if(fichierGants)telecharger(`gamera-${fichierGants.nom||'gants'}-${fichierGants.date.slice(0,16).replace(/[:T]/g,'-')}.json`,fichierGants)});
// Copier l'animation : le modèle fait le coup, le joueur le refait trois fois, le jeu compare les deux gestes.
let modelesCopie=null;
const finCopie=()=>{copie=null;if(avatar)avatar.guide=null;$('vueDroite').textContent='Côté';$('bPersoTest').hidden=$('bBuste').hidden=$('bCopie').hidden=false};
$('bCopie').addEventListener('click',async()=>{
  const moi=++testGants,pris=()=>moi!==testGants;for(const n of['bCopie','bBuste','bPersoTest','bPersoFichier','persoBilan'])$(n).hidden=true;
  const {creerLecteur}=await import('./animations.js?v=94'),L=creerLecteur(avatar.V);if(!modelesCopie)modelesCopie=Object.fromEntries(A_COPIER.map(c=>[c.id,modeleDe(L,c)]));if(pris())return;
  const s=seance={actif:true,t0:performance.now(),images:[],vus:[],essais:[]},notes=[],etapes=[];copie={l:[],ep:0};$('vueDroite').textContent='Le modèle';
  // le modèle attend en garde ; depart = moment où il commence son coup, v = vitesse
  let depart=null,v=1;L.joue=false;avatar.guide=()=>{L.miroir=!miroir3D;L.t=depart==null?0:Math.min(L.duree-.03,Math.max(0,(performance.now()-depart)/1000*v));return L.pose()};
  let k=0;for(const c of A_COPIER){
    k++;L.choisir(c.id);depart=null;const titre=`${k}/${A_COPIER.length} · ${c.nom}`,l=[];
    consignePerso(`${titre} : regarde`,'attente');beep(440,.12,'triangle',.06);await sleep(700);if(pris())return;v=.6;depart=performance.now();await sleep(L.duree*1000/v+300);if(pris())return;
    for(let n=0;n<3;n++){
      depart=null;consignePerso(`${titre} : en garde`,'attente');await sleep(n?700:1000);if(pris())return;
      const t=performance.now();v=1;depart=t;consignePerso(`${titre} : à toi !`,'go');beep(880,.14,'triangle',.07);etapes.push({id:c.id,t:Math.round(t-s.t0),duree:1900});await sleep(1950);if(pris())return;
      const J=copie.l.filter(x=>x.t>t-250&&x.t<t+1900).map(x=>mesure(x.t,c.main,x.res,x.ep)),r=comparer(J,modelesCopie[c.id],c);
      if(r)l.push(r);consignePerso(r?`${r.note}/100 · ${r.conseil}`:'Je ne t’ai pas assez vu',r&&r.note>=70?'go':'attente');await sleep(1300);if(pris())return;
    }
    const tri=l.map(x=>x.note).sort((a,b)=>a-b),cs={};for(const x of l)cs[x.conseil]=(cs[x.conseil]||0)+1;
    notes.push({id:c.id,nom:c.nom,note:tri.length?tri[tri.length>>1]:null,mieux:tri.length?tri[tri.length-1]:null,conseil:Object.entries(cs).sort((a,b)=>b[1]-a[1])[0]?.[0]||'Pas mesuré',essais:l});
  }
  s.actif=false;finCopie();consignePerso('Terminé','go');beep(880,.3,'triangle');setTimeout(()=>{if(!pris())consignePerso('')},1500);
  $('persoBilan').innerHTML=`<table><tr><th>Coup</th><th>Ressemblance</th><th>À corriger</th></tr>${notes.map(n=>`<tr><td>${n.nom}</td><td>${n.note==null?'–':n.note+' %'}</td><td>${n.conseil}</td></tr>`).join('')}</table>`;
  $('persoBilan').hidden=false;$('bPersoFichier').hidden=false;
  fichierGants={nom:'copie',format:'gamera-copie-1',version:94,date:new Date().toISOString(),garde:gaucher?'gaucher':'droitier',aspect:+aspect().toFixed(3),comparaison:notes,etapes,vus:s.vus,imu:s.imu||[],rapports:s.rapports||[],impacts:s.impacts||[],calib:{longueurs:mocap.longueurs,ref:mocap.ref},images:s.images};
  seance=null;
});
$('bPersoFin').addEventListener('click',()=>{if(G.mode==='perso'&&seconde){seconde.ecouter(null);seconde.fermer()}testGants++;seance=null;finCopie();consignePerso('');$('persoBilan').hidden=true;$('bPersoTest').hidden=false;$('bPersoTest').textContent='Série de tests';$('bPersoFichier').hidden=true;$('perso').hidden=true;G.mode='menu';screen('menu');sousMenu('mAtelier')});

$('bReglage').addEventListener('click',async()=>{beep(600,.05);if(!(await demarrerCamera()))return;await optimiser();screen('menu');$('chargerEtat').hidden=false;$('chargerEtat').textContent=reglage||'Le réglage n’a pas abouti.'});

// Contrôle des manettes : assez de mesures, peu de pertes, batterie. Le résultat dit quoi faire.
const direBilan=(c,b)=>{
  const n=Math.round(b.cadence),p=Math.round(b.perte*100),nom=`${c==='G'?'Gauche':'Droite'} : `,pile=b.batterie!=null&&b.batterie<=25?' Batterie faible : recharge-la.':'';
  if(b.cadence<1)return{note:0,txt:nom+'aucune mesure reçue. Appuie sur un bouton de la manette, puis réessaie.'};
  if(b.perte>.35||b.trou>700)return{note:0,txt:`${nom}signal faible, ${n} mesures/s, ${p} % perdues en route.${pile}`};
  if(b.perte>.12)return{note:1,txt:`${nom}signal moyen, ${n} mesures/s, ${p} % perdues en route.${pile}`};
  if(b.cadence<45)return{note:2,txt:`${nom}bon signal, mais manette lente (${n} mesures/s)${b.repete?', sans doute une autre marque':''}. Ça suffit pour la profondeur.${pile}`};
  return{note:3,txt:`${nom}très bon signal, ${n} mesures/s.${pile}`};
};
let controle=0,occupe=false;
const verifierSignal=async(attente=true)=>{
  if(!attente&&occupe)return;const moi=++controle,e=$('chargerEtat'),l=['G','D'].filter(c=>joy.M[c]&&joy.M[c].pret);if(!l.length)return;
  if(attente){
    occupe=true;setTimeout(()=>{occupe=false},12000);e.hidden=false;for(let s=6;s>0;s--){e.textContent=`Contrôle des Joy-Con dans ${s} s : prends-les en main et va à ta place de jeu.`;await sleep(1000);if(moi!==controle)return}
    e.textContent='Contrôle en cours : bouge les deux mains pendant 5 secondes…';beep(660,.12,'triangle');
  }
  const t0=performance.now();await sleep(5000);if(moi!==controle||(!attente&&G.mode!=='menu'))return;
  const r=l.map(c=>({c,...direBilan(c,joy.bilan(c,t0))})),pire=Math.min(...r.map(x=>x.note));
  if(!attente&&pire>=2)return;
  const manque=l.length<2?`\nIl manque la ${l[0]==='G'?'droite':'gauche'} : clique encore une fois sur le bouton pour l’ajouter.`:'';
  e.hidden=false;e.textContent=r.map(x=>x.txt).join('\n')+(pire<2?'\nPour améliorer : rapproche-toi du PC, ferme Steam, coupe les autres appareils Bluetooth, ou mets une clé Bluetooth devant le PC avec une rallonge USB. Puis clique sur « Joy-Con » pour refaire le contrôle.':'\nC’est bon, tu peux jouer. Passe les dragonnes.')+manque;
  if(attente){beep(pire<2?300:880,.3,'triangle');for(const x of r)if(x.note>=2)joy.vibrer(x.c,160,.6)}
};
$('bJoy').addEventListener('click',async()=>{
  beep(600,.05);controle++;const e=$('chargerEtat');e.hidden=false;
  if(!joyconPossible()){e.textContent='Ce navigateur ne sait pas lire les Joy-Con. Utilise Chrome ou Edge sur PC.';return}
  const pretes=()=>['G','D'].filter(c=>joy.M[c]&&joy.M[c].pret);
  if(pretes().length===2){verifierSignal();return}
  try{
    const n=await joy.demander(),ok=pretes();
    for(const c of ok)joy.vibrer(c,160,.6);
    if(ok.length===2)verifierSignal();
    else e.textContent=ok.length?`Joy-Con ${ok[0]==='G'?'gauche':'droite'} connectée. Clique encore une fois pour ajouter l’autre.`:n?'La manette n’a pas répondu. Refais l’appairage Bluetooth, puis réessaie.':'Aucune manette choisie. Si la liste est vide, connecte d’abord les Joy-Con dans les paramètres Bluetooth de Windows.';
  }catch(x){e.textContent='Impossible d’ouvrir la manette. Ferme Steam ou tout autre logiciel qui l’utilise, puis réessaie.'}
});
// Manettes déjà autorisées : reprises seules à l'ouverture, avec un contrôle discret qui ne parle qu'en cas de problème.
if(!joyconPossible())$('bJoy').remove();else joy.reprendre().then(()=>verifierSignal(false));majJoy();

// Les réglages s'écrivent « Nom : valeur » : on les met en deux colonnes, la valeur à droite.
const enLigne=b=>{const t=b.textContent,i=t.indexOf(' : ');if(i<0||b.querySelector('b'))return;const n=document.createElement('span'),v=document.createElement('b');n.textContent=t.slice(0,i);v.textContent=t.slice(i+3);b.replaceChildren(n,v)};
for(const b of document.querySelectorAll('.lignes .cycle')){enLigne(b);new MutationObserver(()=>enLigne(b)).observe(b,{childList:true,characterData:true,subtree:true})}
