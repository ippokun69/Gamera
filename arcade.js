// Le mode Arcade : par-dessus les règles du combat (duel.js), une jauge de rage, un coup final à placer, et des impacts plus forts.
// Rien d'ici ne sert quand B.arcade est faux : la boxe garde ses propres règles.
import {NOMS} from './coups.js?v=100';
export const RAGE=6,FINI=4.5,VOL_KO=.95;
const JAUNE='#FFD23F',FEU='#FF7A1A',ENCRE='#1B2A41',PALIERS=[[30,'Légendaire !'],[20,'Énorme !'],[10,'Superbe !'],[5,'Ça chauffe !']];
const POLICE=(z,p=800)=>`${p} ${z}px 'Barlow Condensed',sans-serif`,borne=(v,a,b)=>Math.max(a,Math.min(b,v));
// Les deux poings levés : coudes au-dessus des épaules et poignets au-dessus du nez. Mains sorties de l'image, les coudes suffisent
// presque ; en garde haute ils restent en bas. Il faut deux images de suite et 0,12 s, quelle que soit la cadence.
export function creerLevee(){
  let t0=null,n=0;
  return{leves:false,remise(){t0=null;n=0;this.leves=false},
    image(t,P,asp){
      const g=P[11],d=P[12],eg=P[13],ed=P[14],mg=P[15],md=P[16],nez=P[0];if(![g,d,eg,ed,mg,md,nez].every(Boolean)||Math.min(g.v,d.v,eg.v,ed.v)<.35){this.remise();return false}
      const l=Math.max(.02,Math.hypot((g.x-d.x)*asp,g.y-d.y)),ok=eg.y<g.y-.04*l&&ed.y<d.y-.04*l&&mg.y<nez.y-.12*l&&md.y<nez.y-.12*l;
      if(!ok){this.remise();return false}if(t0==null)t0=t;n++;return this.leves=n>1&&t-t0>=120;
    }};
}
export function creerArcade({c,B,beep,son,dire,hasard=Math.random,consigne=()=>'Lève les deux poings !'}){
  let flammes=[],mots=[],lignes=null,boule=null;
  const reset=()=>{Object.assign(B,{rage:0,feu:0,fini:null,gel:0,tremble:0,eclair:0,tSerie:0,pop:0,rages:0,parfaitFinal:false});flammes=[];mots=[];lignes=null};
  const possible=()=>B.arcade&&B.rage>=100&&!(B.feu>0)&&!B.fini&&B.ko<=0&&B.koJ<=0&&B.repos<=0&&B.temps>0;
  const gagner=n=>{if(B.feu>0||B.rage>=100)return;B.rage=Math.min(100,B.rage+n);if(B.rage>=100){son('montee');son('parler','Rage ! '+consigne())}};
  const lancer=()=>{
    if(!possible())return false;
    B.feu=RAGE;B.rages++;B.souffle=100;B.attaque=null;B.prochaineAtt=Math.max(B.prochaineAtt,.8);B.gel=.18;B.tremble=1;B.eclair=1;dire('RAGE !',FEU,1.1);son('rage');son('clameur',1.4);return true;
  };
  // un coup qui touche : arrêt très court de l'image, secousse, mot dessiné
  const claque=(p,f,mot,coul=JAUNE)=>{B.gel=Math.max(B.gel,.035+.05*f);B.tremble=Math.max(B.tremble,.25+.45*f);if(f>.6)lignes={p,t:0,k:f};if(mot)mots.push({p,t:0,txt:mot,coul,k:.8+.5*f,a:(hasard()-.5)*.5,x:hasard()<.5?-1:1})};
  const touche=(f,r,d,juste,exact)=>{
    B.tSerie=0;B.pop=1;const fort=exact||B.feu>0||(f.vif||1)>1.25;claque(r.point,exact?1.3:B.feu>0?.95:juste?.9:fort?.7:.25,fort||juste?['BAM !','PAF !','BOUM !','VLAN !'][hasard()*4|0]:null,B.feu>0?FEU:JAUNE);if(fort||juste)son('grave',exact?1.2:.8);
    gagner(exact?24:juste?16:4+Math.min(5,B.serie*.4));const s=PALIERS.find(x=>x[0]===B.serie);if(s){if(!(B.feu>0))dire(s[1],JAUNE,1);son('clameur',.7)}
    return Math.round(d*10*(1+Math.min(3,B.serie*.1))*(exact?2:1));
  };
  // presque K.-O. : il ne reste qu'un coup à placer
  const achever=()=>{const type=['uppercut','crochet-tete','direct-tete'][hasard()*3|0];B.pv=1;B.fini={type,cote:hasard()<.5?-1:1,t:0,dur:FINI};B.attaque=B.ouverture=B.esq=null;B.sonne=0;B.feu=0;B.rage=Math.min(B.rage,99);B.gel=.2;B.eclair=.7;B.tremble=1;B.texte=null;mots=[];son('montee');son('parler','Finis-le !')};
  const maj=dt=>{
    if(B.gel>0)B.gel-=dt;B.tremble=Math.max(0,B.tremble-dt*4.5);B.eclair=Math.max(0,B.eclair-dt*3);B.pop=Math.max(0,B.pop-dt*5);
    if(B.serie>0&&!B.fini&&(B.tSerie+=dt)>3)B.serie=0;
    if(B.feu>0&&(B.feu-=dt)<=0){B.feu=0;B.rage=0;if(B.ko<=0&&B.koJ<=0&&!B.repos)dire('Rage finie','#C9D3E4',.6)}
    for(const f of flammes){f.t+=dt;f.x+=f.vx*dt;f.y+=f.vy*dt}flammes=flammes.filter(f=>f.t<f.d);for(const m of mots)m.t+=dt;mots=mots.filter(m=>m.t<.65);if(lignes&&(lignes.t+=dt)>.16)lignes=null;
  };
  // Le temps du combat : gelé à l'impact, au ralenti pendant que l'adversaire s'envole.
  const tempo=()=>B.gel>0?.03:B.ko>0&&2.6-B.ko<VOL_KO?.36:1;
  // ---------- dessin ----------
  const creerBoule=()=>{const k=document.createElement('canvas');k.width=k.height=64;const x=k.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,240,170,.95)');g.addColorStop(.3,'rgba(255,150,30,.7)');g.addColorStop(.7,'rgba(230,50,10,.22)');g.addColorStop(1,'rgba(200,20,0,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return k};
  const fond=(W,H,K,oeil)=>{
    if(B.feu>0){
      const v=Math.min(1,B.feu*2),g=c.createRadialGradient(W/2,H/2,Math.min(W,H)*.42,W/2,H/2,Math.hypot(W,H)*.58);g.addColorStop(0,'rgba(255,90,0,0)');g.addColorStop(1,`rgba(255,80,0,${(.42+.1*Math.sin(B.t*17))*v})`);c.fillStyle=g;c.fillRect(0,0,W,H);
      if(flammes.length<70){for(const p of oeil&&oeil.gants?oeil.gants(W,H):[])for(let i=0;i<2;i++)flammes.push({x:p.x+(hasard()-.5)*K*.09,y:p.y+(hasard()-.5)*K*.07,vx:(hasard()-.5)*K*.15,vy:-K*(.25+hasard()*.4),t:0,d:.28+hasard()*.25,r:K*(.05+hasard()*.05)});flammes.push({x:hasard()*W,y:H*1.02,vx:(hasard()-.5)*K*.2,vy:-H*(.35+hasard()*.4),t:0,d:.6+hasard()*.5,r:K*(.02+hasard()*.05)})}
    }
    if(flammes.length){boule=boule||creerBoule();c.save();c.globalCompositeOperation='lighter';for(const f of flammes){const u=f.t/f.d,r=f.r*(1-.55*u)*2;c.globalAlpha=1-u;c.drawImage(boule,f.x-r/2,f.y-r/2,r,r)}c.restore()}
    if(lignes){const p=lignes.p&&oeil&&oeil.point(lignes.p,W,H);if(p){const u=lignes.t/.16;c.fillStyle=`rgba(255,255,255,${.55*(1-u)})`;for(let i=0;i<16;i++){const a=i*Math.PI/8+.2*Math.sin(i*7),r0=K*(.13+.22*u+.05*(i%3)),r1=r0+K*(.16+.12*(i%2))*lignes.k,e=.022;c.beginPath();c.moveTo(p.x+Math.cos(a)*r1,p.y+Math.sin(a)*r1);c.lineTo(p.x+Math.cos(a-e)*r0,p.y+Math.sin(a-e)*r0);c.lineTo(p.x+Math.cos(a+e)*r0,p.y+Math.sin(a+e)*r0);c.closePath();c.fill()}}}
    if(B.eclair>0){c.fillStyle=`rgba(255,244,220,${.55*B.eclair})`;c.fillRect(0,0,W,H)}
    if(B.fini){const g=c.createRadialGradient(W/2,H*.42,Math.min(W,H)*.25,W/2,H*.42,Math.hypot(W,H)*.55);g.addColorStop(0,'rgba(8,6,20,0)');g.addColorStop(1,'rgba(8,6,20,.78)');c.fillStyle=g;c.fillRect(0,0,W,H)}
  };
  const ecrire=(t,x,y,z,coul,bord=.18)=>{c.font=POLICE(z);c.lineWidth=z*bord;c.strokeStyle=ENCRE;c.strokeText(t,x,y);c.fillStyle=coul;c.fillText(t,x,y)};
  // j : la place de l'énergie du joueur {x,y,w,h,s}
  const dessus=(W,H,K,haut,oeil,j)=>{
    c.textAlign='center';c.textBaseline='middle';
    for(const m of mots){const p=m.p&&oeil&&oeil.point(m.p,W,H);if(!p)continue;const z=K*.075*m.k*(1+.5*Math.exp(-m.t*16));c.save();c.translate(borne(p.x+m.x*K*.17,z*1.5,W-z*1.5),p.y-K*(.09+.05*m.t));c.rotate(m.a);c.globalAlpha=Math.min(1,(.65-m.t)*5);ecrire(m.txt,0,0,z,m.coul,.22);c.restore()}
    // la série
    if(B.serie>1&&B.ko<=0&&!B.fini){const z=K*(haut?.11:.12)*(1+.35*B.pop),x=W*(haut?.86:.9),y=H*(haut?.17:.3);ecrire(String(B.serie),x,y,z,B.serie>=10?FEU:JAUNE);ecrire('coups',x,y+z*.72,K*.04,'#fff');const r=1-B.tSerie/3,l=K*.13;c.fillStyle='rgba(20,26,46,.8)';c.fillRect(x-l/2,y+z*1.02,l,K*.008);c.fillStyle='#fff';c.fillRect(x-l/2,y+z*1.02,l*borne(r,0,1),K*.008)}
    // la rage : pleine, elle bat et dit quoi faire
    if(j){const pleine=B.rage>=100&&!(B.feu>0),v=B.feu>0?B.feu/RAGE:B.rage/100,lx=haut?j.x+j.s*3.1:j.x,lw=haut?j.w-j.s*3.1-K*.16:j.w,h=j.h*(haut?.95:.8),y=haut?j.y-j.s-h/2:j.y-h*2.1;
      c.fillStyle='rgba(20,26,46,.85)';c.beginPath();c.roundRect(lx-3,y-3,lw+6,h+6,h);c.fill();if(v>.01){c.save();c.beginPath();c.roundRect(lx,y,lw,h,h/2);c.clip();const g=c.createLinearGradient(lx,0,lx+lw,0);g.addColorStop(0,'#E5301B');g.addColorStop(1,'#FFB01F');c.fillStyle=pleine&&Math.sin(B.t*16)>0?'#fff':g;c.fillRect(lx,y,lw*v,h);c.restore()}
      if(!haut){c.textAlign='right';c.font=POLICE(j.s*.8);c.fillStyle=pleine||B.feu>0?JAUNE:'#fff';c.fillText('Rage',j.x-j.s*.5,y+h*.55);c.textAlign='center'}
      if(possible()&&B.presente<=0){const z=Math.min(K*(haut?.095:.075),W*.085)*(1+.05*Math.sin(B.t*12));ecrire(consigne(),W/2,y-z*.95,z,FEU,.2)}}
    if(B.fini){// à côté de lui en paysage, au-dessus en portrait : le rond du coup reste visible
      const f=B.fini,z=Math.min(K*.15,W*.17)*(1+.4*Math.exp(-f.t*9)),y=H*(haut?.17:.4),X=W*(haut?.5:.19);ecrire('Finis-le !',X,y,z,Math.sin(B.t*18)>0?'#fff':'#FF4A3D',.16);ecrire(`${NOMS[f.type].replace(/ à la tête| tête/,'')} ${f.cote<0?'gauche':'droit'}`,X,y+z*.8,z*.42,JAUNE)}
  };
  return{reset,maj,tempo,gagner,lancer,possible,touche,claque,achever,fond,dessus};
}
