// Le mode Arcade : par-dessus les règles du combat (duel.js), une jauge de rage, un coup final à placer, et des impacts plus forts.
// Rien d'ici ne sert quand B.arcade est faux : la boxe garde ses propres règles.
import {NOMS} from './coups.js?v=106.7';
export const RAGE=6,FINI=4.5,VOL_KO=.95,TEMPS=90,ENTRACTE=9;
// Les cinq adversaires, dans l'ordre. Mêmes réglages que dans adversaires.js, plus son énergie et son super coup : annoncé, puis à
// esquiver (ou à bloquer si « bloc »). Le premier coup se prépare longuement ; dit : ce que le joueur doit faire.
// Ce qui le fait attaquer (106.6, remarque de Mehmet : « il attaque jamais, aucun combo ») :
//   attente : secondes entre deux attaques, au moins, et ce que le hasard y ajoute ; combos : ses enchaînements (G et D : sa main) ;
//   suite : sa chance d'en lancer un plutôt qu'un coup seul ; tempo : secondes pour armer chaque coup suivant ;
//   lit : la chance qu'il change d'attaque s'il voit le joueur esquiver trop tôt ; punit : la chance qu'il se couvre puis contre si on martèle.
//   boxe : ce que gardent ses coups en mode Boxe, où l'on ne se relève pas et où personne ne récupère entre deux adversaires.
export const COMBOS_ADV={tot:.5,prep:.6,coupe:.5,reprise:[.5,.6],ecart:.16,force:.6,pause:.8,insiste:.6,martele:{coups:5,en:2.6,pareil:4,garde:1.1,riposte:.3,repos:5}};// pause : secondes de plus après un enchaînement, pour riposter ; insiste : il n'attend pas plus que ça derrière les coups du joueur ; martele : tant de coups en tant de secondes, ou tant de fois le même ; il se couvre (garde), contre (riposte), puis oublie (repos) ; force : ce que gardent les coups d'un enchaînement après le premier ; tot : plus de tant de secondes avant l'impact, l'esquive est trop tôt ; prep : il réarme au moins ce temps ; coupe : on ne le coupe qu'au début, et pas deux fois de suite ; reprise : il repart vite
const J='direct-tete',C='crochet-tete',JC='direct-corps',CC='crochet-corps',G=-1,D=1;
export const ADVERSAIRES=[
  {nom:'Le Bleu',boxe:1,phrase:'Il débute, et ça se voit.',couleur:'#4FB3FF',gants:'#2F6FB0',attente:[1.3,1.3],lit:0,punit:0,tempo:.7,combos:[[[J,G],[J,D]]],lecture:.2,rythme:1.25,prep:1.2,force:.8,energie:160,garde:1.2,suite:.25,ecart:0,choix:{'direct-tete':1.3,'crochet-tete':1,'direct-corps':.7,'crochet-corps':.4},
    sup:{nom:'Le Moulinet',deg:22,coups:[{type:'crochet-tete',cote:1,prep:2,dit:'Baisse-toi !'}]}},
  {nom:'Le Cogneur',boxe:.75,phrase:'Il frappe fort, mais on le voit venir.',couleur:'#E5533B',gants:'#6B1F1A',lecture:.4,rythme:1,prep:1.05,attente:[.9,1.1],lit:.25,punit:.25,tempo:.6,combos:[[[J,G],[C,D]],[[CC,G],[C,G]]],force:1.15,energie:200,garde:1.25,suite:.45,ecart:-.12,choix:{'direct-tete':.7,'crochet-tete':1.5,'direct-corps':.6,'crochet-corps':1.4},
    sup:{nom:'La Masse',deg:30,coups:[{type:'direct-corps',cote:1,prep:1.95,dit:'Protège ton ventre !',bloc:true}]}},
  {nom:'L’Anguille',boxe:1,phrase:'Rapide et mobile. Elle touche peu fort, mais elle enchaîne.',couleur:'#2EC4B6',gants:'#0E5F59',lecture:.65,rythme:.85,prep:.9,attente:[.6,.8],lit:.45,punit:.45,tempo:.42,combos:[[[J,G],[J,D]],[[J,G],[J,G],[J,D]],[[J,G],[J,D],[JC,G]]],force:.75,energie:225,garde:.75,suite:.7,ecart:.2,choix:{'direct-tete':1.7,'crochet-tete':.8,'direct-corps':1.3,'crochet-corps':.7},
    sup:{nom:'La Rafale',deg:15,coups:[{type:'direct-tete',cote:-1,prep:1.85,dit:'Penche-toi !'},{type:'direct-tete',cote:1,prep:.3,dit:'Reste penché !'}]}},
  {nom:'Le Miroir',boxe:.75,phrase:'Il apprend tes coups. Varie, ou il les évite.',couleur:'#7A5CE6',gants:'#3B2A78',lecture:.95,rythme:.95,prep:.95,attente:[.7,.9],lit:.7,punit:.7,tempo:.48,combos:[[[J,G],[J,D],[C,G]],[[JC,D],[C,G]]],force:.95,energie:260,garde:.9,suite:.55,ecart:.08,choix:{'direct-tete':1.4,'crochet-tete':1.1,'direct-corps':.8,'crochet-corps':.7},
    sup:{nom:'Le Double',deg:18,coups:[{type:'crochet-tete',cote:-1,prep:1.85,dit:'Baisse-toi !'},{type:'crochet-tete',cote:1,prep:.75,dit:'Encore !'}]}},
  {nom:'Le Champion',boxe:.5,phrase:'Le dernier. Il sait tout faire.',couleur:'#1B1B22',gants:'#D9A520',lecture:.75,rythme:.85,prep:.92,attente:[.5,.8],lit:.75,punit:.7,tempo:.42,combos:[[[J,G],[J,D],[C,G]],[[CC,G],[C,G],[J,D]],[[J,G],[JC,D],[C,G]]],force:1.2,energie:330,garde:.9,suite:.65,ecart:0,choix:{'direct-tete':1.2,'crochet-tete':1.2,'direct-corps':1,'crochet-corps':1},
    sup:{nom:'Le Tonnerre',deg:24,coups:[{type:'crochet-tete',cote:1,prep:1.8,dit:'Baisse-toi !'},{type:'direct-tete',cote:-1,prep:1,dit:'Penche-toi !'}]}}
];
// La note de fin : les adversaires battus comptent double, puis les super coups évités et les K.-O. parfaits (trois au plus de
// chaque) ; chaque passage au tapis coûte un point.
export const noteDe=b=>{const p=b.battus*2+Math.min(3,b.supers)+Math.min(3,b.parfaits)-b.chutes;return p>=14?'S':p>=10?'A':p>=6?'B':'C'};
// Te relever : ce qui compte, c'est le chemin fait par les deux poings, en largeurs d'épaules. Mesuré dans de vrais combats : 2 à 3
// par seconde en boxant, 5 à 8 quand on enchaîne très vite. Presque pareil à 15 et à 30 images par seconde.
export const EFFORT=24,EFFORT_PLUS=8;
export function creerEffort(){
  let av=null,L=0;
  return{remise(){av=null;L=0},
    image(t,P,asp){
      const g=P[11],d=P[12],q=[P[15],P[16]];if(!g||!d||!q[0]||!q[1]||Math.min(g.v,d.v)<.35){av=null;return 0}
      const l=Math.max(.02,Math.hypot((g.x-d.x)*asp,g.y-d.y));L=Math.max(l,L*.995);let s=0;
      if(av&&t-av.t<400)for(const k of[0,1])if(q[k].v>=.3&&av.q[k].v>=.3)s+=Math.min(2,Math.max(0,Math.hypot((q[k].x-av.q[k].x)*asp,q[k].y-av.q[k].y)/L-.05));
      av={t,q:q.map(p=>({x:p.x,y:p.y,v:p.v}))};return s;
    }};
}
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
  const reset=()=>{Object.assign(B,{rage:0,feu:0,fini:null,gel:0,tremble:0,eclair:0,tSerie:0,pop:0,rages:0,parfaitFinal:false,battus:0,supers:0,parfaits:0,chutes:0,sol:null,supT:12,reposMax:ENTRACTE,ampleur:1});flammes=[];mots=[];lignes=null};
  const possible=()=>B.arcade&&B.rage>=100&&!(B.feu>0)&&!B.fini&&B.ko<=0&&B.koJ<=0&&B.repos<=0&&!B.sol&&B.temps>0;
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
  // au tapis : dix secondes pour se relever en frappant dans le vide
  const chuter=()=>{B.chutes++;B.pvJ=0;B.sol={t:0,fait:0,faut:EFFORT+EFFORT_PLUS*(B.chutes-1),n:0};B.frappe=B.ouverture=B.esq=null;B.sonne=0;B.feu=0;B.serie=0;if(B.rage>=100)B.rage=99;B.tremble=1;B.eclair=.6;dire('Au tapis !','#FF8A80',.9);son('grave',1.4);son('clameur',1)};
  const effort=d=>{if(B.sol&&B.sol.t>.8){B.sol.fait+=d;B.pop=Math.max(B.pop,Math.min(.6,d*.5))}};
  // rend 'debout', 'compte' (dix, c'est fini) ou null
  const compter=dt=>{
    const S=B.sol;S.t+=dt;const n=Math.min(10,Math.floor(S.t-.9)+1);if(S.t>.9&&n>S.n){S.n=n;beep(n>7?620:440,.12,'triangle',.09)}
    if(S.fait>=S.faut){B.sol=null;B.pvJ=B.pvJMax*Math.max(.3,.55-.1*(B.chutes-1));B.souffle=100;B.prochaineAtt=1.8;B.supT=Math.max(B.supT,7);dire('Debout !',JAUNE,1.1);son('clameur',1.5);son('montee');gagner(35);return'debout'}
    if(S.t>=11){B.sol=null;return'compte'}return null;
  };
  // presque K.-O. : il ne reste qu'un coup à placer
  const achever=()=>{const type=['uppercut','crochet-tete','direct-tete'][hasard()*3|0];B.pv=1;B.fini={type,cote:hasard()<.5?-1:1,t:0,dur:FINI};B.attaque=B.ouverture=B.esq=null;B.sonne=0;B.feu=0;B.rage=Math.min(B.rage,99);B.gel=.2;B.eclair=.7;B.tremble=1;B.texte=null;mots=[];son('montee');son('parler','Finis-le !')};
  const maj=dt=>{
    if(B.gel>0)B.gel-=dt;B.tremble=Math.max(0,B.tremble-dt*4.5);B.eclair=Math.max(0,B.eclair-dt*3);B.pop=Math.max(0,B.pop-dt*5);
    if(B.serie>0&&!B.fini&&(B.tSerie+=dt)>3)B.serie=0;
    if(B.feu>0&&(B.feu-=dt)<=0){B.feu=0;B.rage=0;if(B.ko<=0&&B.koJ<=0&&!B.repos)dire('Rage finie','#C9D3E4',.6)}
    for(const f of flammes){f.t+=dt;f.x+=f.vx*dt;f.y+=f.vy*dt}flammes=flammes.filter(f=>f.t<f.d);for(const m of mots)m.t+=dt;mots=mots.filter(m=>m.t<.65);if(lignes&&(lignes.t+=dt)>.16)lignes=null;
  };
  const nomCourt=t=>NOMS[t].replace(/ à la tête| tête/,'');
  // entre deux adversaires : qui arrive, et comment éviter son super coup
  const entracte=(W,H,K,haut,lignes)=>{
    const S=B.style,z=K*(haut?.1:.085),l=W*(haut?.88:.7);c.globalAlpha=Math.min(1,(B.reposMax-B.repos)*2.5);c.fillStyle='rgba(10,14,32,.74)';c.fillRect(0,0,W,H);c.textAlign='center';c.textBaseline='middle';
    const t=(x,y,q,coul,p=800)=>{c.font=POLICE(q,p);c.fillStyle=coul;c.fillText(x,W/2,y)};let y=H*(haut?.24:.17);
    t(`${B.battus} sur ${ADVERSAIRES.length} battu${B.battus>1?'s':''} · au suivant`,y,z*.42,'#C9D3E4',700);y+=z*1.05;t(S.nom,y,z*1.5,'#fff');c.fillStyle=S.couleur==='#1B1B22'?S.gants:S.couleur;c.fillRect(W/2-z*1.6,y+z*.85,z*3.2,z*.09);y+=z*1.5;
    for(const x of lignes(S.phrase,z*.5,l)){t(x,y,z*.5,'#C9D3E4',700);y+=z*.62}y+=z*.45;t(`Son super coup : ${S.sup.nom}`,y,z*.62,'#FF8A5C');y+=z*.75;for(const x of lignes(S.sup.coups.map(q=>q.dit).join(' Puis : ').replace('Puis : Encore !','Deux fois !').replace('Puis : Reste penché !','Et reste penché !'),z*.62,l)){t(x,y,z*.62,JAUNE);y+=z*.75}
    t(String(Math.ceil(B.repos)),H*(haut?.72:.8),z*1.5,'#fff');t(haut?'Souffle… touche l’écran pour y aller':'Souffle… A ou Entrée pour y aller',H*(haut?.8:.92),z*.42,'#C9D3E4',700);c.globalAlpha=1;c.textAlign='left';c.textBaseline='top';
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
    const sup=B.attaque&&B.attaque.sup&&!B.attaque.fait;
    if(B.sol){c.fillStyle=`rgba(8,6,20,${Math.min(.5,B.sol.t*.6)})`;c.fillRect(0,0,W,H)}
    if(B.fini||sup){const g=c.createRadialGradient(W/2,H*.42,Math.min(W,H)*.25,W/2,H*.42,Math.hypot(W,H)*.55);g.addColorStop(0,'rgba(8,6,20,0)');g.addColorStop(1,sup?`rgba(120,8,20,${.62+.14*Math.sin(B.t*13)})`:'rgba(8,6,20,.78)');c.fillStyle=g;c.fillRect(0,0,W,H)}
  };
  const ecrire=(t,x,y,z,coul,bord=.18)=>{c.font=POLICE(z);c.lineWidth=z*bord;c.strokeStyle=ENCRE;c.strokeText(t,x,y);c.fillStyle=coul;c.fillText(t,x,y)};
  // j : la place de l'énergie du joueur {x,y,w,h,s}
  const dessus=(W,H,K,haut,oeil,j)=>{
    c.textAlign='center';c.textBaseline='middle';
    for(const m of mots){const p=m.p&&oeil&&oeil.point(m.p,W,H);if(!p)continue;const z=K*.075*m.k*(1+.5*Math.exp(-m.t*16));c.save();c.translate(borne(p.x+m.x*K*.17,z*1.5,W-z*1.5),p.y-K*(.09+.05*m.t));c.rotate(m.a);c.globalAlpha=Math.min(1,(.65-m.t)*5);ecrire(m.txt,0,0,z,m.coul,.22);c.restore()}
    // la série
    if(B.serie>1&&B.ko<=0&&!B.fini&&!(B.attaque&&B.attaque.sup)){const z=K*(haut?.11:.12)*(1+.35*B.pop),x=W*(haut?.86:.9),y=H*(haut?.17:.3);ecrire(String(B.serie),x,y,z,B.serie>=10?FEU:JAUNE);ecrire('coups',x,y+z*.72,K*.04,'#fff');const r=1-B.tSerie/3,l=K*.13;c.fillStyle='rgba(20,26,46,.8)';c.fillRect(x-l/2,y+z*1.02,l,K*.008);c.fillStyle='#fff';c.fillRect(x-l/2,y+z*1.02,l*borne(r,0,1),K*.008)}
    // la rage : pleine, elle bat et dit quoi faire
    if(j){const pleine=B.rage>=100&&!(B.feu>0),v=B.feu>0?B.feu/RAGE:B.rage/100,lx=haut?j.x+j.s*3.1:j.x,lw=haut?j.w-j.s*3.1-K*.16:j.w,h=j.h*(haut?.95:.8),y=haut?j.y-j.s-h/2:j.y-h*2.1;
      c.fillStyle='rgba(20,26,46,.85)';c.beginPath();c.roundRect(lx-3,y-3,lw+6,h+6,h);c.fill();if(v>.01){c.save();c.beginPath();c.roundRect(lx,y,lw,h,h/2);c.clip();const g=c.createLinearGradient(lx,0,lx+lw,0);g.addColorStop(0,'#E5301B');g.addColorStop(1,'#FFB01F');c.fillStyle=pleine&&Math.sin(B.t*16)>0?'#fff':g;c.fillRect(lx,y,lw*v,h);c.restore()}
      if(!haut){c.textAlign='right';c.font=POLICE(j.s*.8);c.fillStyle=pleine||B.feu>0?JAUNE:'#fff';c.fillText('Rage',j.x-j.s*.5,y+h*.55);c.textAlign='center'}
      if(possible()&&B.presente<=0){const z=Math.min(K*(haut?.095:.075),W*.085)*(1+.05*Math.sin(B.t*12));ecrire(consigne(),W/2,y-z*.95,z,FEU,.2)}}
    // son super coup : le nom d'abord, puis ce qu'il faut faire
    const a=B.attaque;if(a&&a.sup&&!a.fait&&B.ko<=0){const z=Math.min(K*.13,W*.15),y=H*(haut?.17:.4),X=W*(haut?.5:a.cote>0?.8:.2),d=a.premier&&a.t<a.prep*.42;ecrire(a.sup.nom+' !',X,y,z*(1+.35*Math.exp(-a.t*9)),'#FF4A3D',.16);if(!d){const L=Math.min(z*.72,W*(haut?.92:.34)/Math.max(8,a.dit.length)*2.2);ecrire(a.dit,X,y+z*.95,L*(1+.06*Math.sin(B.t*20)),JAUNE,.2)}}
    if(B.sol){const S=B.sol,z=K*.34,u=borne(S.fait/S.faut,0,1);if(S.n>0){const k=(S.t-.9)%1;ecrire(String(S.n),W/2,H*.36,z*(1+.35*Math.exp(-k*9)),S.n>7?'#FF4A3D':'#fff',.1);const q=Math.min(K*.075,W*.072);ecrire('Frappe vite pour te relever !',W/2,H*.36+z*.68,q,JAUNE,.2);
      const w=Math.min(W*.8,K*.8),h=K*.045*(1+.25*B.pop),x=W/2-w/2,y=H*.36+z*.68+q*1.1;c.fillStyle='rgba(20,26,46,.9)';c.beginPath();c.roundRect(x-4,y-4,w+8,h+8,h);c.fill();if(u>.01){c.save();c.beginPath();c.roundRect(x,y,w,h,h/2);c.clip();c.fillStyle='#7BC950';c.fillRect(x,y,w*u,h);c.restore()}}}
    if(B.fini){// à côté de lui en paysage, au-dessus en portrait : le rond du coup reste visible
      const f=B.fini,z=Math.min(K*.15,W*.17)*(1+.4*Math.exp(-f.t*9)),y=H*(haut?.17:.4),X=W*(haut?.5:.19);ecrire('Finis-le !',X,y,z,Math.sin(B.t*18)>0?'#fff':'#FF4A3D',.16);ecrire(`${nomCourt(f.type)} ${f.cote<0?'gauche':'droit'}`,X,y+z*.8,z*.42,JAUNE)}
  };
  return{reset,maj,tempo,chuter,effort,compter,entracte,gagner,lancer,possible,touche,claque,achever,fond,dessus};
}
