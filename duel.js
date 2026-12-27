// Le combat en temps réel. Personne ne demande de coup : on frappe quand on veut, où l'on veut. Les zones de contact (zones.js)
// disent ce qui est touché. L'adversaire change de garde et s'adapte ; par moments il se découvre, et le bon coup fait très mal.
import {TYPES,NOMS,famille} from './coups.js?v=73';
import {couverture} from './defense.js?v=73';
import {place} from './zones.js?v=73';
const ENCRE='#1B2A41',JAUNE='#FFD23F',BLEU='#8FD3FF',DUREE=120,PV=240,PVJ=100;
const TENUES=['#2EC4B6','#F6A03C','#8E5CE6','#7BC950','#E86FA8'];
// Force habituelle de chaque coup, en g, mesurée sur des séances réelles ; elle s'ajuste ensuite au joueur. En dessous de la part
// FAIBLE de cette force, le coup reste à mi-chemin : c'est une feinte.
const habitudes=[],vites={};
const HABITUDE={'direct-tete':4.2,'direct-corps':2.5,'crochet-tete':4.1,'crochet-corps':5.4,uppercut:5.4},FAIBLE=.47;
// Vitesse du poing à l'image habituelle, en largeurs d'épaules par seconde ; elle s'ajuste au joueur, vite vers le haut, lentement vers le bas.
const ALLURE={'direct-tete':9,'direct-corps':9,'crochet-tete':22,'crochet-corps':19,uppercut:11};
// Dégâts : la vitesse et l'amplitude multiplient la puissance du coup. Dès 90 % d'amplitude, c'est le maximum.
export const parVitesse=v=>Math.max(.5,Math.min(1.5,.4+.6*v)),parAmplitude=a=>Math.max(.3,Math.min(1,Math.pow(a/.9,1.5)));
const PUISSANCE={'direct-tete':3.6,'direct-corps':3.4,'crochet-tete':5.2,'crochet-corps':5,uppercut:6.4};
// Le meilleur coup contre chaque ouverture, et la garde que prend alors l'adversaire
export const DUREE_COMBAT=120;
// Ce que coûte chaque coup en souffle. À mi-chemin, il coûte moins. Sans souffle, on frappe faible.
const COUT={direct:9,crochet:13,uppercut:16},SOUFFLE=100,REPRISE=15;
// Les attaques de l'adversaire. prep : le temps pendant lequel on la voit venir ; portee : au-delà, elle tombe dans le vide ;
// evite : les esquives qui marchent ; contre : le coup à placer juste après.
export const ATTAQUES={
  'direct-tete':{prep:.82,portee:3.05,degats:9,souffle:4,evite:['gauche','droite','bas','recul'],contre:'crochet-tete'},
  'crochet-tete':{prep:.95,portee:2.85,degats:13,souffle:6,evite:['bas','recul'],contre:'uppercut'},
  'direct-corps':{prep:.9,portee:2.95,degats:7,souffle:18,evite:['recul'],contre:'direct-tete'},
  'crochet-corps':{prep:.98,portee:2.85,degats:10,souffle:22,evite:['recul'],contre:'crochet-tete'}
};
export const VOL=.17,RETOUR=.5;
export function creerDuel({c,couleurs,symbole,taille,beep,fin,hasard=Math.random}){
  const B={},borne=(v,a,b)=>Math.max(a,Math.min(b,v));let cote_=null;
  const nouveau=()=>{B.attaque=null;B.prochaineAtt=3.2;B.pvMax=PV+(B.niveau-1)*25;B.pv=B.pvMin=B.pvMax;B.ko=0;B.garde='haute';B.gardeR=1.6;B.sonne=0;B.fatigue=0;B.ouverture=null;B.recus={haute:0,cotes:0,basse:0}};
  const reset=()=>{habitudes.length=0;Object.assign(B,{duel:true,t:0,temps:DUREE,score:0,serie:0,meilleure:0,reussis:0,rates:0,feintes:0,bloques:0,critiques:0,kos:0,notes:{parfait:0,bien:0,presque:0,touche:0},niveau:1,forceMax:0,cible:null,histoire:[],elan:{},frappe:null,poing:null,touche:0,toucheCote:0,toucheHaut:true,texte:null,effets:[],nombres:[],loin:false,pvJ:PVJ,pvJMax:PVJ,pvJMin:PVJ,souffle:SOUFFLE,koJ:0,issue:null,esquives:0,parades:0,pris:0,contres:0,derAtt:null,mal:0,posture:null,der:{'-1':-9,'1':-9}});nouveau()};
  reset();
  const dire=(t,coul,r=.8)=>{B.texte={t,coul,r}};
  // ---------- l'adversaire se protège ----------
  const changerGarde=()=>{
    const l=['haute','cotes','basse'].filter(g=>g!==B.garde),peur=g=>.6+B.recus[g]*(.35+B.niveau*.12);let s=l.reduce((a,g)=>a+peur(g),0)*hasard(),g=l[0];for(const x of l){s-=peur(x);if(s<=0){g=x;break}}
    B.garde=g;for(const k in B.recus)B.recus[k]*=.6;B.gardeR=Math.max(.8,2.7-B.niveau*.22)*(.7+hasard()*.7);
  };
  // ---------- l'adversaire attaque ----------
  // Il arme son coup (on le voit venir), puis frappe là où était la tête du joueur : à toi de ne plus y être, ou de te couvrir.
  const attaquer=()=>{
    const l=Object.keys(ATTAQUES),n=l.filter(t=>!B.derAtt||t!==B.derAtt.type||hasard()<.35),type=n[hasard()*n.length|0]||l[0],A=ATTAQUES[type];
    B.attaque={type,cote:hasard()<(type==='direct-tete'?.6:.5)?-1:1,t:0,prep:A.prep*Math.max(.62,1-(B.niveau-1)*.08),fait:false,quoi:null};beep(320,.07,'triangle',.035);
  };
  // essoufflé, le joueur est une proie : il en profite
  const delai=()=>(Math.max(.7,1.9-B.niveau*.15)+hasard()*1.6)*(B.souffle<25?.45:1);
  const lire=()=>arene&&arene.defense?arene.defense():{garde:'garde',quoi:null,dist:2.4};
  const conclure=()=>{
    const a=B.attaque,A=ATTAQUES[a.type],d=lire(),corps=a.type.endsWith('corps'),part=couverture(d.garde,corps,a.type.startsWith('crochet')?(a.cote<0?'D':'G'):null),pare=part<=.5,frappait=B.t-Math.max(B.der[-1],B.der[1])<.24;a.fait=true;
    const quoi=d.dist>A.portee||d.quoi==='recul'?'recul':d.quoi&&A.evite.includes(d.quoi)?d.quoi:pare?'bloque':'touche';a.quoi=quoi==='bloque'||quoi==='touche'?quoi:'esquive';a.comment=quoi;B.derAtt={type:a.type,cote:a.cote,quoi:a.quoi,comment:quoi};
    if(a.quoi==='esquive'){
      // il frappe dans le vide et se découvre : c'est le moment de contrer
      B.esquives++;B.souffle=Math.min(SOUFFLE,B.souffle+8);dire('Contre !',JAUNE,1);beep(660,.09,'triangle',.06);setTimeout(()=>beep(990,.12,'triangle',.06),80);
      B.ouverture={type:A.contre,cote:a.cote,t:0,dur:quoi==='recul'?1.5:1.7};return;
    }
    const vide=B.souffle<25,parfait=part<.15&&!frappait&&!vide,f=a.quoi==='bloque'?(frappait||vide?Math.max(.55,part):part):(frappait||vide?1.4:1)*Math.max(part,.6),deg=A.degats*f*(1+(B.niveau-1)*.1);
    B.pvJ-=deg;B.souffle=Math.max(0,B.souffle-A.souffle*(a.quoi==='bloque'?.5:1));
    if(a.quoi==='bloque'){B.parades++;if(parfait){B.souffle=Math.min(SOUFFLE,B.souffle+14);B.ouverture={type:A.contre,cote:a.cote,t:0,dur:1.05}}dire(parfait?'Parade parfaite !':f<.3?'Bloqué':f<.45?'Bloqué en partie':'Mal bloqué',parfait?JAUNE:BLEU,parfait?.8:.5);beep(150,.08,'square',.05);ressentir(0,70,.4)}
    else{B.pris++;B.serie=0;B.mal=.45;dire(a.type.endsWith('corps')?'Au corps !':'Touché !','#FF8A80',.6);beep(95,.16,'square',.09);ressentir(0,200,.9)}
    if(arene&&arene.recevoir)arene.recevoir(a.type,a.cote,a.quoi);
    if(B.pvJ<=0){B.pvJ=0;B.koJ=2.8;B.frappe=null;dire('K.-O.','#FF8A80',2.2);[330,262,196].forEach((q,i)=>setTimeout(()=>beep(q,.2,'triangle',.08),i*160))}
  };
  const maj=dt=>{
    B.t+=dt;B.touche=Math.max(0,B.touche-dt);if(B.poing&&(B.poing.t+=dt)>.3)B.poing=null;if(B.texte&&(B.texte.r-=dt)<=0)B.texte=null;
    for(const e of B.effets)e.t+=dt;B.effets=B.effets.filter(e=>e.t<.35);for(const n of B.nombres)n.t+=dt;B.nombres=B.nombres.filter(n=>n.t<.9);
    for(const k in B.elan)if((B.elan[k].t+=dt)>.55)delete B.elan[k];
    B.pvMin+=(B.pv-B.pvMin)*Math.min(1,dt*2.4);
    B.pvJMin+=(B.pvJ-B.pvJMin)*Math.min(1,dt*2.4);B.mal=Math.max(0,B.mal-dt);
    const finir=i=>{B.issue=i;fin()};
    if(B.ko>0){B.ko-=dt;B.frappe=null;B.attaque=null;if(B.ko<=0){B.ko=.001;finir('gagne')}return}
    if(B.koJ>0){B.koJ-=dt;if(B.attaque&&(B.attaque.t+=dt)>B.attaque.prep+VOL+RETOUR)B.attaque=null;if(B.koJ<=0){B.koJ=.001;finir('perdu')}return}
    if(B.t-Math.max(B.der[-1],B.der[1])>.45)B.souffle=Math.min(SOUFFLE,B.souffle+dt*REPRISE*(lire().garde==='relache'?1.7:1));
    if(B.frappe&&(B.frappe.t+=dt)>=B.frappe.vol)resoudre();
    B.temps-=dt;if(B.temps<=0){B.temps=0;const m=B.pvJ/B.pvJMax,l=B.pv/B.pvMax;finir(Math.abs(m-l)<.03?'egalite':m>l?'points+':'points-');return}
    B.fatigue=Math.max(0,B.fatigue-dt*5);if(B.sonne>0){B.sonne-=dt;return}
    if(B.attaque){const a=B.attaque;a.t+=dt;if(!a.fait&&a.t>=a.prep+VOL)conclure();if(a.t>=a.prep+VOL+RETOUR){B.attaque=null;B.prochaineAtt=delai();if(!B.ouverture)changerGarde()}else if(!B.ouverture)return}
    if(B.ouverture){B.ouverture.t+=dt;if(B.ouverture.t>B.ouverture.dur){B.ouverture=null;B.rates++;B.prochaineAtt=.8+hasard();changerGarde()}return}
    if((B.prochaineAtt-=dt)<=0&&!B.loin&&!B.frappe){attaquer();return}
    if((B.gardeR-=dt)<=0)changerGarde();
  };
  // ---------- les coups du joueur ----------
  // arene : { frapper(cote,type,vol), contact(cote,type) } donnée par la scène 3D ; ressentir : vibration de la Joy-Con
  let arene=null,ressentir=()=>{},forces={...HABITUDE};try{const f=JSON.parse(localStorage.getItem('c3c-forces'));for(const t in forces)if(f&&f[t]>0)forces[t]=borne(f[t],HABITUDE[t]*.5,HABITUDE[t]*1.8)}catch(e){}
  // pic : la plus grande poussée sentie par la Joy-Con pendant ce coup, ou null sans Joy-Con. Vrai si le coup va jusqu'au bout.
  const entier=(type,pic)=>{if(pic==null)return true;const ok=pic>=forces[type]*FAIBLE;forces[type]=borne(forces[type]+(pic-forces[type])*(pic>forces[type]?.08:.04),HABITUDE[type]*.5,HABITUDE[type]*1.8);try{localStorage.setItem('c3c-forces',JSON.stringify(forces))}catch(e){}return ok};
  const partir=(cote,type,force,vol=.1,plein=true,geste_=null)=>{
    // une frappe vive arrive plus vite, une frappe retenue plus tard
    const al=arene&&arene.allure?arene.allure(cote,type,geste_?geste_.vif:force/forces[type],geste_&&geste_.avance):null;if(al)vol=borne(.1/al.vit,.07,.24);
    // deux fois le même coup de la même main en moins de 0,4 s : c'est le retour du bras, pas un nouveau coup
    if(B.ko>0||B.koJ>0||B.temps<=0||B.t-B.der[cote]<(B.dernier&&B.dernier.cote===cote&&B.dernier.type===type?.42:.27))return false;if(B.frappe)resoudre();
    const s0=B.souffle;B.souffle=Math.max(0,s0-COUT[famille(type)]*(plein?1:.4)*(geste_?borne(.55+.45*geste_.vif,.6,1.2):1));if(s0>=25&&B.souffle<25)dire('À bout de souffle',BLEU,.8);
    B.der[cote]=B.t;B.frappe={cote,type,force,vif:geste_?geste_.vif:null,reel:al?al.reel:1,t:0,vol,plein,elan:s0>=30?1:.2+.8*s0/30};B.poing={cote,type,t:0};B.forceMax=Math.max(B.forceMax,B.elan[cote]?force:0);delete B.elan[cote];if(arene)arene.frapper(cote,type,vol,plein,al||undefined);return true;
  };
  const resoudre=()=>{
    const f=B.frappe;B.frappe=null;if(!f)return;
    // à mi-chemin, le gant ne touche pas : l'adversaire, lui, peut s'y laisser prendre et protéger cet endroit
    if(!f.plein){B.dernier={...f,quoi:'feinte'};B.feintes++;dire('Feinte',BLEU,.5);beep(240,.04,'sine',.03);if(B.sonne<=0&&!B.ouverture&&hasard()<.6){B.garde=f.type.endsWith('corps')?'basse':f.type.startsWith('direct')?'haute':'cotes';B.gardeR=.9+hasard()*.5}return}
    const r=arene?arene.contact(f.cote,f.type):{quoi:f.type.endsWith('corps')?'corps':'tete',point:null},puis=f.vif==null?borne(.55+f.force*.115,.7,1.7):1.07*parVitesse(f.vif),ec=lire().ecart,pl=ec?place(f.type,ec):1,ampl=f.reel*pl,base=PUISSANCE[f.type]*puis*parAmplitude(ampl)*f.elan;f.ampl=ampl;
    B.dernier={...f,quoi:r.quoi};const encaisse=x=>arene&&arene.encaisser&&arene.encaisser(f.cote,f.type,x,r.quoi);
    if(r.quoi!=='tete'&&r.quoi!=='corps'){B.souffle=Math.max(0,B.souffle-4);if(!B.attaque)B.prochaineAtt=Math.min(B.prochaineAtt,.25+hasard()*.9)}
    if(r.quoi==='loin'){B.serie=0;dire('Trop loin',BLEU,.6);beep(170,.06,'sine',.04);return}
    const nombre=(t,coul,k)=>B.nombres.push({p:r.point,t:0,txt:t,coul,k}),effet=(coul,k)=>B.effets.push({p:r.point,t:0,coul,k});
    if(r.quoi==='garde'){
      B.bloques++;B.serie=0;const d=base*.12;B.pv=Math.max(1,B.pv-d);B.fatigue+=base*.35;effet('#C9D3E4',.6);nombre('Bloqué','#C9D3E4',.7);beep(140,.07,'square',.05);encaisse(f.force);B.touche=.09;B.toucheCote=f.cote;B.toucheHaut=!f.type.endsWith('corps');B.force=1.2;ressentir(f.cote,60,.35);
    }else{
      const o=B.ouverture,juste=o&&o.type===f.type&&o.cote===f.cote;let d=base*(juste?4:o?2.2:1)*(B.sonne>0?1.35:1);
      B.serie++;B.meilleure=Math.max(B.meilleure,B.serie);B.reussis++;d*=1+Math.min(.4,(B.serie-1)*.05);B.pv-=d;B.fatigue+=d;B.score+=Math.round(d*(juste?2:1));
      encaisse(juste?f.force+7:f.force);B.touche=.3;B.toucheCote=f.cote;B.toucheHaut=r.quoi==='tete';B.toucheType=f.type;B.force=juste?8:2+f.force*.7;
      // il apprend : la garde qui aurait arrêté ce coup devient plus probable
      B.recus[r.quoi==='corps'?'basse':f.type.startsWith('direct')?'haute':'cotes']++;
      effet(juste?JAUNE:'#fff',juste?1.7:.8+f.force*.07);nombre(String(Math.round(d)),juste?JAUNE:'#fff',juste?1.7:1);
      beep(r.quoi==='tete'?270:180,.09,'square',.06+Math.min(.08,f.force*.01));
      // un vrai coup placé pendant qu'il arme : son attaque est coupée
      const a=B.attaque;if(a&&!a.fait&&f.force>=3&&f.elan>=1&&a.t<a.prep*.85){B.attaque=null;B.prochaineAtt=delai();if(!juste)dire('Coupé !',JAUNE,.8)}
      if(juste){B.critiques++;B.contres++;B.ouverture=null;B.prochaineAtt=1.6+hasard();B.sonne=1.1;dire('Coup parfait !',JAUNE,1);[523,784].forEach((q,i)=>setTimeout(()=>beep(q,.12,'triangle',.07),i*70));ressentir(f.cote,170,.85)}
      else{ressentir(f.cote,90,.6);if(B.fatigue>44+B.niveau*4&&B.sonne<=0){B.fatigue=0;B.sonne=1.5;B.ouverture=null;B.attaque=null;dire('Il est sonné !','#9BE870',1)}else if(pl<.75)dire('Trop près',BLEU,.6);else if(o&&!juste&&o.t>.25)o.t+=.5}
      if(B.pv<=0){B.pv=0;B.ko=2.6;B.kos++;B.score+=100;B.ouverture=null;dire('K.-O. !',JAUNE,2);[523,659,784].forEach((q,i)=>setTimeout(()=>beep(q,.15,'triangle',.08),i*120))}
    }
  };
  // La Joy-Con sent la frappe avant que l'image ait reconnu le geste : on retient sa force, le contact suit.
  const impact=(cote,force,seuil=3.2)=>{if(B.ko>0||B.koJ>0||force<seuil*.8)return false;if(arene&&B.t-B.der[cote]>.5&&B.t-B.der[-cote]>.2)arene.partir(cote);const e=B.elan[cote];B.elan[cote]={force:Math.max(force,e?e.force:0),t:0};return'parti'};
  const qualifier=()=>null;
  // L'image a reconnu un geste. marge : ce qu'il faut de certitude ; moins si la Joy-Con a senti une vraie frappe.
  const geste=(cote,x,marge=-.2,m=1,pic=null)=>{
    const m_=m<1?.75:m>1?1.15:1;
    const e=B.elan[cote],type=x.type||x.proche;if(!type||x.net<marge-(e?.25:0)||x.pic<(e?3.8:4.6)*m)return null;
    // pendant qu'une main frappe, l'autre ne fait que suivre le corps : elle est ignorée un court instant, sauf si sa Joy-Con sent une vraie frappe (gauche-droite rapide)
    if(B.t-B.der[cote]<.27||(B.t-B.der[-cote]<.2&&!(pic!=null&&pic>=4)))return null;const f=Math.max(pic||0,e?e.force:0)||null;
    // Mesuré dans de vrais combats : lever les mains, les descendre au ventre ou se baisser donne moins de 2,75 g ; une frappe, plus.
    // Le seuil suit la force de chaque joueur. En dessous, c'est un coup lent si le bras s'allonge vraiment vers l'avant
    // pendant que l'autre main et le buste ne bougent pas. Un changement de garde bouge toujours les deux mains.
    if(pic!=null){
      if(x.net>.45&&f>1.2){habitudes.push(f);if(habitudes.length>14)habitudes.shift()}
      const h=[...habitudes].sort((a,b)=>a-b)[Math.floor(habitudes.length*.7)]||6.5,seuil=borne(h*.42,1.1,2.75)*m_;
      if(f<seuil&&!(x.avance>=.7&&x.gain>=.28&&x.autre<.6&&x.bouge<.16&&x.net>=.1&&(type.startsWith('direct')||x.avance>=.93)))return null;
    }
    // la Joy-Con n'a presque rien senti et le geste est incertain : ce sont les mains qui changent de garde, pas un coup
    if(pic!=null&&f<1.2&&x.net<.2)return null;
    // vivacité : la vitesse du poing à l'image et la force sentie, comparées à ce que ce joueur fait d'habitude pour ce coup
    const ref=vites[type]||ALLURE[type],rv=x.pic/ref;vites[type]=borne(ref+(x.pic-ref)*(x.pic>ref?.1:.03),ALLURE[type]*.5,ALLURE[type]*2);const force=f||borne(1.6+x.pic*.3,2,6),vif=pic!=null&&f?Math.sqrt(borne(f/forces[type],.1,2.5)*borne(rv,.3,2.2)):Math.pow(borne(rv,.3,2.2),1.4);
    return partir(cote,type,force,.1,entier(type,pic==null?null:f)||x.avance>=.86,{vif,avance:x.avance})?NOMS[type]:null;
  };
  const coup=(cote,type)=>partir(cote,type,4.5,.13);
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
  // oeil : place un point 3D à l'écran ; ou un type de coup, pour montrer l'ouverture
  const dessin=(affichage=true,oeil=null)=>{
    const[W,H]=taille(),cx=W/2;c.clearRect(0,0,W,H);
    for(const e of B.effets){const p=e.p&&oeil&&oeil.point(e.p,W,H);if(!p)continue;const k=e.t/.35;c.globalAlpha=1-k*k;etoile(p.x,p.y,H*(.04+.08*k)*e.k,e.coul);etoile(p.x,p.y,H*(.02+.045*k)*e.k,'#fff');c.globalAlpha=1}
    if(B.mal>0){const g=c.createRadialGradient(cx,H/2,H*.3,cx,H/2,Math.hypot(W,H)*.55);g.addColorStop(0,'rgba(220,30,45,0)');g.addColorStop(1,`rgba(220,30,45,${.75*Math.min(1,B.mal/.3)})`);c.fillStyle=g;c.fillRect(0,0,W,H)}
    if(B.koJ>0){c.fillStyle=`rgba(8,10,22,${Math.min(.72,(2.8-B.koJ)*.4)})`;c.fillRect(0,0,W,H)}
    c.lineJoin='round';c.textAlign='center';c.textBaseline='middle';
    for(const n of B.nombres){const p=n.p&&oeil&&oeil.point(n.p,W,H);if(!p)continue;const z=H*.05*n.k*(1+.35*Math.exp(-n.t*14)),y=p.y-H*(.05+.11*n.t);c.globalAlpha=Math.min(1,(.9-n.t)*3);c.font=`800 ${z}px 'Baloo 2',sans-serif`;c.lineWidth=z*.2;c.strokeStyle=ENCRE;c.strokeText(n.txt,p.x,y);c.fillStyle=n.coul;c.fillText(n.txt,p.x,y);c.globalAlpha=1}
    if(!affichage)return;
    // l'ouverture : un rond de la couleur du coup, à l'endroit découvert
    const o=B.ouverture;if(o&&B.ko<=0&&oeil){const p=oeil.zone(o.type,W,H);if(p){p.x+=o.cote*H*.2;const r=H*.058,reste=1-o.t/o.dur,puls=1+.08*Math.sin(B.t*14);rond(p.x,p.y,r*1.16*puls,'#fff');symbole(c,p.x,p.y,r*puls,o.type,o.cote<0?'G':'D');c.strokeStyle='#fff';c.lineWidth=H*.012;c.beginPath();c.arc(p.x,p.y,r*1.5,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.max(0,reste));c.stroke()}}
    // l'attaque arrive : en bleu, ce qu'il faut faire ; le cercle se referme jusqu'à l'impact
    const a=B.attaque;if(a&&!a.fait&&B.koJ<=0&&oeil){const p=oeil.zone('direct-tete',W,H);if(p){const r=H*.05,u=Math.min(1,a.t/(a.prep+VOL)),y=Math.max(r*2.6+H*.1,p.y-H*.03);p.x-=a.cote*H*.3;aide(p.x,y,r,a.type,a.cote);c.strokeStyle=u>.7?'#FF6B6B':'#fff';c.lineWidth=H*.009;c.beginPath();c.arc(p.x,y,r*(2.1-1.0*u),0,7);c.stroke()}}
    // énergie de l'adversaire : la partie claire montre ce qu'il vient de perdre
    const s=Math.max(18,Math.min(W,H)*.045),lw=Math.min(W*.44,H*.8),ly=H*.05,lh=H*.032,x0=cx-lw/2;c.fillStyle='rgba(20,26,46,.85)';boite(x0-4,ly-4,lw+8,lh+8,lh);c.fill();
    const barre=(v,f)=>{if(v<=.004)return;c.save();boite(x0,ly,lw,lh,lh/2);c.clip();c.fillStyle=f;c.fillRect(x0,ly,lw*v,lh);c.restore()};barre(B.pvMin/B.pvMax,'#fff');barre(B.pv/B.pvMax,B.pv/B.pvMax>.5?'#7BC950':B.pv/B.pvMax>.22?'#F6A03C':'#EE4266');
    c.font=`800 ${s}px 'Baloo 2',sans-serif`;c.fillStyle='#fff';{const q=Math.ceil(B.temps);c.textAlign='left';c.fillText(`${Math.floor(q/60)}:${String(q%60).padStart(2,'0')}`,x0+lw+s*.7,ly+lh*.6)}
    c.textAlign='right';c.fillText('Lui',x0-s*.7,ly+lh*.6);c.textAlign='left';if(B.serie>1){c.fillStyle=JAUNE;c.fillText(`×${B.serie}`,x0+lw+s*2.9,ly+lh*.6)}
    // le joueur : son énergie, et en bleu son souffle
    {const w=Math.min(W*.4,H*.72),x=cx-w/2,h=H*.026,y=H-h*2.9,trait=(yy,hh,v,v2,f)=>{c.fillStyle='rgba(20,26,46,.85)';boite(x-3,yy-3,w+6,hh+6,hh);c.fill();const b=(q,g)=>{if(q<=.004)return;c.save();boite(x,yy,w,hh,hh/2);c.clip();c.fillStyle=g;c.fillRect(x,yy,w*q,hh);c.restore()};b(v2,'#fff');b(v,f)},v=B.pvJ/B.pvJMax,q=B.souffle/SOUFFLE;
      trait(y,h,v,B.pvJMin/B.pvJMax,v>.5?'#7BC950':v>.25?'#F6A03C':'#EE4266');trait(y+h*1.5,h*.55,q,q,q<.25&&Math.sin(B.t*18)>0?'#fff':'#4FB3FF');c.textAlign='right';c.fillStyle='#fff';c.font=`800 ${s*.8}px 'Baloo 2',sans-serif`;c.fillText('Toi',x-s*.5,y+h*.55)}
    c.textAlign='center';
    if(B.texte){const z=H*(B.ko>0||B.koJ>0?.13:.07);c.font=`800 ${z}px 'Baloo 2',sans-serif`;c.lineWidth=z*.18;c.strokeStyle=ENCRE;const y=H*(B.ko>0||B.koJ>0?.42:B.attaque?.36:.24);c.globalAlpha=Math.min(1,B.texte.r*4);c.strokeText(B.texte.t,cx,y);c.fillStyle=B.texte.coul;c.fillText(B.texte.t,cx,y);c.globalAlpha=1}
    c.textAlign='left';c.textBaseline='top';
  };
  return{B,reset,coup,geste,impact,qualifier,maj,dessin,couleurAdversaire:()=>TENUES[(B.niveau-1)%TENUES.length],brancher(a,r){arene=a;ressentir=r||ressentir},
    // la garde affichée : bras tombés quand il est sonné ou découvert
    get posture(){return B.ko>0||B.sonne>0?'ouverte':B.ouverture?'ouverte':B.attaque?B.attaque.type.endsWith('corps')?'haute':'cotes':B.garde}};
}
