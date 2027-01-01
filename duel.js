// Le combat en temps réel. Personne ne demande de coup : on frappe quand on veut, où l'on veut. Les zones de contact (zones.js)
// disent ce qui est touché. L'adversaire change de garde et s'adapte ; par moments il se découvre, et le bon coup fait très mal.
import {TYPES,NOMS,famille} from './coups.js?v=106.7';
import {passeAuContact} from './defense.js?v=106.7';
import {place} from './zones.js?v=106.7';
import {dureesDe,vitesseRetour,LIEN,ECART} from './mouvements.js?v=106.7';
import {STYLES,creerLecteur,conseil} from './adversaires.js?v=106.7';
import {creerArcade,VOL_KO,ADVERSAIRES,TEMPS,ENTRACTE,COMBOS_ADV} from './arcade.js?v=106.7';
const ENCRE='#1B2A41',JAUNE='#FFD23F',BLEU='#8FD3FF',PV=290,PVJ=150;
// Trois rounds d'une minute. Entre deux, on souffle dans son coin et le coach donne un conseil.
export const ROUNDS=3,DUREE=60,PAUSE=15;
const TENUES=['#2EC4B6','#F6A03C','#8E5CE6','#7BC950','#E86FA8'];
// Force habituelle de chaque coup, en g, mesurée sur des séances réelles ; elle s'ajuste ensuite au joueur. En dessous de la part
// FAIBLE de cette force, le coup reste à mi-chemin : c'est une feinte.
const habitudes=[],vites={},larges={};
const HABITUDE={'direct-tete':4.2,'direct-corps':2.5,'crochet-tete':4.1,'crochet-corps':5.4,uppercut:5.4,'uppercut-corps':5.4},FAIBLE=.47;
// Vitesse du poing à l'image habituelle, en largeurs d'épaules par seconde ; elle s'ajuste au joueur, vite vers le haut, lentement vers le bas.
const ALLURE={'direct-tete':9,'direct-corps':9,'crochet-tete':22,'crochet-corps':19,uppercut:11,'uppercut-corps':10};
// Dégâts : la vitesse et l'amplitude multiplient la puissance du coup. Dès 90 % d'amplitude, c'est le maximum.
export const parVitesse=v=>Math.max(.5,Math.min(1.5,.4+.6*v)),parAmplitude=a=>Math.max(.3,Math.min(1,Math.pow(a/.9,1.5)));
// Largeur habituelle de chaque geste, en largeurs d'épaules (mesurée sur quatre vrais combats) ; elle s'ajuste au joueur.
// Un coup large fait plus mal, mais il se voit venir, fatigue, et laisse à découvert s'il manque. Un coup court est vif, passe mieux,
// fait peu de dégâts... sauf en contre.
const LARGEUR={'direct-tete':1.39,'direct-corps':1.38,'crochet-tete':1.88,'crochet-corps':2.05,uppercut:2.2,'uppercut-corps':1.4},COURT=.74,AMPLE=1.27;
export const parLargeur=w=>Math.max(.42,Math.min(1.75,Math.pow(w,1.15)));
const PUISSANCE={'direct-tete':3.6,'direct-corps':3.4,'crochet-tete':5.2,'crochet-corps':5,uppercut:6.4,'uppercut-corps':6};
// Le meilleur coup contre chaque ouverture, et la garde que prend alors l'adversaire
// Ce que coûte chaque coup en souffle. À mi-chemin, il coûte moins. Sans souffle, on frappe faible.
const COUT={direct:9,crochet:13,uppercut:16},SOUFFLE=100,REPRISE=15;
// Les attaques de l'adversaire. prep : le temps pendant lequel on la voit venir ; portee : au-delà, elle tombe dans le vide ;
// evite : les esquives qui marchent ; contre : le coup à placer après une parade
// parfaite, de la main qui n'a pas bloqué (après une esquive, voir contreDe).
export const ATTAQUES={
  'direct-tete':{prep:.82,portee:3.05,degats:9,souffle:4,evite:['gauche','droite','bas','recul'],contre:'crochet-tete'},
  'crochet-tete':{prep:.95,portee:2.85,degats:13,souffle:6,evite:['bas','recul'],contre:'uppercut'},
  'direct-corps':{prep:.9,portee:2.95,degats:7,souffle:18,evite:['recul'],contre:'direct-tete'},
  'crochet-corps':{prep:.98,portee:2.85,degats:10,souffle:22,evite:['recul'],contre:'crochet-tete'}
};
// Le contre après une esquive : c'est la main du côté où le poids est passé qui est chargée. cote : -1 main gauche, 1 main droite.
//  - penché d'un côté : cette main-là, en crochet si c'est la main avant, en direct si c'est la main arrière ;
//  - baissé sous un crochet : on ressort du côté d'où il venait (son bras gauche arrive à notre droite), en uppercut ;
//  - baissé sous un direct : direct au corps de la main arrière ;
//  - en arrière : le poids est sur la jambe arrière, donc direct de la main arrière.
// lat : de quel côté la tête était en se baissant, si le joueur s'est aussi penché.
export const contreDe=(att,cote,quoi,gaucher=false,lat=0)=>{
  const arriere=gaucher?-1:1;
  if(quoi==='gauche'||quoi==='droite'){const c=quoi==='gauche'?-1:1;return{type:c===arriere?'direct-tete':'crochet-tete',cote:c}}
  if(quoi==='bas'){const p=Math.abs(lat)>.2?Math.sign(lat):0;if(att.startsWith('crochet'))return{type:'uppercut',cote:p||-cote};return p&&p!==arriere?{type:'crochet-corps',cote:p}:{type:'direct-corps',cote:arriere}}
  return{type:'direct-tete',cote:arriere};
};
export const VOL=.17,RETOUR=.5;
export function creerDuel({c,couleurs,symbole,taille,beep,fin,hasard=Math.random,style=()=>'cogneur',enArcade=()=>false,enEcole=()=>false,consigne,doigt=()=>false,bouton=()=>null,rythme=()=>null,retour=()=>null,ecart=()=>ECART,regulier=()=>0}){
  // le retour du bras à la caméra : un réglage de l'atelier. Sans caméra, retour() est null et rien ne change.
  const reculer=al=>{const r=retour();if(r&&al&&al.id&&!al.phases)al.retour=vitesseRetour(r,al.id,al.vit)};
  const lecteur=creerLecteur(),compte=()=>({touches:0,bloques:0,bloquesTete:0,loin:0,pres:0,vide:0,luiEsquive:0,repete:0,ample:0,teteNue:0,corpsNu:0,contres:0,pris:0}),son=(n,...a)=>arene&&arene.son&&arene.son(n,...a);
  const B={},borne=(v,a,b)=>Math.max(a,Math.min(b,v));
  // En boxe, le joueur choisit un des cinq de l'arcade (style() donne son numéro, de 1 à 5) : même caractère, même niveau, mais les règles de la boxe.
  const nouveau=()=>{const s=B.arcade?B.niveau:style();const A=ADVERSAIRES[s-1];B.style=A?B.arcade?A:{...A,force:A.force*A.boxe}:STYLES[s]||STYLES.cogneur;if(A)B.niveau=s;B.plan=null;B.coupes=0;B.contrer=false;B.tMartele=-9;B.rafale=[];B.supT=11;lecteur.remise();B.esq=null;B.reste=0;B.decouvert=0;B.tVoix=-99;B.presente=3.4;B.attaque=null;B.prochaineAtt=3.2;B.pvMax=B.arcade?B.style.energie:Math.round(PV*(B.style.pv||1))+(B.niveau-1)*25;B.pv=B.pvMin=B.pvMax;B.ko=0;B.garde='haute';B.gardeR=1.6;B.sonne=0;B.fatigue=0;B.ouverture=null;B.recus={haute:0,cotes:0,basse:0}};
  const reset=()=>{habitudes.length=0;B.ecole=!!enEcole();B.arcade=!B.ecole&&!!enArcade();arcade.reset();B.resolu=-9;B.depuis=9;B.file=B.suite=null;B.rd=compte();Object.assign(B,{duel:true,round:1,repos:0,conseil:'',luiEsquives:0,t:0,temps:DUREE,score:0,serie:0,meilleure:0,reussis:0,rates:0,feintes:0,bloques:0,critiques:0,kos:0,notes:{parfait:0,bien:0,presque:0,touche:0},niveau:1,forceMax:0,cible:null,histoire:[],elan:{},frappe:null,poing:null,touche:0,toucheCote:0,toucheHaut:true,texte:null,effets:[],nombres:[],loin:false,seul:false,pvJ:PVJ,pvJMax:PVJ,pvJMin:PVJ,souffle:SOUFFLE,koJ:0,issue:null,esquives:0,parades:0,pris:0,contres:0,derAtt:null,mal:0,posture:null,der:{'-1':-9,'1':-9},vu:{'-1':-9,'1':-9},parti:{'-1':-9,'1':-9},retenus:[]});if(B.arcade)B.temps=TEMPS;nouveau()};
  const dire=(t,coul,r=.8)=>{B.texte={t,coul,r}};
  // le mode Arcade (arcade.js) : rage, coup final, impacts. Tout passe par B.arcade.
  const arcade=creerArcade({c,B,beep,son,dire,hasard,consigne});
  reset();
  // ---------- l'adversaire se protège ----------
  const changerGarde=()=>{
    const l=['haute','cotes','basse'].filter(g=>g!==B.garde),peur=g=>.6+B.recus[g]*(.35+B.niveau*.12);let s=l.reduce((a,g)=>a+peur(g),0)*hasard(),g=l[0];for(const x of l){s-=peur(x);if(s<=0){g=x;break}}
    B.garde=g;for(const k in B.recus)B.recus[k]*=.6;B.gardeR=Math.max(.7,2.7-B.niveau*.22)*(.7+hasard()*.7)*B.style.garde;
  };
  // ---------- l'adversaire attaque ----------
  // Il arme son coup (on le voit venir), puis frappe là où était la tête du joueur : à toi de ne plus y être, ou de te couvrir.
  // Ses enchaînements sont écrits d'avance (arcade.js) : on peut les apprendre. plan : ce qu'il lui reste à lancer.
  const enchainer=()=>{const[type,cote]=B.plan.shift();B.reste=B.plan.length;B.attaque={type,cote,t:0,prep:B.style.tempo,contre:false,fait:false,quoi:null,combo:true};son('vent',cote*-.4,.8);beep(320,.07,'triangle',.035)};
  // Il voit le joueur esquiver trop tôt : il garde son coup, et en arme un que cette esquive n'évite pas.
  const relire=()=>{
    const a=B.attaque,S=B.style,K=COMBOS_ADV;if(!S.lit||a.sup||a.fait||a.combo||a.lu||a.prep+VOL-a.t<K.tot)return;const q=lire().quoi;if(!q||q==='recul'||!ATTAQUES[a.type].evite.includes(q))return;
    a.lu=true;if(hasard()>=S.lit)return;const l=Object.keys(ATTAQUES).filter(t=>!ATTAQUES[t].evite.includes(q));let x=l.reduce((s,t)=>s+S.choix[t],0)*hasard(),type=l[0];for(const t of l){x-=S.choix[t];if(x<=0){type=t;break}}
    B.plan=null;B.reste=0;B.attaque={type,cote:a.cote,t:0,prep:Math.max(K.prep,ATTAQUES[type].prep*S.prep*.7),contre:false,fait:false,quoi:null,lu:true,change:true};dire('Il t’a vu !',BLEU,.7);son('vent',a.cote*-.4,.8)};
  // Le joueur martèle : il se couvre là où ça tape, puis contre, et ce contre-là ne se coupe pas.
  const punir=(type,rep)=>{
    const S=B.style,K=COMBOS_ADV.martele;if(!S.punit||B.ecole)return;B.rafale.push(B.t);B.rafale=B.rafale.filter(t=>B.t-t<K.en);
    if(B.rafale.length<K.coups&&rep<K.pareil||B.t-B.tMartele<K.repos||B.attaque||B.ouverture||B.sonne>0||B.feu>0||B.fini||B.loin)return;B.tMartele=B.t;if(hasard()>=S.punit)return;
    B.garde=type.endsWith('corps')?'basse':type.startsWith('crochet')?'cotes':'haute';B.gardeR=K.garde;B.contrer=true;B.prochaineAtt=K.riposte;dire('Il se couvre…',BLEU,.6)};
  const attaquer=(vite=false)=>{
    B.contrer=false;
    B.plan=null;if(B.style.combos)B.reste=0;
    // Il choisit selon ses goûts, et vise de préférence ce que ta garde laisse ouvert : plus il lit bien, plus il le fait.
    const l=[],{garde:g,ventre}=lire(),S=B.style;for(const type in ATTAQUES)for(const cote of[-1,1]){const corps=type.endsWith('corps'),part=passeAuContact(g,corps,type.startsWith('crochet')?(cote<0?'D':'G'):null,ventre);l.push({type,cote,p:S.choix[type]*(.25+Math.pow(part,1+S.lecture*1.5))*(B.derAtt&&B.derAtt.type===type?.45:1)*(type==='direct-tete'&&cote<0?1.3:1)})}
    let x=l.reduce((a,b)=>a+b.p,0)*hasard(),c=l[0];for(const b of l){x-=b.p;if(x<=0){c=b;break}}
    const enchaine=!S.combos&&B.reste>0;if(enchaine)B.reste--;else if(!vite&&S.combos){if(hasard()<S.suite){const p=S.combos[hasard()*S.combos.length|0];c={type:p[0][0],cote:p[0][1]};B.plan=p.slice(1);B.reste=B.plan.length}}else if(!vite)B.reste=hasard()<S.suite+(B.niveau-1)*.05?(hasard()<.35?2:1):0;
    const A=ATTAQUES[c.type];B.attaque={type:c.type,cote:c.cote,t:0,prep:A.prep*S.prep*Math.max(.62,1-(B.niveau-1)*.08)*(vite?.62:enchaine?.68:1),contre:!!vite,fait:false,quoi:null};son('vent',c.cote*-.4,.8);beep(320,.07,'triangle',.035);
  };
  // Le super coup d'un adversaire de l'arcade : annoncé, impossible à couper, et il faut faire le bon geste. n : lequel de la suite.
  const superCoup=(sup=B.style.sup,n=0,rate=false)=>{const x=sup.coups[n];B.reste=0;B.supT=16+hasard()*5;B.attaque={type:x.type,cote:x.cote,t:0,prep:x.prep,fait:false,quoi:null,sup,n,rate,dit:x.dit,bloc:!!x.bloc,premier:n===0};if(!n){B.texte=null;son('montee');son('parler',sup.nom+' !')}else son('vent',x.cote*-.4,1.2)};
  const conclureSuper=a=>{
    const A=ATTAQUES[a.type],d=lire(),corps=a.type.endsWith('corps'),part=passeAuContact(d.garde,corps,a.type.startsWith('crochet')?(a.cote<0?'D':'G'):null,d.ventre),fin=a.n===a.sup.coups.length-1,recul=d.dist>A.portee||d.quoi==='recul',ok=recul||d.quoi&&A.evite.includes(d.quoi)?'esquive':a.bloc&&part<=.5?'bloque':'touche';
    a.fait=true;a.quoi=ok;a.comment=ok==='esquive'?recul?'recul':d.quoi:ok;B.derAtt={type:a.type,cote:a.cote,quoi:ok,comment:a.comment};
    if(ok==='touche'){a.rate=true;B.pris++;B.serie=0;B.mal=.45;B.pvJ-=a.sup.deg*(part<=.5?.6:1);son('recu',corps?'corps':'tete',false,a.cote*-.4);son('grave',1);B.tremble=1.2;dire('Aïe !','#FF8A80',.7);ressentir(0,260,1);arcade.gagner(4)}
    else{son('vent',a.cote*-.5,1.8);if(ok==='bloque'){son('recu','corps',true,a.cote*-.4);B.tremble=.7;ressentir(0,90,.5)}
      if(fin&&!a.rate){B.supers++;B.score+=500;arcade.gagner(40);B.souffle=SOUFFLE;son('clameur',1.3);dire('Super coup évité !',JAUNE,1.2);B.ouverture={...(ok==='bloque'?{type:A.contre,cote:a.cote}:contreDe(a.type,a.cote,a.comment,d.gaucher,d.lat)),t:0,dur:2.3}}}
    if(arene&&arene.recevoir&&ok!=='esquive')arene.recevoir(a.type,a.cote,ok);if(B.pvJ<=0)arcade.chuter();
  };
  // essoufflé, le joueur est une proie : il en profite
  const delai=()=>B.style.attente?(B.style.attente[0]+hasard()*B.style.attente[1])*(B.souffle<25?.6:1):(Math.max(.7,1.9-B.niveau*.15)+hasard()*1.6)*(B.souffle<25?.45:1)*B.style.rythme;
  // 0 : en forme, 1 : vidé. Ça se voit, ça s'entend, et ses coups ralentissent.
  const fatigue=()=>borne((38-B.souffle)/34,0,1);
  const lire=()=>arene&&arene.defense?arene.defense():{garde:'garde',quoi:null,dist:2.4};
  // d.vu : à la caméra, une vraie protection vue à l'instant de l'impact compte en entier, même si un coup vient de partir
  const conclure=()=>{
    const a=B.attaque;if(a.sup){conclureSuper(a);return}const A=ATTAQUES[a.type],d=lire(),corps=a.type.endsWith('corps'),part=Math.max(B.decouvert>0?.85:0,passeAuContact(d.garde,corps,a.type.startsWith('crochet')?(a.cote<0?'D':'G'):null,d.ventre)),pare=part<=.5,frappait=!(d.vu&&pare)&&(B.suite?!!B.frappe||B.depuis<.14:B.t-Math.max(B.der[-1],B.der[1])<.24);a.fait=true;
    const quoi=d.dist>A.portee||d.quoi==='recul'?'recul':d.quoi&&A.evite.includes(d.quoi)?d.quoi:pare?'bloque':'touche';a.quoi=quoi==='bloque'||quoi==='touche'?quoi:'esquive';a.comment=quoi;if(a.quoi!=='touche')B.rafale=[];B.derAtt={type:a.type,cote:a.cote,quoi:a.quoi,comment:quoi};
    if(a.quoi==='esquive'){
      // il frappe dans le vide et se découvre : c'est le moment de contrer
      B.esquives++;B.reste=0;if(B.arcade)arcade.gagner(15);son('vent',a.cote*-.5,1.6);son('clameur',.4);B.souffle=Math.min(SOUFFLE,B.souffle+8);dire('Contre !',JAUNE,1);beep(660,.09,'triangle',.06);setTimeout(()=>beep(990,.12,'triangle',.06),80);
      B.ouverture={...contreDe(a.type,a.cote,d.quoi||quoi,d.gaucher,d.lat),t:0,dur:quoi==='recul'?1.5:1.7};return;
    }
    const vide=B.souffle<25,parfait=part<.15&&!frappait&&!vide,f=a.quoi==='bloque'?(frappait||vide?Math.max(.55,part):part):(frappait||vide?1.4:1)*Math.max(part,.6),deg=A.degats*f*(1+(B.niveau-1)*.1)*B.style.force*(a.combo?COMBOS_ADV.force:1);if(a.quoi==='touche'){B.rd.pris++;B.rd[corps?'corpsNu':'teteNue']++}else if(parfait)son('clameur',.35);son('recu',corps?'corps':'tete',a.quoi==='bloque',a.cote*-.4);
    B.pvJ-=deg;B.souffle=Math.max(0,B.souffle-A.souffle*(a.quoi==='bloque'?.5:1));
    if(B.arcade){arcade.gagner(a.quoi==='touche'?4:parfait?18:7);if(a.quoi==='touche')B.tremble=.8}
    if(a.quoi==='bloque'){B.parades++;if(parfait){B.souffle=Math.min(SOUFFLE,B.souffle+14);B.ouverture={type:A.contre,cote:a.cote,t:0,dur:1.05}}dire(parfait?'Parade parfaite !':f<.3?'Bloqué':f<.5?'Bloqué en partie':'Mal bloqué',parfait?JAUNE:BLEU,parfait?.8:.5);ressentir(0,70,.4)}
    else{B.pris++;B.serie=0;B.mal=.45;dire(a.type.endsWith('corps')?'Au corps !':'Touché !','#FF8A80',.6);ressentir(0,200,.9)}
    if(arene&&arene.recevoir)arene.recevoir(a.type,a.cote,a.quoi);
    if(B.pvJ<=0&&B.arcade)arcade.chuter();else if(B.pvJ<=0)tomberJ();
  };
  const tomberJ=()=>{
    B.pvJ=0;B.koJ=2.8;B.feu=0;B.frappe=null;dire('K.-O.','#FF8A80',2.2);son('clameur',1.4);[330,262,196].forEach((q,i)=>setTimeout(()=>beep(q,.2,'triangle',.08),i*160));
  };
  const maj=reel=>{
    // « Entraîner l'IA » : il encaisse sans jamais attaquer ni tomber
    if(B.ecole){B.temps=DUREE;B.prochaineAtt=9;B.souffle=SOUFFLE;B.fatigue=B.sonne=B.presente=0;B.pv=B.pvMin=B.pvMax}
    // en arcade, l'image se fige à l'impact et l'adversaire ralentit pendant la rage ; l'horloge des coups, elle, reste la vraie
    let dt=reel,lent=1;B.t+=reel;if(B.arcade){arcade.maj(reel);dt*=arcade.tempo();if(B.feu>0)lent=.4}
    B.depuis+=dt;B.touche=Math.max(0,B.touche-dt);if(B.poing&&(B.poing.t+=dt)>.3)B.poing=null;if(B.texte&&(B.texte.r-=dt)<=0)B.texte=null;
    for(const e of B.effets)e.t+=dt;B.effets=B.effets.filter(e=>e.t<.35);for(const n of B.nombres)n.t+=dt;B.nombres=B.nombres.filter(n=>n.t<.9);
    for(const k in B.elan)if((B.elan[k].t+=dt)>.55)delete B.elan[k];
    B.pvMin+=(B.pv-B.pvMin)*Math.min(1,dt*2.4);
    B.pvJMin+=(B.pvJ-B.pvJMin)*Math.min(1,dt*2.4);B.mal=Math.max(0,B.mal-dt);
    if(B.presente>0)B.presente-=dt;if(B.decouvert>0)B.decouvert-=dt;if(B.esq&&(B.esq.t+=dt)>.8)B.esq=null;
    if(B.repos>0){
      // dans le coin : on souffle, on récupère un peu, puis la cloche
      B.repos-=dt;B.feu=0;B.attaque=B.ouverture=B.frappe=null;B.sonne=0;B.souffle=Math.min(SOUFFLE,B.souffle+dt*12);B.pvJ=Math.min(B.pvJMax,B.pvJ+dt*.9);B.pv=Math.min(B.pvMax,B.pv+dt*.7);
      if(B.repos<=0&&B.arcade){B.repos=0;B.temps=TEMPS;B.prochaineAtt=2.2;dire(B.style.nom+' !',JAUNE,1.3);son('cloche',1);son('clameur',.6)}
      else if(B.repos<=0){B.repos=0;B.round++;B.temps=DUREE;B.rd=compte();B.prochaineAtt=2.4;lecteur.remise();dire('Round '+B.round,JAUNE,1.3);son('cloche',1);son('clameur',.6)}
      return;
    }
    const finir=i=>{B.issue=i;B.feu=0;son('cloche',3);fin()};
    // l'arcade : un adversaire de moins, le suivant arrive pendant qu'on souffle
    const suivant=()=>{B.battus++;if(B.battus>=ADVERSAIRES.length){B.ko=.001;finir('gagne');return}B.ko=0;B.niveau++;nouveau();B.presente=0;B.fini=B.frappe=null;B.feu=0;B.serie=0;B.repos=B.reposMax=ENTRACTE;B.pvJ=Math.min(B.pvJMax,B.pvJ+B.pvJMax*.45);son('cloche',2);son('parler','Au suivant ! '+B.style.nom)};
    if(B.sol){if(B.attaque&&(B.attaque.t+=dt)>B.attaque.prep+VOL+RETOUR)B.attaque=null;if(arcade.compter(dt)==='compte')tomberJ();return}
    if(B.ko>0){B.ko-=dt;B.frappe=null;B.attaque=null;if(B.ko<=0&&B.arcade)suivant();else if(B.ko<=0){B.ko=.001;finir('gagne')}return}
    if(B.koJ>0){B.koJ-=dt;if(B.attaque&&(B.attaque.t+=dt)>B.attaque.prep+VOL+RETOUR)B.attaque=null;if(B.koJ<=0){B.koJ=.001;finir('perdu')}return}
    if(B.t-Math.max(B.der[-1],B.der[1])>.45&&!(B.frappe&&B.frappe.phases))B.souffle=Math.min(SOUFFLE,B.souffle+dt*REPRISE*(B.arcade?1.5:1)*(lire().garde==='relache'?1.7:1));
    if(B.frappe&&(B.frappe.t+=dt)>=B.frappe.vol)resoudre();
    if(B.retenus.length)lancerRetenus();if(B.file)servir();const vole=B.frappe&&B.frappe.phases;// le coup est en route : le temps pour riposter compte à l'appui, pas à l'impact
    if(B.fini){if((B.fini.t+=vole?0:dt)>B.fini.dur){B.fini=null;B.pv=B.pvMax*.12;B.prochaineAtt=1.2;changerGarde();dire('Il tient bon !',BLEU,1.1);son('clameur',.5)}return}
    B.temps-=dt;if(B.temps<=0&&B.arcade){B.temps=0;if(B.pvJ/B.pvJMax>=B.pv/B.pvMax){B.score+=500;suivant()}else finir('points-');return}
    if(B.temps<=0){B.temps=0;if(B.round<ROUNDS){B.repos=PAUSE;B.conseil=conseil(B.rd,B.conseil,B.seul);B.attaque=B.ouverture=B.frappe=null;son('cloche',2);son('parler',B.conseil);return}const m=B.pvJ/B.pvJMax,l=B.pv/B.pvMax;finir(Math.abs(m-l)<.03?'egalite':m>l?'points+':'points-');return}
    if(B.arcade)B.supT-=dt;
    B.fatigue=Math.max(0,B.fatigue-dt*5);if(B.sonne>0){B.sonne-=dt;return}
    if(B.attaque){const a=B.attaque;a.t+=dt*lent;if(!a.fait&&a.t>=a.prep+VOL)conclure();if(B.sol)return;if(a.fait&&a.quoi==='esquive')B.plan=null;relire();if(a.sup&&a.n<a.sup.coups.length-1&&a.t>=a.prep+VOL+.16){superCoup(a.sup,a.n+1,a.rate);return}if(a.t>=a.prep+VOL+(B.reste>0?B.plan?COMBOS_ADV.ecart:RETOUR*.5:RETOUR)){B.attaque=null;if(!B.reste)B.coupes=0;if(B.plan&&B.reste>0&&!B.ouverture&&!B.loin&&!(B.feu>0)){enchainer();return}B.prochaineAtt=B.reste>0?.04:delai()+(a.combo?COMBOS_ADV.pause:0);if(!B.ouverture)changerGarde()}else if(!B.ouverture)return}
    if(B.ouverture){B.ouverture.t+=vole?0:dt;if(B.ouverture.t>B.ouverture.dur){B.ouverture=null;B.rates++;B.prochaineAtt=.8+hasard();changerGarde()}return}
    if((B.prochaineAtt-=dt*lent)<=0&&!B.loin&&(!B.frappe||B.contrer||B.style.combos&&B.prochaineAtt<-COMBOS_ADV.insiste)){if(B.arcade&&B.supT<=0&&!(B.feu>0)&&!B.contrer)superCoup();else attaquer(!!B.contrer);return}
    if((B.gardeR-=dt*lent)<=0)changerGarde();
  };
  // ---------- les coups du joueur ----------
  // arene : { frapper(cote,type,vol), contact(cote,type) } donnée par la scène 3D ; ressentir : vibration de la Joy-Con
  let arene=null,ressentir=()=>{},forces={...HABITUDE};try{const f=JSON.parse(localStorage.getItem('c3c-forces'));for(const t in forces)if(f&&f[t]>0)forces[t]=borne(f[t],HABITUDE[t]*.5,HABITUDE[t]*1.8)}catch(e){}
  // pic : la plus grande poussée sentie par la Joy-Con pendant ce coup, ou null sans Joy-Con. Vrai si le coup va jusqu'au bout.
  const entier=(type,pic)=>{if(pic==null)return true;const ok=pic>=forces[type]*FAIBLE;forces[type]=borne(forces[type]+(pic-forces[type])*(pic>forces[type]?.08:.04),HABITUDE[type]*.5,HABITUDE[type]*1.8);try{localStorage.setItem('c3c-forces',JSON.stringify(forces))}catch(e){}return ok};
  // Le plus tôt où cette main peut partir à l'écran, sans couper le coup d'avant (délai minimum, voir ECART)
  const libreA=cote=>Math.max(B.parti[cote]+ecart().meme,B.parti[-cote]+ecart().autre);
  const lancerRetenus=()=>{while(B.retenus.length&&B.retenus[0].quand<=B.t){const r=B.retenus.shift();if(B.t-r.quand<.2)partir(r.cote,r.type,r.force,r.vol,r.plein,r.geste_)}};
  const partir=(cote,type,force,vol=.1,plein=true,geste_=null)=>{
    if(B.arcade||B.ecole)plein=true;// pas de feinte en arcade : un coup un peu mou part quand même
    // une frappe vive arrive plus vite, une frappe retenue plus tard
    const al=arene&&arene.allure?arene.allure(cote,type,geste_?geste_.vif:force/forces[type],geste_&&geste_.avance):null;const w=geste_&&geste_.large||1,las=fatigue(),ph=geste_&&geste_.rythme&&al&&al.id?dureesDe(geste_.rythme,al.id,{lien:B.depuis<LIEN.chaine&&B.dernier?B.dernier.cote===cote?'meme':'autre':null,las,vite:al.vit}):null;if(al){al.vit*=Math.pow(w,-.3)*(1-.28*las);al.amp=borne(al.amp*Math.pow(w,.25),.5,1.35);vol=borne(.105/(al.vit*al.nat),.07,.28)}if(geste_&&geste_.doute)vol=Math.max(vol,.2);else if(geste_&&geste_.lance)vol=Math.max(.07,vol*.7);// nom pas encore sûr : le gant arrive un peu plus tard ; déjà en route (départ commun) : un peu plus tôt
    if(ph){vol=ph.elan+ph.frappe;al.phases=ph}reculer(al);// rythme choisi : ses durées à lui, et son attente (voir coup)
    // deux fois le même coup de la même main en moins de 0,4 s : c'est le retour du bras, pas un nouveau coup
    // vu : quand le coup d'avant a été reconnu, même s'il attend encore son tour à l'écran
    if(!recoit()||!ph&&!(geste_&&geste_.retenu)&&B.t-B.vu[cote]<(!(geste_&&geste_.reparti)&&(B.retenus.at(-1)||B.frappe||B.dernier)&&(q=>q.cote===cote&&q.type===type)(B.retenus.at(-1)||B.frappe||B.dernier)?borne(.42/(al?al.nat:1),.35,.5):.27))return false;
    if(!ph&&!(geste_&&geste_.retenu)){B.vu[cote]=B.t-(geste_&&geste_.tard||0);const quand=geste_&&!geste_.bouton?Math.max(libreA(cote),geste_.age!=null&&regulier()?B.t+regulier()-geste_.age:0):0;if(quand>B.t+.01){if(B.retenus.length>=ecart().places||quand-B.t>ecart().attente)return false;B.parti[cote]=quand;B.retenus.push({quand,cote,type,force,vol,plein,geste_:{...geste_,retenu:true}});return true}}
    B.parti[cote]=B.t;if(B.frappe)resoudre();B.suite=ph;
    const s0=B.souffle;B.souffle=Math.max(0,s0-COUT[famille(type)]*(plein?1:.4)*(geste_?borne(.55+.45*geste_.vif,.6,1.2):1)*(.5+.5*w)*(B.arcade?(B.feu>0||B.fini?0:.55):1));if(s0>=25&&B.souffle<25){B.rd.vide++;dire('À bout de souffle',BLEU,1.1);if(B.t-(B.tVoix||-99)>13){B.tVoix=B.t;son('parler',['Souffle !','Respire, garde tes mains hautes !','Doucement, choisis tes coups !'][hasard()*3|0])}}
    // il a remarqué ce coup ? Alors il l'esquive avant même qu'il arrive. Un coup nouveau le surprend toujours.
    const rep=lecteur.noter(B.t,cote,type),libre=!B.ecole&&B.sonne<=0&&!(B.arcade&&(B.feu>0||B.fini))&&!B.ouverture&&!B.loin&&!(B.attaque&&!B.attaque.fait&&B.attaque.t>B.attaque.prep*.5),lu=libre&&hasard()<(lecteur.chance(B.style.lecture)*(w<COURT?.35:1)+(w>AMPLE?(w-1.1)*(.32+.36*B.style.lecture):0))*(B.arcade?.6:1);if(rep>2)B.rd.repete++;punir(type,rep);if(rep===2&&B.style.lecture>.6&&!B.texte)dire('Il s’habitue…',BLEU,.6);
    const esq=lu&&plein;if(esq)B.esq={t:0,type:type.startsWith('direct')&&!type.endsWith('corps')?'cote':type.endsWith('corps')?'recul':'bas',s:cote};
    // un geste gardé un instant par le tri est joué en retard : les délais entre deux coups comptent depuis le geste
    B.der[cote]=B.t-(geste_&&geste_.tard||0);B.frappe={cote,phases:ph,lu,esq,large:w,court:w<COURT,ample:w>AMPLE,type,force,vif:geste_?geste_.vif:null,reel:al?al.reel:1,t:0,vol,plein,elan:s0>=30?1:.2+.8*s0/30};B.poing={cote,type,t:0};B.forceMax=Math.max(B.forceMax,B.elan[cote]?force:0);delete B.elan[cote];if(arene)arene.frapper(cote,type,vol,plein,{...(al||{}),vide:esq});son('effort',plein?.6+force*.08:.3);if(!plein||esq)son('vent',cote*.3,1);return true;
  };
  const resoudre=()=>{
    const f=B.frappe;B.frappe=null;if(!f)return;B.resolu=B.t;B.depuis=0;if(B.fini){finirLe(f);return}
    // à mi-chemin, le gant ne touche pas : l'adversaire, lui, peut s'y laisser prendre et protéger cet endroit
    if(!f.plein){B.dernier={...f,quoi:'feinte'};B.feintes++;
      // il croyait connaître ce coup : il part l'esquiver dans le vide, et se découvre de l'autre côté
      if(f.lu){B.attaque=null;B.ouverture={type:f.type.endsWith('corps')?'crochet-tete':'crochet-corps',cote:-f.cote,t:0,dur:1.3};B.esq={t:0,type:'cote',s:f.cote};dire('Il mord à la feinte !',JAUNE,1);son('clameur',.4);return}dire('Feinte',BLEU,.5);beep(240,.04,'sine',.03);if(B.sonne<=0&&!B.ouverture&&hasard()<.6){B.garde=f.type.endsWith('corps')?'basse':f.type.startsWith('direct')?'haute':'cotes';B.gardeR=.9+hasard()*.5}return}
    if(f.esq){
      B.dernier={...f,quoi:'esquive'};B.serie=0;B.luiEsquives++;B.rd.luiEsquive++;B.souffle=Math.max(0,B.souffle-5);if(f.ample){B.rd.ample++;B.decouvert=.75}dire(f.ample?'Trop large, il l’a vu !':'Il l’a vu venir !',BLEU,.9);
      if(!B.attaque&&hasard()<.35+B.style.lecture*.5+(f.ample?.25:0))attaquer(true);return;
    }
    let r=arene?arene.contact(f.cote,f.type):{quoi:f.type.endsWith('corps')?'corps':'tete',point:null},puis=f.vif==null?borne(.55+f.force*.115,.7,1.7):1.07*parVitesse(f.vif),ec=lire().ecart,pl=ec?place(f.type,ec):1,ampl=f.reel*pl,base=(B.arcade?4.7+(PUISSANCE[f.type]-4.7)*.35:PUISSANCE[f.type])*puis*parAmplitude(ampl)*parLargeur(f.large)*f.elan;f.ampl=ampl;
    // en rage, rien ne l'arrête : ni la garde, ni la distance
    if(B.arcade&&B.feu>0&&r.quoi!=='tete'&&r.quoi!=='corps')r={...r,quoi:f.type.endsWith('corps')?'corps':'tete'};
    // un coup court se faufile parfois à travers la garde
    if(r.quoi==='garde'&&f.court&&hasard()<.2){r={...r,quoi:f.type.endsWith('corps')?'corps':'tete'};f.faufile=true}
    B.dernier={...f,quoi:r.quoi};const encaisse=x=>arene&&arene.encaisser&&arene.encaisser(f.cote,f.type,x,r.quoi);
    if(r.quoi!=='tete'&&r.quoi!=='corps'){B.souffle=Math.max(0,B.souffle-4);if(!B.attaque)B.prochaineAtt=Math.min(B.prochaineAtt,.25+hasard()*.9)}
    if(r.quoi==='loin'){B.serie=0;B.rd.loin++;son('vent',f.cote*.3,1);dire(B.seul?'Il a reculé !':'Trop loin',BLEU,.6);return}
    const nombre=(t,coul,k)=>B.nombres.push({p:r.point,t:0,txt:t,coul,k}),effet=(coul,k)=>B.effets.push({p:r.point,t:0,coul,k});
    if(r.quoi==='garde'){
      B.bloques++;B.rd.bloques++;if(!f.type.endsWith('corps'))B.rd.bloquesTete++;if(B.arcade){arcade.gagner(2);arcade.claque(r.point,.1)}else B.serie=0;son('coup',.5+puis*.5,'garde',f.cote*.15);if(f.ample){B.rd.ample++;B.decouvert=.55}const d=base*(B.arcade?.3:.12);B.pv=Math.max(1,B.pv-d);B.fatigue+=base*.35;effet('#C9D3E4',.6);nombre('Bloqué','#C9D3E4',.7);encaisse(f.force);B.touche=.09;B.toucheCote=f.cote;B.toucheHaut=!f.type.endsWith('corps');B.force=1.2;ressentir(f.cote,60,.35);
    }else{
      // en arcade, la bonne main suffit pour contrer ; le coup exact donne le « parfait »
      const o=B.ouverture,exact=o&&(o.type===f.type||o.type==='uppercut'&&f.type==='uppercut-corps')&&o.cote===f.cote,juste=B.arcade?o&&o.cote===f.cote:exact;let d=(juste&&f.court?base/parLargeur(f.large)*1.15:base)*(juste?exact?4:3:o?2.2:1)*(B.sonne>0?1.35:1)*(B.arcade&&B.feu>0?1.8:1);
      B.serie++;B.meilleure=Math.max(B.meilleure,B.serie);B.reussis++;B.rd.touches++;if(pl<.75)B.rd.pres++;son('coup',(f.type.startsWith("uppercut")?.25:0)+puis*parAmplitude(ampl)*(juste?1.4:1),r.quoi,f.cote*.15);if(puis>1.35||juste)son('clameur',juste?1:.45);d*=1+Math.min(B.arcade?.8:.4,(B.serie-1)*(B.arcade?.04:.05));B.pv-=d;B.fatigue+=d;B.score+=B.arcade?arcade.touche(f,r,d,juste,exact):Math.round(d*(juste?2:1));
      encaisse(juste?f.force+7:f.force);B.touche=.3;B.toucheCote=f.cote;B.toucheHaut=r.quoi==='tete';B.toucheType=f.type;B.force=juste?8:2+f.force*.7;
      // il apprend : la garde qui aurait arrêté ce coup devient plus probable
      B.recus[r.quoi==='corps'?'basse':f.type.startsWith('direct')?'haute':'cotes']++;
      effet(juste?JAUNE:'#fff',juste?1.7:.8+f.force*.07);nombre(String(Math.round(d)),juste?JAUNE:f.ample?'#FFB347':'#fff',juste?1.7:borne(.75+d*.05,.8,1.5));if(f.faufile&&!juste)dire('Ça passe !','#9BE870',.5);else if(f.ample&&d>7&&!juste)dire('Boum !','#FFB347',.6);
      // un vrai coup placé pendant qu'il arme : son attaque est coupée
      const a=B.attaque;if(a&&!a.sup&&!a.fait&&(f.force>=3||f.court)&&f.elan>=1&&(B.style.combos?a.t<a.prep*COMBOS_ADV.coupe&&!a.combo&&!a.contre&&!B.coupes:a.t<a.prep*.85)){B.attaque=B.plan=null;if(B.style.combos)B.reste=0;B.coupes=1;const[p,q]=COMBOS_ADV.reprise;B.prochaineAtt=B.style.combos?p+hasard()*q:delai();if(!juste)dire('Coupé !',JAUNE,.8)}
      if(juste){B.critiques++;B.contres++;B.rd.contres++;B.ouverture=null;B.prochaineAtt=1.6+hasard();B.sonne=1.1;dire(B.arcade&&!exact?'Contre réussi !':'Coup parfait !',JAUNE,1);ressentir(f.cote,170,.85)}
      else{ressentir(f.cote,90,.6);if(B.fatigue>44+B.niveau*4&&B.sonne<=0&&!(a&&a.sup)){B.fatigue=0;B.sonne=1.5;B.ouverture=null;B.attaque=null;dire('Il est sonné !','#9BE870',1)}else if(pl<.75&&!B.arcade)dire('Trop près',BLEU,.6);else if(o&&!juste&&o.t>.25)o.t+=.5}
      if(B.pv<=0){if(B.arcade)arcade.achever();else tomber()}
    }
  };
  const tomber=(points=100)=>{
    B.pv=0;B.ko=2.6;B.kos++;B.score+=points;B.ouverture=null;son('clameur',2);dire('K.-O. !',JAUNE,2);[523,659,784].forEach((q,i)=>setTimeout(()=>beep(q,.15,'triangle',.08),i*120));
  };
  // Le coup final de l'arcade : la bonne main suffit, le bon coup vaut un K.-O. parfait. Un coup déjà parti ne compte pas.
  const finirLe=f=>{
    const F=B.fini,r=arene?arene.contact(f.cote,f.type):{quoi:'tete',point:null},quoi=f.type.endsWith('corps')?'corps':'tete',bon=f.cote===F.cote&&F.t>.25,exact=bon&&f.type===F.type;B.dernier={...f,quoi};
    son('coup',bon?1.5:.8,quoi,f.cote*.15);if(arene&&arene.encaisser)arene.encaisser(f.cote,f.type,bon?16:3,quoi);B.touche=.3;B.toucheCote=f.cote;B.toucheHaut=quoi==='tete';B.toucheType=f.type;B.force=bon?10:3;ressentir(f.cote,bon?300:80,bon?1:.5);
    if(!bon){if(F.t>.25)dire('L’autre main !',BLEU,.7);arcade.claque(r.point,.15);return}
    B.fini=null;B.reussis++;B.parfaitFinal=exact;if(exact)B.parfaits++;B.ampleur=exact?1.25:1;tomber(exact?3000:2000);B.eclair=1;arcade.claque(r.point,1.6);B.gel=.3;son('grave',1.5);if(exact)dire('K.-O. parfait !',JAUNE,2.4);
  };
  // La Joy-Con sent la frappe avant que l'image ait reconnu le geste : on retient sa force, le contact suit.
  const impact=(cote,force,seuil=3.2)=>{if(B.sol||B.ko>0||B.koJ>0||B.repos>0||force<seuil*.8)return false;if(arene&&B.t-B.der[cote]>.5&&B.t-B.der[-cote]>.2)arene.partir(cote);const e=B.elan[cote];B.elan[cote]={force:Math.max(force,e?e.force:0),t:0};return'parti'};
  const qualifier=()=>null;
  // L'image a reconnu un geste. marge : ce qu'il faut de certitude ; moins si la Joy-Con a senti une vraie frappe.
  // sur : la Joy-Con l'a senti, c'est un coup, quoi qu'en pense l'image (voir arbitre.js).
  const geste=(cote,x,marge=-.2,m=1,pic=null,sur=false)=>{
    if(B.repos>0||B.sol)return null;
    const m_=m<1?.75:m>1?1.15:1;
    const e=B.elan[cote],type=x.type||x.proche;if(!type)return null;if(!sur){if(x.net<marge-(e?.25:0)||x.pic<(e?3.8:4.6)*m)return null;
    // pendant qu'une main frappe, l'autre ne fait que suivre le corps : elle est ignorée un court instant, sauf si sa Joy-Con sent une vraie frappe (gauche-droite rapide)
    if(B.t-B.vu[cote]<.27||(B.t-B.vu[-cote]<.2&&!(pic!=null&&pic>=4)))return null}const f=Math.max(pic||0,e?e.force:0)||null;
    // Mesuré dans de vrais combats : lever les mains, les descendre au ventre ou se baisser donne moins de 2,75 g ; une frappe, plus.
    // Le seuil suit la force de chaque joueur. En dessous, c'est un coup lent si le bras s'allonge vraiment vers l'avant
    // pendant que l'autre main et le buste ne bougent pas. Un changement de garde bouge toujours les deux mains.
    if(pic!=null){
      if(x.net>.45&&f>1.2){habitudes.push(f);if(habitudes.length>14)habitudes.shift()}
      const h=[...habitudes].sort((a,b)=>a-b)[Math.floor(habitudes.length*.7)]||6.5,seuil=borne(h*.42,1.1,2.75)*m_;
      if(!sur&&f<seuil&&!(x.avance>=.7&&x.gain>=.28&&x.autre<.6&&x.bouge<.16&&x.net>=.1&&(type.startsWith('direct')||x.avance>=.93)))return null;
    }
    // la Joy-Con n'a presque rien senti et le geste est incertain : ce sont les mains qui changent de garde, pas un coup
    if(!sur&&pic!=null&&f<1.2&&x.net<.2)return null;
    // vivacité : la vitesse du poing à l'image et la force sentie, comparées à ce que ce joueur fait d'habitude pour ce coup
    const ref=vites[type]||ALLURE[type],rv=x.pic/ref;vites[type]=borne(ref+(x.pic-ref)*(x.pic>ref?.1:.03),ALLURE[type]*.5,ALLURE[type]*2);const lm=larges[type]||LARGEUR[type],large=x.ampleur>0?borne(x.ampleur/lm,.45,1.75):1;if(x.ampleur>0)larges[type]=borne(lm+(x.ampleur-lm)*.04,LARGEUR[type]*.7,LARGEUR[type]*1.4);const force=f||borne(1.6+x.pic*.3,2,6),vif=pic!=null&&f?Math.sqrt(borne(f/forces[type],.1,2.5)*borne(rv,.3,2.2)):Math.pow(borne(rv,.3,2.2),1.4);
    return partir(cote,type,force,.1,entier(type,pic==null?null:f)||x.avance>=.86,{vif,reparti:x.reparti,tard:x.tard,age:x.age,avance:x.avance,large,doute:x.doute,lance:x.lance})?NOMS[type]:null;
  };
  // Le bras est-il libre ? Le gant d'avant doit avoir touché, sinon son animation serait coupée en route.
  const pret=(cote,type)=>{const d=B.dernier;return!B.frappe&&B.t-(B.resolu??-9)>=.05&&B.t-B.der[cote]>=(d&&d.cote===cote&&d.type===type?.45:.3)&&!B.retenus.length&&B.t>=libreA(cote)};
  const recoit=()=>!(B.sol||B.ko>0||B.koJ>0||B.temps<=0||B.repos>0);
  // L'image a mieux vu : le coup déjà parti change de nom, tant que le gant n'est pas arrivé.
  const renommer=(cote,type)=>{
    const r=B.retenus.findLast(r=>r.cote===cote);if(r){r.type=type;return true}
    const f=B.frappe;if(!f||f.cote!==cote||f.type===type||f.esq)return false;f.type=type;if(B.poing)B.poing.type=type;const reste=Math.max(.09,f.vol-f.t),al=arene&&arene.allure?arene.allure(cote,type,f.vif??1):null;
    f.vol=f.t+reste;reculer(al);if(arene)arene.frapper(cote,type,reste,f.plein,{...(al||{})});return true;
  };
  // Un bouton, une touche ou un doigt. Avec un rythme choisi, un coup attend la fin du précédent : l'appui trop tôt est gardé, le dernier gagne.
  const libre=cote=>!B.frappe&&!(B.suite&&B.dernier&&B.depuis<(B.dernier.cote===cote?B.suite.meme:B.suite.autre));
  const coup=(cote,type,large=1)=>{
    if(B.sol){arcade.effort(1.3);return false}const r=rythme();B.file=null;
    if(!r||!r.elan&&!r.images)return partir(cote,type,4.5,.13,true,{vif:1,avance:null,large,bouton:true});
    if(!recoit())return false;if(!libre(cote)){B.file={cote,type,large,t:B.t};return false}
    return partir(cote,type,4.5,.13,true,{vif:1,avance:null,large,rythme:r});
  };
  const servir=()=>{const f=B.file;if(B.t-f.t>LIEN.file)B.file=null;else if(libre(f.cote))coup(f.cote,f.type,f.large)};
  // ---------- dessin par-dessus la scène ----------
  const boite=(x,y,w,h,r)=>{c.beginPath();c.roundRect(x,y,w,h,r)},rond=(x,y,r,f)=>{c.fillStyle=f;c.beginPath();c.arc(x,y,r,0,7);c.fill()};
  const etoile=(x,y,r,f,n=10)=>{c.fillStyle=f;c.beginPath();for(let i=0;i<n*2;i++){const a=i*Math.PI/n,q=i%2?r*.5:r;c.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q)}c.closePath();c.fill()};
  // Ce qui défend : flèches (pencher la tête, se baisser) ou poings baissés devant le ventre
  const fleche=(x,y,a,z)=>{c.save();c.translate(x,y);c.rotate(a);c.beginPath();c.moveTo(z,0);c.lineTo(0,-z*.8);c.lineTo(0,-z*.32);c.lineTo(-z*.8,-z*.32);c.lineTo(-z*.8,z*.32);c.lineTo(0,z*.32);c.lineTo(0,z*.8);c.closePath();c.fill();c.restore()};
  const aide=(x,y,r,type,cote)=>{
    rond(x,y,r*1.12,'#fff');rond(x,y,r,'#2E7DE6');c.fillStyle='#fff';
    if(type==='direct-tete'){fleche(x-r*.42,y,Math.PI,r*.42);fleche(x+r*.42,y,0,r*.42)}
    else if(type==='crochet-tete')fleche(x,y+r*.05,Math.PI/2,r*.68);
    else if(type==='crochet-corps'){
      // un bouclier dont la moitié à protéger est pleine
      const s=cote<0?1:-1;c.beginPath();c.moveTo(x,y+r*.66);c.quadraticCurveTo(x+s*r*.62,y+r*.3,x+s*r*.55,y-r*.45);c.lineTo(x,y-r*.62);c.closePath();c.fill();c.strokeStyle='#fff';c.lineWidth=r*.09;c.beginPath();c.moveTo(x,y+r*.66);c.quadraticCurveTo(x-s*r*.62,y+r*.3,x-s*r*.55,y-r*.45);c.lineTo(x,y-r*.62);c.stroke();
    }else{c.beginPath();c.moveTo(x,y+r*.66);c.quadraticCurveTo(x-r*.62,y+r*.3,x-r*.55,y-r*.45);c.lineTo(x,y-r*.62);c.lineTo(x+r*.55,y-r*.45);c.quadraticCurveTo(x+r*.62,y+r*.3,x,y+r*.66);c.fill()}
  };
  // À la manette : les boutons à presser, dessinés comme sur la manette. l : liste de [nom, couleur]
  const touches=(l,x,y,z)=>{
    if(!l)return;c.font=`800 ${z*.8}px 'Barlow Condensed',sans-serif`;c.textAlign='center';c.textBaseline='middle';const w=l.map(([n])=>n.length>1?z*1.5:z),e=z*.42;let X=x-(w.reduce((a,b)=>a+b,0)+e*(l.length-1))/2;
    l.forEach(([n,f],i)=>{c.fillStyle='#fff';boite(X-z*.08,y-z*.58,w[i]+z*.16,z*1.16,z*.58);c.fill();c.fillStyle=f||ENCRE;boite(X,y-z*.5,w[i],z,z*.5);c.fill();c.fillStyle='#fff';c.fillText(n,X+w[i]/2,y+z*.04);X+=w[i]+e;if(i<l.length-1){c.lineWidth=z*.16;c.strokeStyle=ENCRE;c.strokeText('+',X-e/2,y);c.fillText('+',X-e/2,y)}});
  };
  // Au doigt, on touche ce cercle quand son anneau est rouge. Une attaque très rapide laisse quand même le temps de réagir.
  let cercle=null;const enRouge=a=>a.t/(a.prep+VOL)>.7||doigt()&&a.prep+VOL-a.t<.38;
  // Rend null à côté du cercle ; {} trop tôt ou déjà fait ; sinon le geste que le cercle demande, pour cette attaque.
  const toucher=(x,y)=>{
    const k=cercle,a=B.attaque;if(!k||k.a!==a||!a||a.fait||Math.hypot(x-k.x,y-k.y)>Math.max(k.r*2.4,60))return null;if(a.pris||!enRouge(a))return{};
    a.pris=true;const r={attaque:a,reste:a.prep+VOL-a.t};
    if(a.type==='direct-corps')return{...r,garde:'corps'};if(a.type==='crochet-corps')return{...r,garde:a.cote<0?'corpsD':'corpsG'};
    return{...r,quoi:a.type==='crochet-tete'?'bas':x<k.x?'gauche':'droite'};
  };
  // oeil : place un point 3D à l'écran ; ou un type de coup, pour montrer l'ouverture
  const dessin=(affichage=true,oeil=null)=>{
    const[W,H]=taille(),cx=W/2,haut=H>W,K=haut?Math.min(H*.62,W*1.25):H;// K : l'unité des tailles ; en portrait, elle suit la largeur
    cercle=null;c.clearRect(0,0,W,H);if(B.arcade)arcade.fond(W,H,K,oeil);
    for(const e of B.effets){const p=e.p&&oeil&&oeil.point(e.p,W,H);if(!p)continue;const k=e.t/.35;c.globalAlpha=1-k*k;etoile(p.x,p.y,K*(.04+.08*k)*e.k,e.coul);etoile(p.x,p.y,K*(.02+.045*k)*e.k,'#fff');c.globalAlpha=1}
    if(B.mal>0){const g=c.createRadialGradient(cx,H/2,H*.3,cx,H/2,Math.hypot(W,H)*.55);g.addColorStop(0,'rgba(220,30,45,0)');g.addColorStop(1,`rgba(220,30,45,${.75*Math.min(1,B.mal/.3)})`);c.fillStyle=g;c.fillRect(0,0,W,H)}
    const las=B.repos>0||B.koJ>0?0:fatigue();if(las>.05){const p=.75+.25*Math.sin(B.t*(5+3*las)),g=c.createRadialGradient(cx,H/2,H*(.5-.32*las),cx,H/2,Math.hypot(W,H)*(.56-.1*las));g.addColorStop(0,'rgba(6,10,30,0)');g.addColorStop(1,`rgba(4,7,24,${.96*Math.pow(las,.8)*p})`);c.fillStyle=g;c.fillRect(0,0,W,H)}
    if(B.koJ>0){c.fillStyle=`rgba(8,10,22,${Math.min(.72,(2.8-B.koJ)*.4)})`;c.fillRect(0,0,W,H)}
    c.lineJoin='round';c.textAlign='center';c.textBaseline='middle';
    for(const n of B.nombres){const p=n.p&&oeil&&oeil.point(n.p,W,H);if(!p)continue;const z=K*.05*n.k*(1+.35*Math.exp(-n.t*14)),y=p.y-H*(.05+.11*n.t);c.globalAlpha=Math.min(1,(.9-n.t)*3);c.font=`800 ${z}px 'Barlow Condensed',sans-serif`;c.lineWidth=z*.2;c.strokeStyle=ENCRE;c.strokeText(n.txt,p.x,y);c.fillStyle=n.coul;c.fillText(n.txt,p.x,y);c.globalAlpha=1}
    if(!affichage||B.ecole)return;
    // l'ouverture : un rond de la couleur du coup, à l'endroit découvert
    const o=B.fini||B.ouverture;if(o&&B.ko<=0&&oeil){const p=oeil.zone(o.type,W,H);if(p){p.x+=o.cote*K*.2;const r=K*(B.fini?.08:.058),reste=1-o.t/o.dur,puls=1+.08*Math.sin(B.t*14);rond(p.x,p.y,r*1.16*puls,'#fff');symbole(c,p.x,p.y,r*puls,o.type,o.cote<0?'G':'D');c.strokeStyle='#fff';c.lineWidth=K*.012;c.beginPath();c.arc(p.x,p.y,r*1.5,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.max(0,reste));c.stroke();touches(bouton(o.type,o.cote),p.x,p.y+r*1.5+K*.045,K*.055)}}
    // l'attaque arrive : en bleu, ce qu'il faut faire ; le cercle se referme jusqu'à l'impact
    const a=B.attaque;if(a&&!a.fait&&B.koJ<=0&&oeil){const p=oeil.zone('direct-tete',W,H);if(p){const au=doigt(),r=K*(au?.072:.05),u=Math.min(1,a.t/(a.prep+VOL)),rouge=enRouge(a),y=Math.max(r*2.6+(haut?H*.15:H*.1),p.y-K*.03);p.x=haut?Math.max(r*2.3,Math.min(W-r*2.3,p.x-a.cote*K*.3)):p.x-a.cote*H*.3;aide(p.x,y,r,a.type,a.cote);if(a.type.endsWith('corps'))touches(bouton('garde'),p.x,y+r*1.75,K*.04);cercle={x:p.x,y,r,a};c.strokeStyle=a.pris?'#7BE05A':rouge?'#FF6B6B':'#fff';c.lineWidth=K*(au?.014:.009);c.beginPath();c.arc(p.x,y,r*(2.1-1.0*u),0,7);c.stroke()}}
    const titre=B.arcade?`${B.style.nom} · ${B.niveau}/${ADVERSAIRES.length}`:`Round ${B.round}/${ROUNDS}`;
    // énergie de l'adversaire : la partie claire montre ce qu'il vient de perdre
    const s=Math.max(18,Math.min(W,H)*.045),lw=haut?W*.9:Math.min(W*.44,H*.8),ly=haut?H*.062:H*.05,lh=haut?H*.022:H*.032,x0=cx-lw/2;c.fillStyle='rgba(20,26,46,.85)';boite(x0-4,ly-4,lw+8,lh+8,lh);c.fill();
    const barre=(v,f)=>{if(v<=.004)return;c.save();boite(x0,ly,lw,lh,lh/2);c.clip();c.fillStyle=f;c.fillRect(x0,ly,lw*v,lh);c.restore()};barre(B.pvMin/B.pvMax,'#fff');barre(B.pv/B.pvMax,B.pv/B.pvMax>.5?'#7BC950':B.pv/B.pvMax>.22?'#F6A03C':'#EE4266');
    if(haut){
      // portrait : le nom, le round et le temps sur une ligne au-dessus de la barre
      const q=Math.ceil(B.temps),z=s*1.5,y=ly-z*.72;c.font=`800 ${z}px 'Barlow Condensed',sans-serif`;c.fillStyle='#fff';c.textAlign='left';c.fillText('Lui',x0,y);c.textAlign='right';c.fillText(`${Math.floor(q/60)}:${String(q%60).padStart(2,'0')}`,x0+lw,y);c.textAlign='center';c.font=`700 ${z*.72}px 'Barlow Condensed',sans-serif`;c.fillStyle='rgba(255,255,255,.85)';c.fillText(titre,cx,y);if(B.serie>1&&!B.arcade){c.textAlign='right';c.font=`800 ${z}px 'Barlow Condensed',sans-serif`;c.fillStyle=JAUNE;c.fillText(`×${B.serie}`,x0+lw,ly+lh+z*.8)}
    }else{
    c.font=`800 ${s}px 'Barlow Condensed',sans-serif`;c.fillStyle='#fff';{const q=Math.ceil(B.temps);c.textAlign='left';c.fillText(`${Math.floor(q/60)}:${String(q%60).padStart(2,'0')}`,x0+lw+s*.7,ly+lh*.6);c.font=`700 ${s*.72}px 'Barlow Condensed',sans-serif`;c.fillStyle='rgba(255,255,255,.8)';c.fillText(titre,x0+lw+s*.7,ly+lh*.6+s*1.05);c.font=`800 ${s}px 'Barlow Condensed',sans-serif`;c.fillStyle='#fff'}
    c.textAlign='right';c.fillText('Lui',x0-s*.7,ly+lh*.6);c.textAlign='left';if(B.serie>1&&!B.arcade){c.fillStyle=JAUNE;c.fillText(`×${B.serie}`,x0+lw+s*2.9,ly+lh*.6)}
    }
    // le joueur : son énergie, et en bleu son souffle
    {const w=haut?W*.9:Math.min(W*.4,H*.72),x=cx-w/2,h=haut?H*.021:H*.026,y=H-h*(haut?3.4:2.9),trait=(yy,hh,v,v2,f)=>{c.fillStyle='rgba(20,26,46,.85)';boite(x-3,yy-3,w+6,hh+6,hh);c.fill();const b=(q,g)=>{if(q<=.004)return;c.save();boite(x,yy,w,hh,hh/2);c.clip();c.fillStyle=g;c.fillRect(x,yy,w*q,hh);c.restore()};b(v2,'#fff');b(v,f)},v=B.pvJ/B.pvJMax,q=B.souffle/SOUFFLE;
      trait(y,h,v,B.pvJMin/B.pvJMax,v>.5?'#7BC950':v>.25?'#F6A03C':'#EE4266');trait(y+h*1.5,h*.72,q,q,q<.25?(Math.sin(B.t*14)>0?'#fff':'#FF7A5C'):q<.45?'#F6C24B':'#4FB3FF');c.fillStyle='#fff';if(haut){c.textAlign='left';c.font=`800 ${s*1.4}px 'Barlow Condensed',sans-serif`;c.fillText('Toi',x,y-s)}else{c.textAlign='right';c.font=`800 ${s*.8}px 'Barlow Condensed',sans-serif`;c.fillText('Toi',x-s*.5,y+h*.55)}if(B.arcade&&!B.repos)arcade.dessus(W,H,K,haut,oeil,{x,y,w,h,s})}
    c.textAlign='center';
    // une phrase longue se coupe toute seule en lignes
    const lignes=(t,z,max)=>{c.font=`800 ${z}px 'Barlow Condensed',sans-serif`;const L=[];let l='';for(const m of t.split(' ')){const e=l?l+' '+m:m;if(c.measureText(e).width>max&&l){L.push(l);l=m}else l=e}L.push(l);return L};
    if(B.presente>0&&B.style&&!B.repos){const a=Math.min(1,B.presente*2,(3.4-B.presente)*4),z=K*(haut?.075:.052);c.globalAlpha=a;const L=lignes(B.style.phrase,z*.62,W*(haut?.8:.6)),h=z*1.5+L.length*z*.85+z*.6,y=H*.2;c.fillStyle='rgba(16,21,42,.82)';boite(cx-W*(haut?.46:.33),y,W*(haut?.92:.66),h,z*.5);c.fill();c.fillStyle=B.style.couleur;c.fillRect(cx-W*(haut?.46:.33)+z*.5,y+h-6,W*(haut?.92:.66)-z,4);c.fillStyle='#fff';c.font=`800 ${z}px 'Barlow Condensed',sans-serif`;c.fillText(B.style.nom,cx,y+z*.95);c.fillStyle='#C9D3E4';L.forEach((l,i)=>{c.font=`700 ${z*.62}px 'Barlow Condensed',sans-serif`;c.fillText(l,cx,y+z*1.95+i*z*.85)});c.globalAlpha=1}
    if(B.repos>0&&B.arcade){arcade.entracte(W,H,K,haut,lignes);return}
    if(B.repos>0){
      const z=K*(haut?.075:.058),e=Math.min(1,(PAUSE-B.repos)*2.5);c.globalAlpha=e;c.fillStyle='rgba(10,14,32,.72)';c.fillRect(0,0,W,H);c.fillStyle='#C9D3E4';c.font=`700 ${z*.62}px 'Barlow Condensed',sans-serif`;c.fillText(`Fin du round ${B.round} · ${B.rd.touches} coup${B.rd.touches>1?'s':''} placé${B.rd.touches>1?'s':''}, ${B.rd.pris} pris`,cx,H*.24);
      c.fillStyle='#fff';lignes('« '+B.conseil+' »',z,W*(haut?.88:.72)).forEach((l,i)=>{c.font=`800 ${z}px 'Barlow Condensed',sans-serif`;c.fillText(l,cx,H*.38+i*z*1.15)});
      c.fillStyle=JAUNE;c.font=`800 ${z*1.9}px 'Barlow Condensed',sans-serif`;c.fillText(String(Math.ceil(B.repos)),cx,H*.68);c.fillStyle='#C9D3E4';c.font=`700 ${z*.5}px 'Barlow Condensed',sans-serif`;c.fillText(haut?'Souffle… touche l’écran pour reprendre':'Souffle… A ou Entrée pour reprendre tout de suite',cx,H*.78);c.globalAlpha=1;c.textAlign='left';c.textBaseline='top';return;
    }
    if(B.texte){const z=Math.min(K*(B.ko>0||B.koJ>0?.13:.07)*(haut?1.35:1),W*.9/Math.max(6,B.texte.t.length)*2.1);c.font=`800 ${z}px 'Barlow Condensed',sans-serif`;c.lineWidth=z*.18;c.strokeStyle=ENCRE;const y=H*(B.fini?.62:B.ko>0||B.koJ>0?.42:B.attaque?.165:.24);c.globalAlpha=Math.min(1,B.texte.r*4);c.strokeText(B.texte.t,cx,y);c.fillStyle=B.texte.coul;c.fillText(B.texte.t,cx,y);c.globalAlpha=1}
    c.textAlign='left';c.textBaseline='top';
  };
  return{B,reset,toucher,pret,recoit,renommer,effort:d=>arcade.effort(d),rage:()=>arcade.lancer(),ragePrete:()=>arcade.possible(),tempo:()=>B.arcade?arcade.tempo():1,
    // l'adversaire vole au ralenti sur le coup final ; hauteur au-dessus du sol
    saut:()=>{const u=(2.6-B.ko)/VOL_KO;return B.arcade&&B.ko>0&&u<1?4*u*(1-u)*1.15*(B.ampleur||1):0},fatigue,coup,geste,impact,qualifier,maj,dessin,couleurAdversaire:()=>B.style?B.style.couleur:TENUES[0],passer(){if(B.repos>1.2)B.repos=1.2},brancher(a,r){arene=a;ressentir=r||ressentir},
    // la garde affichée : bras tombés quand il est sonné ou découvert
    get posture(){return B.sol?'haute':B.ecole?'ouverte':B.repos>0||B.ko>0||B.sonne>0||B.fini?'ouverte':B.ouverture?'ouverte':B.attaque?B.attaque.type.endsWith('corps')?'haute':'cotes':B.garde}};
}
