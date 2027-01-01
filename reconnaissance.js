// LE moteur de reconnaissance, un seul pour tout : combat, entraînement, échauffement, analyse de vidéo et mesures du dépôt privé.
// Il reçoit les images (les points du corps), garde les gestes douteux un instant, écoute les Joy-Con s'il y en a, et propose des coups aux
// règles du combat (duel.js). Toute correction de la reconnaissance se fait ici ou dans coups.js, reseau.js, arbitre.js : jamais dans jeu.js,
// analyse.js ou un outil, sinon ils ne verraient plus les mêmes coups.
import {creerCoups,creerRetour,creerAttente,TRI,AVANT,LEVE} from './coups.js?v=106.6';
import {creerArbitre} from './arbitre.js?v=106.6';
import {creerDuel} from './duel.js?v=106.6';
import {creerDefense} from './defense.js?v=106.6';
import {creerMocap,creerStable} from './bras.js?v=106.6';
// La sensibilité choisie : la note à partir de laquelle un geste est un coup, et la vitesse demandée
export const SENSIBILITE={faible:{coups:1.3,marge:-.4,k:1.25},normale:{coups:1,marge:-.7,k:1},forte:{coups:.75,marge:-.9,k:.8}},RAPIDE={marge:-.4,k:1};
// Les réglages, lus au même endroit par le jeu et par l'analyse de vidéo. REGLES : ceux retenus pour le jeu (★ dans l'atelier) ; le joueur peut en
// essayer d'autres, gardés dans son navigateur. CHOIX : à changer quand les choix du jeu changent, tout le monde repart alors des nouveaux.
// suite : 'vite', 'avant' (rattrape les coups discrets, AVANT) ou 'rythme' (les rattrape, et duel.js garde un retard régulier, SUITE).
export const REGLES={tri:true,suite:'rythme',autre:false,sensibilite:'normale'},SUITES=[['vite','Au plus vite'],['avant','Rattrape les coups discrets'],['rythme','Fidèle à ton rythme']],CHOIX='106.5';
export const lireReglages=()=>{const o={...REGLES};try{
  const L=localStorage,l=k=>L.getItem('c3c-'+k);if(l('choix')!==CHOIX){for(const k of['tri','suite','autre','retour','combos'])L.removeItem('c3c-'+k);L.setItem('c3c-choix',CHOIX)}
  const q=l('suite'),s=l('sensi');if(l('tri'))o.tri=l('tri')!=='0';o.autre=l('autre')==='1';if(SUITES.some(x=>x[0]===q))o.suite=q;if(SENSIBILITE[s])o.sensibilite=s}catch(e){}return o};
// BAISSE : au-delà, un coup au corps est évident, il part sans attendre
const BAISSE=.42,cote=c=>c==='G'?-1:1,sansImage={pic:7,net:0,etendue:1,ampleur:0,avance:1,gain:0,autre:0,bouge:0};
// sent(c) : cette main tient une Joy-Con fiable ; poussee(c,t) : sa plus forte poussée depuis t, ou null.
// reglages() : {tri, suite, autre, sensibilite}. traits(x) : ajoute les mesures du bras. ouverture(x) : le coup attendu, s'il y en a un.
// posture() : où est son corps à cette image, {bas, cote, baisse} (defense.js). Baissé, il ne frappe qu'au corps ; penché, la tête reste possible.
// avancee(c) : de combien ce bras est tendu à cette image, 0 en garde, 1 au bout, ou null (bras.js).
// sur : ce que fait celui qui s'en sert quand un coup est joué, renommé, refusé…
export function creerReconnaissance({duel,sent=()=>false,poussee=()=>null,reglages,traits=x=>x,ouverture=()=>null,posture=()=>null,avancee=()=>null,heure=()=>performance.now(),profil=()=>null,meneur=()=>'G',lance=()=>false,sur={}}){
  const dire=(quoi,...a)=>sur[quoi]?.(...a),attente=creerAttente(),retour=creerRetour(),joues={G:-1e9,D:-1e9},vites=[],gestes=[];
  const arbitre=creerArbitre(undefined,x=>{if(reglages().tri){retour.dedans(x);retour.cible(x,etat())}});
  // où est son corps en ce moment : juste après un coup au corps, il se relève souvent pour frapper à la tête
  let place={bas:0,cote:0};const etat=()=>place;
  const avances={G:[],D:[]},avance=(c,de,a)=>{let m=null;for(const[t,v]of avances[c])if(t>=de&&t<=a&&(m==null||v>m))m=v;return m};
  const coupsVite=creerCoups({profil,meneur,vite:true,surCoup:()=>{},surGeste:x=>vites.push(x)});
  const coups=creerCoups({profil,meneur,sensibilite:()=>SENSIBILITE[reglages().sensibilite].coups,surGeste:x=>gestes.push(x),surCoup:x=>dire('coupHorsCombat',x),surRejet:x=>dire('rejet',x)});
  const noter=x=>{const n=heure();joues[x.bras]=n;retour.joue(x);attente.parti(x);arbitre.joue(x.bras,x.g[0].t);dire('joue',x)};
  // depuis combien de temps le joueur a fait ce geste (s) : duel.js s'en sert pour un retard toujours égal (SUITE)
  const dater=x=>{x.age=(heure()-(x.debut??x.g[0].t))/1000;return x};
  const figer=x=>{if(!x.garde){traits(x);x.garde=true}};
  // le coup d'avant : x est sûr, et l'autre main a lancé juste avant un direct discret, refusé seul. On le joue, et x attend son tour
  const repecher=(x,marge,k)=>{
    const r=reglages();if(r.suite==='vite'||!r.tri||x.apres||x.pic<4.6*k||x.net<marge)return false;const o=attente.faible(x,avance);if(!o||!duel.geste(cote(o.bras),{...dater(o),type:o.proche,avance:.9},-9,1,null,true))return false;
    const[a,b]=AVANT.ecart,now=heure();noter(o);dire('gardeJoue',o,null);figer(x);x.apres=true;attente.ranger(x,now,{marge,k,ouv:ouverture(x)},now+Math.min(b,Math.max(a,x.g[0].t-o.g[0].t)));return true};
  const autreBouge=x=>heure()-joues[x.bras==='G'?'D':'G']<TRI.autre&&x.net<TRI.sur;
  // Un geste devient un coup du combat. Avec une Joy-Con, c'est la force sentie qui écarte les doubles ; sans elle, le trajet de la main.
  const frapper=(x,marge,k)=>{
    const{tri,autre}=reglages();if(tri&&!sent(x.bras))retour.dedans(x);if(tri)retour.cible(x,etat());const pic=poussee(x.bras,x.g[0].t-450);if(tri&&autre&&pic==null&&autreBouge(x))return null;
    if((pic==null||tri&&retour.memePoussee(x.bras,t=>poussee(x.bras,t)||0))&&retour.suite(x,tri&&pic==null))return null;
    const m=marge-(x.reparti?TRI.second:0);if(pic==null&&repecher(x,m,k))return null;if(pic==null)dater(x);const n=duel.geste(cote(x.bras),x.garde?x:traits(x),m,k,pic);if(n)noter(x);return n};
  // Une attaque arrive à la tête : une main levée vite à la tempe est une garde, pas un coup. Le geste attend, et tombe si la main y reste.
  // Une main qui change de place (du bas à la garde, ou l'inverse) attend aussi, même sans attaque (LEVE).
  const menace=()=>{const a=duel.B.attaque;return!!a&&!a.fait&&!a.type.endsWith('corps')};
  // Le tri garde un instant un geste douteux, sans Joy-Con dans cette main ; les mesures du bras sont prises tout de suite.
  const patienter=(x,marge,k,ouv)=>{
    const{tri}=reglages();if(!tri||sent(x.bras))return false;attente.voir(x);retour.cible(x,etat());const second=!retour.suite(x,true)&&x.reparti;if(!second&&attente.accompagne(x))return true;
    const now=heure(),libre=attente.libreA(x),tempe=menace()&&retour.tempe(x),passe=tempe?null:retour.passage(x),dt=tempe||passe||attente.douteux(x,second)&&!(x.place.bas>BAISSE&&x.net>=TRI.net&&x.type!=='uppercut-corps'),apres=libre;
    if(!dt&&apres<=now||x.net<marge-.25-(second?TRI.second:0))return false;figer(x);attente.ranger(x,now,{marge,k,ouv,tempe,passe,tot:x.type==='uppercut-corps'&&!tempe&&!passe&&!(x.net<TRI.net)?apres:null},dt?Math.max(apres,now+(passe?LEVE.attente:TRI.doute)):apres);return true};
  const juger=(x,{marge,k},vite)=>{
    x.vite=vite;const ouv=ouverture(x),aelle=(sent(x.bras)||arbitre.vu(x.bras))&&arbitre.geste(x,heure()),garde=!aelle&&patienter(x,marge,k,ouv),n=!garde&&!aelle&&(!vite||x.net>=marge-(x.reparti?TRI.second:0))&&frapper(x,marge,k);
    dire('geste',x,!!n,ouv);if(n)dire('coup',x,ouv);else if(!vite&&!garde&&!x.apres)dire('ignore',x)};
  // un coup décidé par la Joy-Con ; l'image lui a donné son nom
  const jouerSur=p=>{
    const type=p.type||'direct-tete';if(!duel.recoit())return'fini';if(!duel.pret(cote(p.bras),type))return null;
    const x=p.x?traits(p.x):sansImage,n=duel.geste(cote(p.bras),{...x,type,avance:Math.max(x.avance||0,.9),doute:p.doute,lance:lance(p.bras)},-9,1,Math.max(p.force,poussee(p.bras,p.t-50)||0),true);
    if(n){joues[p.bras]=heure();if(p.x)retour.joue(p.x);dire('decide',p,type,p.x?ouverture(p.x):null)}return n};
  return{
    attente,retour,arbitre,joues,gestes,
    remise(){coups.remise()},remiseVite(){coupsVite.remise()},
    // une poussée sentie par une Joy-Con
    impact:(c,t,force)=>arbitre.impact(c,t,force),
    // à chaque image de la caméra, à l'heure t. combat : les gestes deviennent des coups ; sinon ils sont seulement vus (gestes, coupHorsCombat)
    image(t,P,asp,combat=true){
      for(const c of['G','D']){const l=avances[c],v=avancee(c);if(v!=null)l.push([t,v]);while(l.length&&t-l[0][0]>1400)l.shift()}
      gestes.length=0;const p=posture();if(p)place={bas:p.bas,cote:Math.abs(p.cote)};if(!combat){attente.remise();coups.image(t,P,asp);return}
      // un geste gardé : son délai est passé, on le juge comme les autres
      attente.hater(x=>{retour.cible(x,etat());return x.type==='uppercut'},heure());
      attente.servir(heure(),(x,q,autre)=>{if(q.tempe&&retour.tempe(x,true))return;if(q.passe){const la=retour.arrivee(x,q.passe);if(la)return;if(la===null&&x.tard*1000<LEVE.max)return attente.encore(x,q,heure(),heure()+40)}retour.cible(x,etat());if(!autre&&frapper(x,q.marge,q.k)){attente.joue(x.bras,heure());dire('gardeJoue',x,q.ouv)}else if(!x.vite)dire('ignore',x)});
      // une première décision dès le pic de vitesse. Elle ne compte que si elle est sûre ; sinon on attend la suite du geste
      vites.length=0;coupsVite.image(t,P,asp);retour.image(t,P,asp);for(const x of vites)juger(x,RAPIDE,true);
      coups.image(t,P,asp);const s=SENSIBILITE[reglages().sensibilite];for(const x of gestes)juger(x,s,false)},
    // à chaque image du jeu : les coups décidés par les Joy-Con, leurs changements de nom, et leur petite file d'attente
    avancer(now){
      for(const q of arbitre.corrections())if(!arbitre.renommer(q.bras,q.type)&&duel.renommer(cote(q.bras),q.type))dire('renomme',q);
      for(const p of arbitre.decider(now,c=>poussee(c,now-60)??0)){p.doute=!p.sur;arbitre.ranger(p,now)}
      arbitre.servir(now,jouerSur)}
  };
}
// Rejoue des images déjà enregistrées comme si on jouait, et rend les coups que le combat aurait comptés : [{t, main, type, x}].
// images : [{t, P}] dans l'ordre, x déjà en miroir. delai : le temps que met l'image à arriver au jeu.
// joycon : les poussées senties, [{t, dit, c, force}] (dit : quand le jeu l'a su), ou null pour la caméra seule.
export function relire(images,asp,{reglages={},delai=68,meneur='G',joycon=null}={}){
  const R={...REGLES,...reglages},partis=[];let now=0,k=0;const sent=c=>!!joycon&&joycon.some(i=>i.c===c);
  const mocap=creerMocap(),stable=creerStable();mocap.auto=true;
  const defense=creerDefense(),duel=creerDuel({c:{},couleurs:{},symbole(){},taille:()=>[1,1],beep(){},fin(){},enArcade:()=>false,enEcole:()=>true});
  duel.brancher({son(){},partir(){},frapper(){},allure:()=>({vit:1,nat:1,amp:1,reel:1}),contact:()=>({quoi:'tete',point:null}),encaisser(){},defense:()=>({garde:'garde',quoi:null,dist:2.4,ecart:2.4}),recevoir(){}},()=>{});duel.reset();
  const ajoute=x=>partis.push({t:x.debut??x.g[0].t,main:x.bras,type:x.type||x.proche,joue:now,x});
  const rec=creerReconnaissance({duel,posture:()=>defense.D,avancee:c=>mocap.res[c]&&mocap.res[c].av,reglages:()=>R,heure:()=>now,meneur:()=>meneur,sent,poussee:(c,t)=>sent(c)?Math.max(0,...joycon.filter(i=>i.c===c&&i.t>=t&&i.dit<=now).map(i=>i.force)):null,traits:x=>Object.assign(x,{avance:.95,gain:.3,autre:.3,bouge:.1}),sur:{joue:ajoute,decide:(p,type)=>partis.push({t:p.t,main:p.bras,type,joue:now,x:p.x}),renomme:q=>{const d=partis.findLast(x=>x.main===q.bras);if(d)d.type=q.type}}});
  const pas=()=>{now+=1000/60;duel.B.souffle=100;for(;joycon&&k<joycon.length&&joycon[k].dit<=now;k++){const i=joycon[k];rec.impact(i.c,i.t,i.force);duel.impact(cote(i.c),i.force)}rec.avancer(now);duel.maj(1/60)};if(!images.length)return partis;now=images[0].t;
  for(const i of images){if(i.t-now>2000)now=i.t;while(now+1000/60<=i.t+delai)pas();const rendu=now;now=i.t+delai;defense.image(i.t,i.P,asp);mocap.image(i.t,stable.image(i.t,i.P,asp),asp,()=>false);rec.image(i.t,i.P,asp);now=rendu}
  for(let n=0;n<30;n++)pas();return partis}
