import * as D from './detection.js?v=105.91';
import {creerRing} from './ring.js?v=105.91';
import {creerDuel,VOL} from './duel.js?v=105.91';
import {creerLevee,creerEffort,noteDe} from './arcade.js?v=105.91';
import {creerActeur} from './acteur.js?v=105.91';
import {IMPACT,RYTHMES,RYTHME_DEPART,RETOURS,COUPS as ANIM_COUP} from './mouvements.js?v=105.91';
import {creerDefense} from './defense.js?v=105.91';
import {lireMix,reglerMix,allure,doser,estCoup,lire as lireDosage,regler as reglerDosage} from './dosage.js?v=105.91';
import {creerFilm,possible as filmPossible} from './film.js?v=105.91';
import {STYLES,NOMS_STYLE} from './adversaires.js?v=105.91';
import {creerSons} from './sons.js?v=105.91';
import {creerFusion} from './fusion3d.js?v=105.91';
import {creerSeconde,possible as secondePossible} from './seconde.js?v=105.91';
import {creerJoycons,possible as joyconPossible} from './joycon.js?v=105.91';
import {creerMocap,creerStable} from './bras.js?v=105.91';
import {creerNavigation} from './navigation.js?v=105.91';
import {creerManette,creerPaire,creerEsquiveStick,coupDe,boutonsDe,COULEURS_BOUTON,LETTRES_JOYCON} from './manette.js?v=105.91';
import {creerAdaptation} from './adapte.js?v=105.91';
import {creerParties} from './partie.js?v=105.91';
import {branche,brancher,debrancher,envoyer,enClair,heureFichier} from './envoi.js?v=105.91';
import {creerAimant} from './aimant.js?v=105.91';
import {creerArbitre} from './arbitre.js?v=105.91';
import {creerDepart} from './depart.js?v=105.91';
import {creerEcole,dessinerLibre} from './ecole.js?v=105.91';
import {creerCoups,creerRetour,creerAttente,TRI,AVANT,preparer,symbole,TYPES,NOMS,COULEURS} from './coups.js?v=105.91';

const $=i=>document.getElementById(i);
const cv=$('game'),c=cv.getContext('2d');
let W=0,H=0;
const fit=()=>{const r=Math.min(D.MOBILE?1.5:2,devicePixelRatio||1);W=cv.clientWidth;H=cv.clientHeight;cv.width=W*r;cv.height=H*r;c.setTransform(r,0,0,r,0,0)};
const ro=new ResizeObserver(fit);ro.observe(cv);fit();

/* ---------- état du jeu ---------- */
const G={mode:'menu',input:'key'};

/* ---------- sons ---------- */
let ac=null;
const beep=(f,d=.08,type='square',v=.06)=>{try{ac=ac||new AudioContext();const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=f;g.gain.value=v;g.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+d);o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+d)}catch(e){}};

const update=dt=>{if(G.mode!=='play')return;if(G.input==='cam'){const n=performance.now();arbitrer(n);arbitre.servir(n,jouerSur)}if(enEcole)ecole.maj(dt);duel.maj(dt);if(parties.active)parties.suivre(duel.B)};

/* ---------- dessin ---------- */
const draw=()=>{
  const a=['play','pause','pausePC','over'].includes(G.mode);if(combat3)dessinerCombat3();if(combat3){duel.dessin(a&&!avatar.libre,oeil);if(enEcole&&G.mode==='play')ecole.dessin(sent('G')||sent('D')?{mal:'Ton perso a mal bougé ? Lève les deux poings, ou bouton A',moi:'Tu t’es trompé ? Bouton B'}:PC?{mal:'Ton perso a mal bougé ? Lève les deux poings, ou Entrée',moi:'Tu t’es trompé ? Touche Retour arrière'}:{mal:'Ton perso a mal bougé ?',moi:'Lève les deux poings'});if(enLibre()&&G.mode==='play')dessinerEssai()}else c.clearRect(0,0,W,H);
};

const sons=creerSons(()=>{try{return ac=ac||new AudioContext()}catch(e){return null}});
// L'adversaire : un style choisi, ou une surprise à chaque combat (jamais deux fois le même de suite)
var styleVoulu='surprise',styleVu=null;try{const v=localStorage.getItem('c3c-style');if(NOMS_STYLE.includes(v))styleVoulu=v}catch(e){}
const prochainStyle=()=>{if(styleVoulu!=='surprise')return styleVu=styleVoulu;const l=NOMS_STYLE.filter(x=>x!==styleVu);return styleVu=l[Math.random()*l.length|0]};
const duel=creerDuel({c,couleurs:COULEURS,symbole,taille:()=>[W,H],beep,style:prochainStyle,fin:()=>over(),enArcade:()=>enArcade,enEcole:()=>enEcole,rythme:()=>G.input==='cam'?null:rythmeCoups(),retour:()=>G.input==='cam'?RETOURS.find(r=>r.id===retourVoulu):null,doigt:()=>G.input==='key'&&!PC,bouton:(type,cote)=>G.input!=='manette'?null:(type==='garde'?['RT']:boutonsDe(type,cote)).map(b=>manette.paire?[LETTRES_JOYCON[b]]:[b,COULEURS_BOUTON[b]]),consigne:()=>G.input==='cam'?'Lève les deux poings !':G.input==='manette'?'Flèche du haut !':PC?'Appuie sur Entrée !':'Touche ici !'});
// Deux jeux au menu : l'arcade et l'entraînement. La boxe (enArcade faux, hors entraînement) est cachée : ses règles servent aux deux.
var enArcade=true,jeuChoisi='arcade';try{if(localStorage.getItem('c3c-jeu')==='entrainement')jeuChoisi='entrainement'}catch(e){}
const levee=creerLevee(),effort=creerEffort();
// « Entraîner l'IA » : le combat, face à un adversaire qui ne riposte pas, et des coups demandés (ecole.js)
// Deux façons : « guidé » (ecoleProg : coups ou combos) et « libre » (rien n'est demandé, même combat, mêmes animations).
var enEcole=false,ecoleProg='coups',ecoleSeul=null;const enLibre=()=>enEcole&&ecoleProg==='libre';
// Le rythme des coups sans caméra : un réglage de l'atelier, à changer aussi pendant l'entraînement libre
var rythmeVoulu=RYTHME_DEPART;try{const r=localStorage.getItem('c3c-rythme-coups');if(RYTHMES.some(x=>x.id===r))rythmeVoulu=r}catch(e){}
const rythmeCoups=()=>RYTHMES.find(r=>r.id===rythmeVoulu),majRythme=()=>{$('bRythmeCoups').querySelector('small').textContent=rythmeCoups().nom+' · manette, clavier, doigt'};
const choisirRythme=id=>{rythmeVoulu=id;try{localStorage.setItem('c3c-rythme-coups',id)}catch(e){}parties.note('rythme',id);beep(520,.05,'triangle',.05);majRythme()},rythmeSuivant=(n=1)=>choisirRythme(RYTHMES[(RYTHMES.findIndex(r=>r.id===rythmeVoulu)+n+RYTHMES.length)%RYTHMES.length].id);
$('bRythmeCoups').addEventListener('click',()=>rythmeSuivant());majRythme();
// Deux essais à la caméra, séparés pour pouvoir les comparer : trier les coups en trop (coups.js, TRI), et ralentir le retour du bras.
var triVoulu=true,retourVoulu='moyen',suiteVoulue='vite',autreVoulue=false;const SUITES=[['vite','Au plus vite'],['avant','Rattrape les coups discrets'],['rythme','Rattrape et suit ton rythme']];try{const q=localStorage.getItem('c3c-suite');if(SUITES.some(x=>x[0]===q))suiteVoulue=q;triVoulu=localStorage.getItem('c3c-tri')!=='0';autreVoulue=localStorage.getItem('c3c-autre')==='1';const r=localStorage.getItem('c3c-retour');if(RETOURS.some(x=>x.id===r))retourVoulu=r}catch(e){}
const majEssais=()=>{$('bTri').querySelector('small').textContent=(triVoulu?'Moins de coups en trop':'Sans tri')+' · caméra';$('bRetourCoups').querySelector('small').textContent=RETOURS.find(r=>r.id===retourVoulu).nom+' · caméra';$('bSuite').querySelector('small').textContent=!triVoulu?'Demande le tri des coups':SUITES.find(x=>x[0]===suiteVoulue)[1]+' · caméra';$('bAutre').querySelector('small').textContent=!triVoulu?'Demande le tri des coups':(autreVoulue?'Allumé : geste franc demandé':'Éteint')+' · caméra'};
$('bAutre').addEventListener('click',()=>{autreVoulue=!autreVoulue;try{localStorage.setItem('c3c-autre',autreVoulue?'1':'0')}catch(e){}beep(520,.05,'triangle',.05);majEssais()});
$('bTri').addEventListener('click',()=>{triVoulu=!triVoulu;try{localStorage.setItem('c3c-tri',triVoulu?'1':'0')}catch(e){}beep(520,.05,'triangle',.05);majEssais()});
$('bSuite').addEventListener('click',()=>{suiteVoulue=SUITES[(SUITES.findIndex(x=>x[0]===suiteVoulue)+1)%3][0];try{localStorage.setItem('c3c-suite',suiteVoulue)}catch(e){}beep(520,.05,'triangle',.05);majEssais()});
$('bRetourCoups').addEventListener('click',()=>{retourVoulu=RETOURS[(RETOURS.findIndex(r=>r.id===retourVoulu)+1)%RETOURS.length].id;try{localStorage.setItem('c3c-retour',retourVoulu)}catch(e){}beep(520,.05,'triangle',.05);majEssais()});majEssais();
let casesRythme=[];const dessinerEssai=()=>{const f=duel.B.frappe||duel.B.dernier,sans=G.input!=='cam';casesRythme=dessinerLibre(c,[W,H],{coup:f?[f.cote<0?'G':'D',f.type]:null,temps:sans&&f?f.vol:0,rythmes:sans?RYTHMES:null,ignores:sans?[]:ignores.map(x=>`Main ${mainDe(x.bras)} : pas compté, ${x.txt}`),choisi:rythmeVoulu,aide:G.input==='manette'?'Flèches gauche et droite : changer de rythme':PC?'Touches 1 à 4 : changer de rythme':'Touche un rythme pour l’essayer'})};
// tout coup donné sans caméra passe ici : le jeu le joue, et la partie le note
const appuyer=(cote,type)=>{const r=duel.coup(cote,type);if(G.input!=='cam')parties.appui(cote,type,r?1:duel.B.file?2:0);return r};
const ecole=creerEcole({c,taille:()=>[W,H],symbole,beep,parler:t=>sons.parler(t),apprendre:(v,type)=>adaptation.ajouter(v,type,1),noter:d=>parties.demande(d),fin:()=>over()});
let last=performance.now();
// ---------- filmer un combat entier ----------
const film=creerFilm();var filmer=false,combatFilme=null;try{filmer=localStorage.getItem('c3c-film')==='oui'}catch(e){}
const majFilm=()=>{if(!$('bFilmer'))return;$('bFilmer').textContent=filmer?'Filmer mes combats : oui':'Filmer mes combats : non';$('filmTip').hidden=!filmer};
$('bFilmer').addEventListener('click',()=>{filmer=!filmer;try{localStorage.setItem('c3c-film',filmer?'oui':'non')}catch(e){}beep(500,.05,'triangle',.05);majFilm()});if(!filmPossible())$('bFilmer').remove();else majFilm();
// ---------- deuxième caméra, seulement pour enregistrer ----------
// Mis de côté le 31 décembre 2026 (choix de Mehmet) : aucun gain mesuré. Le code reste ; vrai ici remet « 2e caméra » et « Essai : poses de départ » dans les réglages.
const DE_COTE=false,seconde=DE_COTE&&secondePossible()&&!D.MOBILE?creerSeconde(D.BASE):null;var cam2=null;if(DE_COTE)try{cam2=JSON.parse(localStorage.getItem('c3c-cam2')||'null')}catch(e){}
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
  const v=seconde&&camOn&&(G.mode==='perso'||vignette==='image')?seconde.video:null;if(dbg2.hidden===!!v)dbg2.hidden=!v;dbg2.classList.toggle('perso',G.mode==='perso');if(!v)return;const n=performance.now();if(n-tCam2<33)return;tCam2=n;
  const h=Math.round(dbg2.width*v.videoHeight/v.videoWidth)||240;if(dbg2.height!==h)dbg2.height=h;d2.save();d2.translate(dbg2.width,0);d2.scale(-1,1);d2.drawImage(v,0,0,dbg2.width,h);const p=seconde.points;
  if(p){d2.strokeStyle='#8FD3FF';d2.lineWidth=3;d2.lineCap='round';d2.beginPath();for(const[a,b]of OS){const A=p[a],B=p[b];if(!A||!B||A[2]<.4||B[2]<.4)continue;d2.moveTo(A[0]*dbg2.width,A[1]*h);d2.lineTo(B[0]*dbg2.width,B[1]*h)}d2.stroke()}d2.restore();
  if(!seconde.voit){d2.fillStyle='rgba(16,21,42,.72)';d2.fillRect(0,h*.36,dbg2.width,h*.28);d2.fillStyle='#FFD23F';d2.font=`700 ${Math.round(dbg2.width*.052)}px 'Barlow Condensed',sans-serif`;d2.textAlign='center';d2.textBaseline='middle';d2.fillText('Elle ne te voit pas.',dbg2.width/2,h*.45);d2.fillText('Déverrouille le téléphone ?',dbg2.width/2,h*.55)}
};
// Avant le combat : on l'ouvre si elle est là. Si elle manque, on joue normalement.
const preparerCam2=async()=>{
  if(!seconde||!cam2||G.input!=='cam'){seconde?.fermer();return}if(seconde.active){suivreCam2();return}
  await ouvrirCam2();suivreCam2();
};
// Pendant un combat : quelle main joue avec sa Joy-Con, et combien de fois son signal a coupé. Noté dans la partie, dit à la fin.
const relais={G:null,D:null,n:{G:0,D:0}},suivreRelais=()=>{if(coupes||G.input!=='cam')return;for(const c of['G','D']){const m=joy.M[c],r=m&&m.pret?sent(c):null;if(r===relais[c])continue;relais[c]=r;if(r!=null)parties.note('signal',c+(r?1:0))}};
const signaux=()=>G.input==='cam'&&!coupes?Object.fromEntries(['G','D'].map(c=>{const s=joy.signal(c);return[c,s&&{...s,coupures:s.coupures-relais.n[c]}]})):undefined;
const debutFilm=()=>{relais.G=relais.D=null;for(const c of['G','D'])relais.n[c]=joy.signal(c)?.coupures||0;combatFilme=null;$('bEtude').hidden=true;$('eA').textContent=$('eV').textContent='';parties.commencer({version:105.91,entree:G.input,commande:G.input==='cam'?(coupes?'cam':'joy'):G.input==='manette'&&manette.paire?'joycon-manette':G.input,...(G.input==='cam'?{tri:triVoulu,retour:retourVoulu,suite:triVoulu?suiteVoulue:'vite',autre:triVoulu&&autreVoulue}:{rythme:rythmeVoulu}),mode:enEcole?'ecole':enArcade?'arcade':'boxe',...(enEcole?{programme:ecoleProg}:{}),telephone:D.MOBILE,angle:0,garde:gaucher?'gaucher':'droitier',aspect:+aspect().toFixed(3),vue:vueFps?'fps':'3e',sensibilite:sensi,seances:nbSeances(),appris:adaptation.total,ajuste:!!(adaptation.bilan&&adaptation.bilan.W),joycons:['G','D'].filter(c=>sent(c)).length,ia:[D.mode,D.modele],ecran:[innerWidth,innerHeight]},enEcole&&G.input==='cam');$('bFilm').hidden=$('bMesures').hidden=true;if(!filmer)return;if(!film.commencer())return;seance=G.input==='cam'?{actif:true,combat:true,t0:performance.now(),images:[],vus:[],essais:[]}:null;
  if(seance&&seconde&&cam2)seance.images2=[]};
const finFilm=async()=>{
  if(!film.actif)return;const s=seance&&seance.combat?seance:null;if(s){s.actif=false;seance=null}const e=film.evenements(),video=await film.arreter();if(!video)return;
  combatFilme={video,date:new Date().toISOString().slice(0,16).replace(/[:T]/g,'-'),mesures:s?{format:'gamera-combat-1',version:105.91,angle:0,garde:gaucher?'gaucher':'droitier',aspect:+aspect().toFixed(3),vue:vueFps?'fps':'3e',sensibilite:sensi,profil:!!profilCoups,seances:nbSeances(),ia:{mode:D.mode,modele:D.modele,ms:Math.round(D.duree),ips:fps},bilan:{score:duel.B.score,touches:duel.B.reussis,bloques:duel.B.bloques,feintes:duel.B.feintes,issue:duel.B.issue,esquives:duel.B.esquives,parades:duel.B.parades,pris:duel.B.pris,contres:duel.B.contres},evenements:e,calib:{longueurs:mocap.longueurs,ref:mocap.ref,...(essaiPoses&&mocap.poses?{poses:mocap.poses}:{})},impacts:s.impacts||[],vus:s.vus,imu:s.imu||[],rapports:s.rapports||[],images:s.images,...(s.images2&&s.images2.length>60?{camera2:{nom:seconde.nom,taille:seconde.taille(),precision:1e4,ips:seconde.ips},images2:s.images2}:{})}:null};
  $('bFilm').textContent=`Télécharger la vidéo (${Math.max(1,Math.round(video.size/1e6))} Mo)`;$('bFilm').hidden=false;$('bMesures').hidden=!combatFilme.mesures;
  if(cam2){const m=combatFilme.mesures,n=m&&m.images2?m.images2.length:0;if(!n)$('eS').textContent+=' · 2e caméra non enregistrée'}
};
$('bFilm').addEventListener('click',()=>{const c=combatFilme;if(!c)return;const a=document.createElement('a'),u=URL.createObjectURL(c.video);a.href=u;a.download=`gamera-film-${c.date}.${c.video.type.includes('mp4')?'mp4':'webm'}`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),20000);c.pris=true;if(c.mesures)$('bMesures').hidden=false});
// Envoi direct vers le dépôt privé du joueur, s'il a mis sa clé (voir envoi.js)
const majEnvoi=()=>{const c=branche();$('envoiBranche').hidden=!c;$('envoiEtapes').hidden=!!c;if(c)$('envoiDepot').textContent=c.depot;$('bEnvoi').querySelector('small').textContent=c?'Branché':'Ranger tes mesures dans ton dépôt privé';$('bMesures').textContent=c?'Envoyer les mesures':'Télécharger les mesures'};
{const u=new URL('https://github.com/settings/personal-access-tokens/new');for(const[k,v]of Object.entries({name:'Gamera '+(D.MOBILE?'telephone':'PC'),description:'Envoi des mesures du jeu',expires_in:'365',contents:'write',...(location.hostname.endsWith('.github.io')?{target_name:location.hostname.split('.')[0]}:{})}))u.searchParams.set(k,v);$('envoiLien').href=u.href}
$('envoiForm').addEventListener('submit',async e=>{e.preventDefault();const t=$('envoiEtat'),b=$('bBrancher');b.disabled=true;t.textContent='J’essaie la clé…';
  try{const d=await brancher($('envoiCle').value,$('envoiNom').value);$('envoiCle').value='';t.textContent=`C’est branché : tes mesures iront dans « ${d} ».`;beep(880,.2,'triangle');majEnvoi();nav.ecran()}catch(x){t.textContent=enClair(x);if(x.choisir)$('envoiChoix').hidden=false}b.disabled=false});
$('bDebrancher').addEventListener('click',()=>{debrancher();$('envoiEtat').textContent='Clé oubliée sur cet appareil. Pour l’annuler partout, supprime-la aussi sur GitHub.';majEnvoi();nav.ecran()});
const envoiEnCours=async(b,action)=>{const t=b.textContent;$('eV').textContent='';b.disabled=true;b.textContent='Envoi…';try{b.textContent=await action()}catch(e){$('eV').textContent=enClair(e);b.textContent=t;b.disabled=false;return false}setTimeout(()=>{b.textContent=t;b.disabled=false},4000);return true};
// Sans clé : la feuille de partage du téléphone, ou un téléchargement
$('bEtude').addEventListener('click',async()=>{
  const l=await parties.lire();if(!l.length)return;
  // avec la clé, seules les parties pas encore envoyées partent ; si l'envoi échoue, on retombe sur le fichier
  if(branche()){let vu='';try{vu=localStorage.getItem('gamera-envoyees')||''}catch(e){}const neuves=l.filter(p=>p.date>vu);
    if(await envoiEnCours($('bEtude'),async()=>{if(!neuves.length)return'Déjà envoyées ✓';await envoyer(`gamera-parties-${heureFichier()}.json`,{format:'gamera-parties-1',parties:neuves});try{localStorage.setItem('gamera-envoyees',neuves.at(-1).date)}catch(e){}return neuves.length>1?`${neuves.length} parties envoyées ✓`:'Partie envoyée ✓'}))return}
  const nom=`gamera-parties-${new Date().toISOString().slice(0,16).replace(/[:T]/g,'-')}.txt`,f=new File([JSON.stringify({format:'gamera-parties-1',parties:l})],nom,{type:'text/plain'});
  try{if(D.MOBILE&&navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:'Parties Gamera'});return}}catch(e){if(e&&e.name==='AbortError')return}
  const a=document.createElement('a'),u=URL.createObjectURL(f);a.href=u;a.download=nom;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),20000);
});
$('bMesures').addEventListener('click',async()=>{const c=combatFilme;if(!c||!c.mesures)return;if(branche()&&await envoiEnCours($('bMesures'),async()=>{await envoyer(`gamera-combat-${c.date}.json`,c.mesures);return'Mesures envoyées ✓'}))return;telecharger(`gamera-combat-${c.date}.json`,c.mesures)});
// Vitesse réelle pendant le jeu : si l'image reste sous 27 par seconde pendant 4 s, la 3D s'allège toute seule, en deux temps.
const cadence_={n:0,ms:0,poses:0,fn:0,fms:0,niveau:0};
const mesurerVitesse=ms=>{if(G.mode!=='play')return;if(ms<1000){cadence_.n++;cadence_.ms+=ms;cadence_.fn++;cadence_.fms+=ms}if(cadence_.fms>4000){if(cadence_.fn*1000/cadence_.fms<27&&combat3&&cadence_.niveau<2&&avatar)avatar.alleger(++cadence_.niveau);cadence_.fn=cadence_.fms=0}};
const direVitesse=()=>cadence_.ms>3000?`Vitesse : ${Math.round(cadence_.n*1000/cadence_.ms)} images/s, ${Math.round(cadence_.poses*1000/cadence_.ms)} suivis/s${cadence_.niveau?', mode léger':''} (${D.mode} ${D.modele}, ${Math.round(D.duree)} ms)`:'';
// Sur téléphone, le suivi du corps passe avant l'image : 30 images par seconde au plus, et 20 si le suivi tombe sous 14.
let ecartImages=30;
const loop=now=>{requestAnimationFrame(loop);if(now-last<(D.MOBILE?ecartImages:11))return;const dt=Math.min(.05,(now-last)/1000);mesurerVitesse(now-last);last=now;suivreManette(now);update(dt);if(G.mode!=='perso'&&G.mode!=='anim')draw();if(film.actif){const p=G.mode==='pausePC'||G.mode==='pause';film.pause(p);if(!p)film.image({fond:combat3?$('persoVue'):null,jeu:cv,camera:G.input==='cam'?V:null,points:dernierePose&&dernierePose.points,camera2:seconde&&seconde.video,points2:seconde&&seconde.points,B:duel.B,posture:avatar&&avatar.posture})}montrerCam2();document.body.classList.toggle('sanscam',!camOn);document.body.classList.toggle('libre',G.mode==='over'&&combat3&&avatar.libre);document.body.classList.toggle('joue',G.mode==='play'||G.mode==='pause')};
requestAnimationFrame(loop);

/* ---------- écrans ---------- */
const ov=$('ov'),menu=$('menu'),msg=$('msg'),end=$('end');
const screen=n=>{document.body.dataset.ecran=n;if(n==='menu'){coupes=false;sousMenu('mAccueil');fermerCombat3();}ov.hidden=n==='none';menu.hidden=n!=='menu';msg.hidden=n!=='msg';end.hidden=n!=='end';if(n!==ecranVu){ecranVu=n;nav?.ecran()}};
var ecranVu='',nav=null,finVue=0;
const ECRANS=['mAccueil','mReglages','mAide','mAtelier','mEnvoi','mEcole'];
const sousMenu=id=>{for(const e of ECRANS)$(e).hidden=e!==id;document.body.dataset.menu=id;const f=$('filmTip');f.classList.toggle('hors',id!=='mAccueil');menu.scrollTop=0;nav?.ecran()};
const say=(a,b='')=>{screen('msg');$('mBig').textContent=a;$('mSub').textContent=b};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// Combat à la 3e personne : la scène 3D passe derrière le jeu, qui ne dessine plus que les cibles et les points.
// L'ancien essai (téléphone sur le côté) est retiré : on rend au joueur la vue qu'il avait avant.
try{const v=localStorage.getItem('c3c-vue-avant');if(v&&localStorage.getItem('c3c-cote20')==='oui')localStorage.setItem('c3c-vue',v);localStorage.removeItem('c3c-cote20');localStorage.removeItem('c3c-vue-avant')}catch(e){}
var combat3=false,vueFps=matchMedia('(pointer:coarse)').matches,lecteurAdv=null,lecteurMoi=null,t3=0;try{const v=localStorage.getItem('c3c-vue');if(v)vueFps=v==='fps'}catch(e){}
const fermerCombat3=()=>{if(!combat3)return;combat3=false;sons.arreter();avatar.vue3=false;avatar.sortir();const p=$('persoVue');p.classList.remove('fond');$('perso').prepend(p);avatar.remise();majMiroir()};
const ouvrirCombat3=async()=>{
  if(combat3)return;if(!(await preparerAvatar())||!avatar.aModele){$('err').textContent='';return}
  try{await avatar.preparerAdversaire(boxeurs[boxeur==='classique'?'pbr':'classique']);if(!lecteurAdv){const m=await import('./animations.js?v=105.91');lecteurAdv=m.creerLecteur(avatar.V);lecteurMoi=m.creerLecteur(avatar.V)}}catch(e){console.warn('[combat 3D]',e);return}
  // vu de dos, la main gauche du joueur doit être à gauche de l'écran : c'est la vue sans miroir
  avatar.remise();avatar.inverser(true);avatar.gaucher=gaucher;avatar.vue3=combat3=true;ring.reset();niveauVu=1;avatar.entrer(ring);avatar.acteur=creerActeur({V:avatar.V,lecteur:lecteurMoi,anims:ANIM_MOI,...avatar.outils});duel.reset();avatar.fps=vueFps;duel.brancher({son:(n,...a)=>sons[n](...a),partir:cote=>{if(!hesiter(cote)&&avatar.acteur)avatar.acteur.recevoir({quoi:'poussee',cote})},frapper:(...a)=>avatar.frapper3(...a),allure:(cote,type,vif,avance)=>avatar.acteur?allureDe(avatar.acteur.choisir(type,cote,!!avatar.gaucher),vif,avance):null,contact:(...a)=>avatar.contact3(...a),encaisser:(...a)=>avatar.encaisser(...a),defense:lireDefense,recevoir:(type,cote,quoi)=>{avatar.recevoir(type,cote,quoi);ring.pousse(quoi==='bloque'?.7:1.6)}},(cote,ms,f)=>{if(G.input==='manette'){manette.vibrer(ms,f);return}if(coupes)return;if(cote)joy.vibrer(cote<0?'G':'D',ms,f);else for(const k of['G','D'])joy.vibrer(k,ms,f)});defense.remise();retour.remise();attente.remise();arbitre.remise();departs.remise();visage=null;poseAdv=null;const p=$('persoVue');p.classList.add('fond');document.body.insertBefore(p,cv);t3=performance.now();
};
const allureDe=(id,...a)=>({...allure(id,...a),id});
const ring=creerRing(),fleches=new Set();var niveauVu=1,poseAdv=null,cibleAdv=null,esquiveVue=0,tRecul=-1e9;
// ---------- la défense du joueur ----------
// Avec la caméra : ses poings et sa tête. Au clavier : la garde est haute, Espace la baisse, W X B esquivent.
const lances={G:[],D:[]},// ce que faisait le corps pendant les 0,45 s du geste : le bras s'allonge-t-il ? l'autre main et le buste sont-ils calmes ?
  traits=x=>{const l=lances[x.bras],o=lances[x.bras==='G'?'D':'G'],z=l.map(p=>p[1]),a=o[0];x.avance=Math.max(0,...z);x.gain=z.length?x.avance-Math.min(...z):0;x.autre=a?Math.max(...o.map(p=>Math.hypot(p[2]-a[2],p[3]-a[3]))):9;x.bouge=bougeBuste();return x},hauteurs=[],bougeBuste=()=>{const l=hauteurs.map(h=>h[1]);return l.length>2?(Math.max(...l)-Math.min(...l))/(hauteurs[hauteurs.length-1][2]||.2):0};
const defense=creerDefense(),touches_={garde:'garde',quoi:null,t:-1e9,debut:-1e9,duree:.42,pour:null,gardePour:null};
// Sans caméra (clavier, manette, doigt). pour : l'attaque que le doigt a touchée ; l'esquive vaut alors jusqu'à l'impact.
const esquiver=(quoi,duree=.42,pour=null)=>{const t=performance.now();Object.assign(touches_,{quoi,t,debut:t,duree,pour})};
// « Reste penché ! » : le deuxième coup d'une rafale part trop vite pour être touché, la première esquive le couvre aussi
const esquivePour=n=>{const p=touches_.pour,a=duel.B.attaque;return!!p&&!!a&&(p===a||!!a.sup&&a.sup===p.sup&&a.n===p.n+1&&a.prep<.5&&n-touches_.t<1800)};
const reculVu=()=>avatar&&avatar.mesureRecul<-.4;
// l'image a environ 0,1 s de retard, et un téléphone n'en analyse que 17 par seconde
const ventreVu=()=>performance.now()-defense.D.tVentre<200;
const lireDefense=()=>{
  const n=performance.now(),cam=G.input==='cam',d=cam?defense.D:touches_;
  // une esquive compte si elle a eu lieu juste avant l'impact ; l'image a environ 0,1 s de retard
  let quoi=n-d.t<(cam?380:420)||!cam&&esquivePour(n)?(cam?defense.D.der||defense.D.quoi:touches_.quoi):null;if(cam&&!quoi&&reculVu())quoi='recul';
  // la distance ne protège que si le joueur a vraiment reculé au joystick pendant l'attaque
  return{gaucher,lat:cam&&quoi==='bas'?d.derCote:0,garde:cam?d.posture:d.garde,ventre:cam&&ventreVu(),quoi,dist:n-tRecul<600?ring.dist:0,ecart:ring.dist};
};
const suivreEsquive=()=>{
  const cam=G.input==='cam',d=cam?defense.D:touches_,t=d.debut||0;if(t===esquiveVue||!avatar.acteur)return;
  // un coup au rythme choisi dure plus longtemps : l'esquive demandée pendant ce temps se voit juste après
  if(duel.B.frappe&&duel.B.frappe.phases&&performance.now()-t<600)return;esquiveVue=t;const q=cam?d.quoi:d.quoi;if(q&&!duel.B.frappe)avatar.acteur.recevoir({quoi:'esquive',vers:q,duree:cam?.3:d.duree});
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
const manche=()=>{const[x,y]=G.input!=='cam'&&manette.presente&&(manette.gauche[0]||manette.gauche[1])?manette.gauche:coupes?[0,0]:joy.joystick(),a=(fleches.has('ArrowRight')?1:0)-(fleches.has('ArrowLeft')?1:0),b=(fleches.has('ArrowUp')?1:0)-(fleches.has('ArrowDown')?1:0);return a||b?[a,b]:[x,y]};
// Avec la caméra et sans Joy-Con, personne ne tient le joystick : le boxeur garde la bonne distance tout seul (voir ring.js).
// Une flèche du clavier reprend la main pour deux secondes.
let tFleche=-1e9;const piedsSeuls=()=>{const n=performance.now(),[x,y]=manche();if(x||y)tFleche=n;return G.input==='cam'&&!sent('G')&&!sent('D')&&n-tFleche>2000};
addEventListener('keyup',e=>{fleches.delete(e.key);if(e.key===' '||e.key==='c'||e.key==='C')touches_.garde='garde'});addEventListener('blur',()=>fleches.clear());
// Le personnage du joueur joue des coups filmés en vrai
// Chaque coup existe en trois versions : celle du boxeur (la plus propre, par défaut), et deux prises du joueur, filmées à la webcam.
// Le joueur choisit dans l'atelier, coup par coup ou toute une série.
let prises={};try{prises=JSON.parse(localStorage.getItem('c3c-prises'))||{}}catch(e){}
const priseDe=x=>prises[x]??'',ANIM_MOI={};const majPrises=()=>{for(const t in ANIM_COUP)ANIM_MOI[t]=ANIM_COUP[t].map(x=>priseDe(x)+x)};majPrises();
// au tapis, puis il se redresse à mesure que le joueur frappe
let chute=0;const auSol=(b,dt)=>{const but=b.koJ>0?1:b.sol?1-.7*Math.min(1,b.sol.fait/b.sol.faut):0;chute+=(but-chute)*(1-Math.exp(-dt/(but>chute?.16:.3)));if(!but&&chute<.03)chute=0;return chute};
const oeil={gants:(w,h)=>{const M=avatar.derniere;return M?['G','D'].map(k=>avatar.ecran(M['p'+k].clone().addScaledVector(M['p'+k].clone().sub(M['c'+k]),.35),w,h)):[]},point:(p,w,h)=>avatar.ecran(p,w,h),zone:(t,w,h)=>avatar.zones?avatar.ecran(t.endsWith('corps')?avatar.zones.corps:t==='uppercut'?{...avatar.zones.tete,y:avatar.zones.tete.y-.32}:avatar.zones.tete,w,h):null};
const dessinerCombat3=()=>{
  const n=performance.now(),b=duel.B,dt=Math.min(.1,(n-t3)/1000)*duel.tempo();t3=n;const fige=G.mode==='pause'||G.mode==='pausePC',chaud=b.arcade&&b.feu>0;avatar.tremble=b.arcade&&!fige?b.tremble:0;avatar.enFeu=chaud;
  if(!fige){
    if(b.niveau!==niveauVu){niveauVu=b.niveau;ring.arrivee();avatar.nouvelAdversaire()}
    if(G.mode==='play'&&manche()[1]<-.35)tRecul=performance.now();b.seul=piedsSeuls();ring.maj(dt,{manche:G.mode==='play'?manche():[0,0],seul:b.seul&&G.mode==='play'&&!(b.repos>0),cible:enLibre()||!!b.ouverture||b.sonne>0||!!b.frappe||!!b.fini||!!chaud,ko:b.ko||b.koJ||(b.sol?1:0),ecart:b.repos>0?2.2:b.style?b.style.ecart:0,attaque:b.attaque?(b.attaque.t>b.attaque.prep*.55?2:1):0});b.loin=G.mode==='play'&&!ring.aPortee;avatar.finKo=b.ko;avatar.koJ=b.arcade?auSol(b,dt):b.koJ>0?Math.min(1,(2.8-b.koJ)*1.6):0;suivreEsquive();avatar.posture=b.repos>0?'relache':G.input!=='cam'?touches_.garde:b.attaque&&b.attaque.type.endsWith('corps')&&ventreVu()&&!defense.D.posture.startsWith('corps')?'corps':defense.D.posture;
    sons.maj(dt,b.repos>0||b.koJ>0?0:Math.max(0,1-b.pvJ/b.pvJMax/.3),b.repos>0||b.koJ>0||G.mode!=='play'?0:duel.fatigue());if(avatar.acteur)avatar.acteur.las=b.repos>0||b.koJ>0?0:duel.fatigue();
    const adv=poserAdversaire(chaud?dt*.4:dt);if(b.ko>0&&b.arcade&&!b.envol){b.envol=true;ring.envoler(9*(b.ampleur||1))}else if(!(b.ko>0))b.envol=false;
    avatar.placerAdversaire(adv.P,{frappe:adv.frappe,touche:b.touche/.3,cote:b.toucheCote,haut:b.toucheHaut,force:b.force||3,ko:b.ko>0?Math.min(1,(2.6-b.ko)*2):0,saut:duel.saut(),couleur:duel.couleurAdversaire(),gants:b.style&&b.style.gants,dt,garde:duel.posture});
    if(b.touche>.27&&!b.secoue){b.secoue=true;avatar.secouer((b.force||3)*.18);if(b.ko<=0)ring.recul(b.force||3)}else if(b.touche<=.2)b.secoue=false;
  }
  avatar.dessiner(fige?0:dt);
};
addEventListener('pointerdown',e=>{if(!combat3||G.mode!=='play')return;
  // au doigt : le cercle de l'attaque. L'appui s'arrête là, il ne devient jamais un coup.
  if(enLibre()&&G.input!=='cam'&&e.target===cv){const z=cv.getBoundingClientRect(),x=(e.clientX-z.left)*W/z.width,y=(e.clientY-z.top)*H/z.height,r=casesRythme.find(r=>x>r.x&&x<r.x+r.w&&y>r.y&&y<r.y+r.h);if(r){e.stopPropagation();choisirRythme(r.id);return}}
  if(G.input!=='cam'&&e.target===cv&&!(duel.B.repos>0)){const z=cv.getBoundingClientRect(),r=duel.toucher((e.clientX-z.left)*W/z.width,(e.clientY-z.top)*H/z.height);if(r){e.stopPropagation();if(r.quoi)esquiver(r.quoi,r.reste+.15,r.attaque);else if(r.garde){touches_.garde=r.garde;touches_.gardePour=r.attaque}if(r.attaque)beep(740,.07,'triangle',.06);return}}
  if(duel.B.repos>0)duel.passer();else if(e.clientY>innerHeight*.72&&duel.rage())e.stopPropagation()},true);
const majVue3=()=>{$('bVue3').textContent=vueFps?'Vue : FPS':'Vue : 3e personne'};
const changerVue=()=>{vueFps=!vueFps;try{localStorage.setItem('c3c-vue',vueFps?'fps':'3e')}catch(e){}beep(500,.05,'triangle',.05);majVue3();if(avatar)avatar.fps=vueFps};
// Le décor : une vraie salle de boxe, une grande arène, ou l'ancien décor de nuit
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

// Un seul départ à la fois. Le mode quitte « over » tout de suite : sinon, au deuxième combat, B pendant le décompte ouvrait le menu et le combat démarrait par-dessus.
var departEnCours=false;const play=async()=>{if(departEnCours)return;departEnCours=true;G.mode='calib';try{await jouer()}finally{departEnCours=false;if(G.mode==='calib')G.mode='menu'}};
const jouer=async()=>{document.activeElement?.blur?.();coupes=commande!=='joy';duel.reset();remiseTouches();ignores.length=enAttente.length=0;{await ouvrirCombat3();if(combat3)avatar.libre=false;if(!combat3){screen('menu');$('err').textContent='Le combat 3D n’a pas pu démarrer. Vérifie ta connexion, ou que l’accélération graphique est activée dans Chrome.';return}}if(G.input==='cam'){const p2=preparerCam2();p2.then(()=>{if(G.mode==='menu')seconde?.fermer()});if(seconde&&cam2&&!seconde.active)await Promise.race([p2,sleep(2500)]);if(!(await sePlacer(true))){fermerCombat3();G.mode='menu';seconde?.fermer();screen('menu');return}}else{seconde?.fermer();await countdown('Prêt ?',G.input==='manette'?aideManette():PC?'Coups : A Z E R T et Q S D F G · Esquive : W X B · Garde basse : Espace':'Touche, ou glisse pour crochet et uppercut. Cercle rouge : touche-le pour esquiver',3,700)}mocap.auto=G.input==='cam';cadence_.n=cadence_.ms=cadence_.poses=cadence_.fn=cadence_.fms=0;beep(880,.2,'triangle');screen('none');G.mode='play';debutFilm();if(enEcole&&!enLibre())ecole.commencer(ecoleProg,gaucher,ecoleSeul)};
const chiffres=l=>{$('eC').innerHTML=l.map(([v,un,des])=>`<div><dd>${v}</dd><dt>${v>1?des:un}</dt></div>`).join('')};
const over=()=>{
  const coupee=Object.entries(signaux()||{}).filter(([,s])=>s&&s.coupures>=3).map(([c])=>c);
  if(parties.active)parties.finir({issue:duel.B.issue,score:duel.B.score,touches:duel.B.reussis,bloques:duel.B.bloques,pris:duel.B.pris,esquives:duel.B.esquives,parades:duel.B.parades,contres:duel.B.contres,ms:Math.round(D.duree),signal:signaux(),dessin:cadence_.ms?Math.round(cadence_.n*1000/cadence_.ms):0,niveau:cadence_.niveau}).then(e=>{if(!e||G.mode!=='over')return;if(e.coups)$('eE').textContent=`Partie notée : ${e.coups} coups joués.`;else if(!enEcole)$('eE').textContent=`Partie étudiée : ${e.joues} coup${e.joues>1?'s':''} joué${e.joues>1?'s':''} sur ${e.vifs} geste${e.vifs>1?'s':''} vif${e.vifs>1?'s':''} vu${e.vifs>1?'s':''}${e.perdues>.05?`. Je t’ai perdu de vue ${Math.round(e.perdues*100)} % du temps`:''}.`;if(coupee.length)$('eE').textContent+=` Signal coupé : Joy-Con ${coupee.map(c=>mainDe(c)).join(' et ')}. La caméra a pris le relais. Rapproche-toi du PC ou recharge-la.`;$('bEtude').hidden=false});$('eE').textContent='';
  if(mocap.auto){mocap.auto=false;try{localStorage.setItem('c3c-bras',JSON.stringify(mocap.memoire()))}catch(e){}}
  finFilm();
  G.mode='over';finVue=performance.now();$('eN').hidden=true;const b=duel.B;if(combat3&&G.input==='cam')avatar.libre=true;let r=0;const cle=b.arcade?'c3c-record-arcade':'c3c-record-boxe';try{r=+localStorage.getItem(cle)||0;if(b.score>r&&!enEcole)localStorage.setItem(cle,b.score)}catch(e){}
  beep(880,.3,'triangle');$('eT').textContent=b.score>r&&b.score>0?'Nouveau record':'Bien joué';
  chiffres([]);$('eStyle').textContent='';
  $('eS').textContent=`${b.score} points · record ${Math.max(r,b.score)}`;
  if(b.duel){
    $('eT').textContent={gagne:'Victoire par K.-O.',perdu:'K.-O. Défaite','points+':'Victoire aux points','points-':'Défaite aux points',egalite:'Match nul'}[b.issue]||'Combat arrêté';
    $('eStyle').textContent=(b.style?`Contre ${b.style.nom.toLowerCase()} · `:'')+`round ${b.round}`;
    chiffres(b.arcade?[[b.battus,'adversaire battu','adversaires battus'],[b.meilleure,'meilleure série','meilleure série'],[b.supers,'super coup évité','super coups évités'],[b.parfaits,'K.-O. parfait','K.-O. parfaits']]:[[b.reussis,'coup placé','coups placés'],[b.contres,'contre','contres'],[b.esquives+b.parades,'esquive ou blocage','esquives et blocages'],[b.pris,'coup pris','coups pris']]);if(b.arcade){if(b.issue==='gagne')$('eT').textContent='Champion !';else if(b.issue==='points-')$('eT').textContent='Temps écoulé';$('eStyle').textContent=b.issue==='gagne'?'Les cinq sont au tapis':`Arrêté par ${b.style.nom.replace(/^Le /,'le ').replace(/^L’/,'l’')}`;if(b.issue){$('eN').textContent=noteDe(b);$('eN').dataset.note=noteDe(b);$('eN').hidden=false}}
    $('eV').textContent=PC?'':direVitesse();$('eS').textContent=`${b.score} points · record ${Math.max(r,b.score)}${b.forceMax?` · frappe la plus forte ${b.forceMax.toFixed(1).replace('.',',')} g`:''}`;
  }
  $('bEtude').textContent=enEcole?'Envoyer cet entraînement à étudier':'Envoyer mes parties à étudier';$('bAgain').textContent='Rejouer';
  if(enLibre()){$('eT').textContent='Entraînement terminé';$('eStyle').textContent=G.input==='cam'?'Libre':`Libre · rythme « ${rythmeCoups().nom} »`;chiffres([[b.reussis,'coup placé','coups placés']]);$('eS').textContent=''}
  else if(enEcole){
    ecole.arreter();const r=ecole.resultat();$('eT').textContent=r.essais?'Entraînement terminé':'Entraînement arrêté';$('eStyle').textContent=r.essais?`${r.bons} essai${r.bons>1?'s':''} bien compris sur ${r.essais}${r.signales?` · ${r.signales} signalé${r.signales>1?'s':''} par toi`:''}`:'';
    chiffres([]);$('eC').innerHTML=r.l.slice(0,4).map(x=>`<div><dd>${x.bons}/${x.n}</dd><dt>${x.nom}</dt></div>`).join('');$('eS').textContent=r.rates.length?'En haut : ce que le jeu comprend le moins bien.':'';
    ecoleSeul=r.rates.length?r.rates:null;try{if(r.essais)localStorage.setItem('c3c-ecole',JSON.stringify({prog:ecoleProg,rates:r.rates}))}catch(e){}if(ecoleSeul)$('bAgain').textContent='Refaire les ratés';
  }
  screen('end');
  $('eA').textContent='';if(G.input==='cam')setTimeout(()=>{let n=0;try{n=adaptation.apprendre()}catch(e){console.warn('[apprentissage]',e)}if(n&&G.mode==='over')$('eA').textContent=direAppris(n)},120);
};

/* ---------- clavier (test) ---------- */
const pause=()=>{nav.ecran();$('pauseInfo').textContent='';if(G.mode==='play'){G.mode='pausePC';$('pause').hidden=false}else if(G.mode==='pausePC'){G.mode='play';$('pause').hidden=true}};
addEventListener('keydown',e=>{
  const k=e.key.toLowerCase();
  if(e.target.matches?.('input:not([type=range])')){if(k==='escape')e.target.blur();return}// on écrit : pas de raccourcis
  if(G.mode==='play'&&document.activeElement&&document.activeElement!==document.body)document.activeElement.blur();
  if(e.repeat&&G.mode==='play'&&e.key!=='ArrowDown')return;
  if(enLibre()&&G.mode==='play'&&G.input!=='cam'){const r=/^(Digit|Numpad)[1-4]$/.test(e.code)&&RYTHMES[e.code.slice(-1)-1];if(r){choisirRythme(r.id);e.preventDefault();return}}
  if(G.mode==='play'){const i='azert'.indexOf(k),n='qsdfg'.indexOf(k);if(k.length===1&&(i>=0||n>=0)){if(appuyer(i>=0?-1:1,TYPES[i>=0?i:n])&&enEcole)ecole.joue(i>=0?'G':'D',TYPES[i>=0?i:n]);e.preventDefault();return}if(combat3){if(k===' '||k==='c'){touches_.garde=k===' '?'corps':'tete';e.preventDefault();return}const q={w:'gauche',x:'bas',b:'droite'}[k];if(q){esquiver(q);e.preventDefault();return}}}
  if(k==='f'){$('bFs').click();return}
  if(k==='c'&&combat3){changerVue();return}
  if(k==='v'){$('bVoirCam').click();return}
  if(k==='escape'&&(G.mode==='perso'||G.mode==='anim')){$('bPersoFin').click();return}
  if(k==='escape'||k==='p'){if(G.mode==='play'||G.mode==='pausePC'){pause();e.preventDefault()}else if(k==='escape')reculer();return}
  if(enEcole&&G.mode==='play'&&(k==='enter'||k==='backspace')){if(k==='enter')ecole.signaler();else ecole.refaire();e.preventDefault();return}
  if(k==='enter'&&G.mode==='play'&&combat3&&(duel.B.repos>0||duel.ragePrete())){if(duel.B.repos>0)duel.passer();else duel.rage();e.preventDefault();return}
  if(G.mode!=='play'&&zoneMenu()&&e.target.type!=='range'){const d={ArrowLeft:'gauche',ArrowRight:'droite',ArrowUp:'haut',ArrowDown:'bas'}[e.key];if(d){nav.aller(d);e.preventDefault();return}
    if(k==='enter'&&!(document.activeElement&&zoneMenu().contains(document.activeElement))){nav.agir();e.preventDefault();return}}
  if(G.mode!=='play')return;
  if(e.key.startsWith('Arrow')){fleches.add(e.key);e.preventDefault()}
});
// ce que la manette ou les flèches commandent en ce moment ; rien pendant le combat, où le stick sert à se déplacer
const zoneMenu=()=>!$('pause').hidden?$('pause'):!ov.hidden&&!end.hidden?end:!ov.hidden&&!menu.hidden?$(document.body.dataset.menu):!$('perso').hidden?$('perso'):null;
const reculer=()=>{if(G.mode==='play'&&enEcole){ecole.refaire();return}if(G.mode==='pausePC'){pause();return}if(depart&&depart.attend){depart.annule=true;return}if(G.mode==='over'){$('bMenu').click();return}if(G.mode==='perso'||G.mode==='anim'){$('bPersoFin').click();return}
  if(!ov.hidden&&!menu.hidden&&document.body.dataset.menu!=='mAccueil')$(document.body.dataset.menu).querySelector('.retour').click()};
nav=creerNavigation({zone:zoneMenu,prefere:()=>manette.presente&&manetteSert&&commande!=='manette'?$('cmd-manette'):null,retour:reculer,pause:()=>{if(G.mode==='play'||G.mode==='pausePC')pause();else if(G.mode==='menu'&&!menu.hidden&&!ov.hidden)$('bCam').click();else if(G.mode==='over'&&performance.now()-finVue>1200)$('bAgain').click()},
  valider:()=>{if(G.mode==='play'&&enEcole){ecole.signaler();return true}if(G.mode==='play'&&combat3&&duel.B.repos>0){duel.passer();return true}return G.mode==='play'&&combat3&&duel.rage()},
  bip:n=>beep(n?460:520,.035,'triangle',.035),sentir:()=>{for(const c of['G','D'])if(joy.actif(c))joy.vibrer(c,22,.18)}});
setInterval(()=>{if(zoneMenu()){const[x,y]=manette.menu(),m=!!(x||y);if(m)manetteSert=true;if(joy.actif('G')||joy.actif('D')||manette.presente&&manetteSert)nav.accueillir();const j=joy.joystick();nav.stick(...(Math.hypot(...j)>Math.hypot(x,y)?j:[x,y]))}},33);
/* ---------- manette classique (manette.js) : assis, sans caméra ---------- */
// manetteSert : elle a servi en dernier dans les menus (sinon la souris garde la main)
var manetteSert=false,gardeManette=null,tRepos=0,lancement=false;const esquiveStick=creerEsquiveStick();
const remiseTouches=()=>{Object.assign(touches_,{garde:'garde',quoi:null,t:-1e9,pour:null,gardePour:null});gardeManette=null;esquiveStick.remise()};
// Les deux Joy-Con peuvent remplacer la manette : boutons et sticks seulement. Dans les menus, elles passent par joycon.js, avec leurs propres lettres.
// Une image figée fait arriver leurs mesures en retard : elles ne sont perdues qu'après 20 images sans nouvelles.
let sansPaire=99;const enPaire=()=>commande==='manette'&&!(G.mode==='play'&&G.input==='cam')&&sansPaire<20,paire=creerPaire((ms,f)=>{for(const c of['G','D'])joy.vibrer(c,ms,f)});
var manette=creerManette({
  source:()=>{sansPaire=joy.actif('G')&&joy.actif('D')?0:sansPaire+1;let l=[];try{l=[...navigator.getGamepads?.()||[]]}catch(e){}const p=paire(enPaire()?{tenus:new Set([...joy.tenus('G'),...joy.tenus('D')]),gauche:joy.stick('G'),droit:joy.stick('D')}:null,G.mode==='play');return p?[...l,p]:l},
  surEtat:()=>{manetteSert=manette.presente&&!manette.paire;majJoy();majCommande();
    if(manette.presente){$('chargerEtat').hidden=true;if(manetteSert&&zoneMenu()?.id==='mAccueil')nav.montrer(commande==='manette'?$('bCam'):$('cmd-manette'))}
    else if(G.mode==='play'&&G.input==='manette'){pause();$('pauseInfo').textContent='Manette débranchée. Rebranche-la, puis appuie sur un bouton.'}},
  surBouton:nom=>{
    if(ac&&ac.state==='suspended')ac.resume().catch(()=>{});manetteSert=true;const n=performance.now();
    if(G.mode==='play'){
      if(nom==='menu'){pause();return}if(G.input==='cam')return;G.input='manette';
      // dans le coin : A reprend, mais pas si on tapait encore
      if(combat3&&duel.B.repos>0){if(nom==='A'&&tRepos&&n-tRepos>900)duel.passer();return}
      if(enLibre()&&(nom==='gauche'||nom==='droite')){rythmeSuivant(nom==='gauche'?-1:1);return}
      if(nom==='haut'){if(combat3)duel.rage();return}
      const x=coupDe(nom,manette.tenus);if(x)appuyer(x.cote,x.type);return;
    }
    if(G.mode==='over'&&n-finVue<1200)return;// on tapait encore quand le combat s'est arrêté
    if(nom==='menu'){if(G.mode==='pausePC')pause();else if(zoneMenu()?.id==='mAccueil'){choisirCommande('manette');$('bCam').click()}return}
    if(nom==='A'||nom==='B')nav.bouton(nom);
  }});
const aideManette=()=>manette.paire?'Y X : directs · B A : crochets · Stick droit : esquive · ZL ZR : garde':'X Y : directs · A B : crochets · Stick droit : esquive · LT RT : garde';
const suivreManette=n=>{
  manette.lire();if(G.mode!=='play'||G.input==='cam')return;tRepos=combat3&&duel.B.repos>0?tRepos||n:0;
  if(touches_.gardePour&&duel.B.attaque!==touches_.gardePour){touches_.gardePour=null;touches_.garde='garde'}
  if(!manette.presente)return;if(manette.garde!==gardeManette){gardeManette=manette.garde;touches_.garde=gardeManette||'garde'}
  const e=esquiveStick.image(n,manette.droit);if(!e||!combat3)return;if(manette.droit[0]||manette.droit[1])G.input='manette';
  if(e.debut)esquiver(e.debut,1.2);else if(e.tenue)touches_.t=performance.now();
  // relâché : le corps revient, jamais avant la durée d'une esquive normale
  else if(e.fin&&avatar.acteur&&!duel.B.frappe)avatar.acteur.recevoir({quoi:'esquive',vers:e.fin,duree:Math.max(.02,.42-(performance.now()-touches_.debut)/1000)});
};
$('bReprendre').addEventListener('click',pause);
$('bPause').addEventListener('click',()=>{if(G.mode==='play')pause()});
$('bQuitter').addEventListener('click',()=>{$('pause').hidden=true;over()});

/* ---------- glisser du doigt (test sur téléphone) ---------- */
// chaque doigt a son geste : l'un peut frapper pendant que l'autre touche le cercle
const doigts=new Map();
cv.addEventListener('pointerdown',e=>{doigts.set(e.pointerId,{x:e.clientX,y:e.clientY})});
cv.addEventListener('pointerup',e=>{
  const doigt=doigts.get(e.pointerId);doigts.delete(e.pointerId);if(!doigt||G.mode!=='play')return;
  const dx=e.clientX-doigt.x,dy=e.clientY-doigt.y;
  const cote=(e.clientX-dx)<innerWidth/2?-1:1;appuyer(cote,Math.max(Math.abs(dx),Math.abs(dy))<30?(e.clientY<innerHeight*.5?'direct-tete':'direct-corps'):Math.abs(dx)>Math.abs(dy)?(e.clientY<innerHeight*.5?'crochet-tete':'crochet-corps'):'uppercut');
});
cv.addEventListener('pointercancel',e=>{doigts.delete(e.pointerId)});
const PC=matchMedia('(pointer:fine)').matches;
for(const[b,e]of[['bAide','mAide'],['bReglages','mReglages'],['bAtelier','mAtelier'],['bEnvoi','mEnvoi']])$(b).addEventListener('click',()=>{beep(520,.05,'triangle',.05);sousMenu(e);nav.choix();menu.scrollTop=0});
for(const b of document.querySelectorAll('.retour'))b.addEventListener('click',()=>{beep(420,.05,'triangle',.05);const d=document.body.dataset.menu,de={mAide:'bAide',mReglages:'bReglages',mAtelier:'bAtelier',mEnvoi:'bEnvoi',mEcole:'bCam'}[d];sousMenu(d==='mAtelier'?'mReglages':d==='mEnvoi'?'mAtelier':'mAccueil');nav.montrer($(de))});

/* ---------- caméra + MediaPipe ---------- */
const V=$('cam'),dbg=$('dbg'),dx=dbg.getContext('2d');
let camOn=false,base=null,lost=0,lissage=null,iaPrete=false,derniere=0,derniereImage=-1,imgs=0,fps=0,tFps=0,ref=null,nouvelleImage=false;
// Coups : profil appris par joueur (seulement des nombres, gardés sur cet appareil).
const cleCoups=()=>'c3c-coups5-adulte';
let profilCoups=null;const adaptation=creerAdaptation();
// Le profil réunit les derniers combats, et les séances apprises avant la version 95. Tant qu'il y a peu d'exemples du joueur, la base du jeu complète.
const exemplesProfil=p=>[...(p.seances||[]).flat(),...(p.combats||[]).flat(),...((p.seances||[]).length||(p.combats||[]).length>1?[]:BASE)];
// Le profil est appris en arrière-plan, dès le menu, et seulement s'il a changé : fait au premier geste, il figeait le début du combat.
var texteProfil=null;const apprendreProfil=()=>{preparer(profilCoups,()=>G.mode==='play'?3:7).catch(e=>console.warn('[profil]',e))};
const lireProfil=()=>{let t=null;try{t=localStorage.getItem(cleCoups())}catch(e){}if(t&&t===texteProfil&&profilCoups)return;texteProfil=t;lireTexte(t);apprendreProfil()};
const lireTexte=t=>{profilCoups=null;try{const p=JSON.parse(t);if(p&&p.seances&&p.seances.length)p.ex=exemplesProfil(p);else if(p&&p.combats)return;if(p&&Array.isArray(p.ex)&&p.ex.length)profilCoups=p}catch(e){}};
const coupsVus=[],gestesVus=[];
const mainDe=b=>b==='G'?'gauche':'droite';
// Garde : droitier = pied et main gauches devant, gaucher = l'inverse.
let gaucher=false;try{gaucher=localStorage.getItem('c3c-garde')==='gaucher'}catch(e){}
const majGarde=()=>{$('bGarde').textContent=gaucher?'Garde : gaucher':'Garde : droitier'};
$('bGarde').addEventListener('click',()=>{gaucher=!gaucher;try{localStorage.setItem('c3c-garde',gaucher?'gaucher':'droitier')}catch(e){}majGarde()});majGarde();
// Sensibilité : multiplie la vitesse et l'ampleur minimales d'un coup.
const SENSI={faible:1.3,normale:1,forte:.75};
let sensi='normale';try{const s=localStorage.getItem('c3c-sensi');if(SENSI[s])sensi=s}catch(e){}
const enCombat=()=>G.mode==='play';
const derniersCoups=[];
// Combat filmé : positions du squelette (des nombres, pas d'image) et ce que le moteur a répondu.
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
const aimant=creerAimant();try{const f=localStorage.getItem('c3c-aimant');if(f!=null&&+f>=0&&+f<=1)aimant.force=+f}catch(e){}
const mocap=creerMocap(aimant),stable=creerStable(),aspect=()=>V.videoWidth/Math.max(1,V.videoHeight);
// Essai, décoché au départ : en ouvrant « Moi en 3D », deux poses rapides (poings contre les joues, puis bras tendus) servent de repères
// à la profondeur des bras. Seulement pour le personnage : la reconnaissance des coups et les règles du combat ne changent pas.
var essaiPoses=false,reperesVus=true;if(!DE_COTE)$('bEssaiPoses').hidden=true;else try{essaiPoses=localStorage.getItem('c3c-essai-poses')==='oui';mocap.poses=JSON.parse(localStorage.getItem('c3c-poses'));}catch(e){}
const majPoses=()=>{$('bEssaiPoses').setAttribute('aria-checked',essaiPoses);const b=$('bPoses');b.hidden=!essaiPoses||!mocap.poses||G.mode!=='perso';b.textContent=reperesVus?'Poses : oui':'Poses : non'};
$('bEssaiPoses').addEventListener('click',()=>{essaiPoses=!essaiPoses;beep(500,.05,'triangle',.05);try{localStorage.setItem('c3c-essai-poses',essaiPoses?'oui':'non')}catch(e){}majPoses()});
$('bPoses').addEventListener('click',()=>{reperesVus=!reperesVus;beep(500,.05,'triangle',.05);majPoses()});majPoses();
// Les capteurs des Joy-Con ne servent que si le joueur a choisi « Caméra et Joy-Con » (ou dans « Moi en 3D » et la calibration).
// Sinon coupes vaut vrai du départ d'un jeu jusqu'au menu : leurs mouvements ne comptent pas.
var coupes=false;const sent=c=>!coupes&&joy.fiable(c),poussee=(c,t)=>sent(c)?joy.pic(c,t):null;
const joy=creerJoycons({
  surRapport:(c,t,n)=>{if(seance&&seance.actif)(seance.rapports=seance.rapports||[]).push([Math.round(t-seance.t0),c==='G'?0:1,n])},
  surBouton:nom=>{
    if(G.mode==='play'&&enPaire())return;// utilisées comme une manette : ce bouton passe par manette.js
    if(G.mode==='over'&&performance.now()-finVue<(nom==='stick'?1500:G.input==='manette'?1200:0))return;nav.bouton(nom)},
  surDonnee:(c,t,b)=>{if(coupes)return;mocap.J[c].capteur(t,b);if(enEcole)parties.imu(c,t,b);if(seance&&seance.actif)(seance.imu=seance.imu||[]).push([Math.round(t-seance.t0),c==='G'?0:1,...b])},
  surImpact:(c,x)=>{
    if(coupes)return;
    if(seance&&seance.actif)(seance.impacts=seance.impacts||[]).push([Math.round(x.t-seance.t0),c,+x.force.toFixed(1)]);
    if(film.actif)film.impact(c,x.force);parties.impact(c,x.force);
    if(enCombat()&&!sent(c))return;
    if(enCombat()){if(arbitre.impact(c,x.t,x.force)==='coup'&&x.force>=2.6&&duel.recoit())hesiter(c==='G'?-1:1);const r=duel.impact(c==='G'?-1:1,x.force,{faible:3.8,normale:3.2,forte:2.5}[sensi]);if(r==='parti')joy.vibrer(c,45,.3)}else if(G.mode==='perso')frappes.push({c,t:x.t,force:x.force});
    if(G.mode==='perso'){$('persoForce').textContent=`Main ${mainDe(c)} : ${x.force.toFixed(1)} g`;joy.vibrer(c,70,.45)}
  },
  // manette reconnectée (après une mise en veille, par exemple) : contrôle discret
  surEtat:()=>{majJoy();majCommande();if(['G','D'].some(c=>joy.M[c]&&joy.M[c].pret))setTimeout(()=>verifierSignal(false),300)}
});
const majJoy=()=>{
  const n=c=>joy.M[c]&&joy.M[c].pret,l=['G','D'].filter(n),bat=l.map(c=>joy.M[c].batterie).filter(v=>v!=null);$('joyVal').textContent=l.length===2?'connectées'+(bat.length&&Math.min(...bat)<=25?' · batterie faible':''):l.length?`ajouter la ${n('G')?'droite':'gauche'}`:'connecter';
  $('touchesJoy').hidden=!l.length&&!manette.presente;$('bJoy').setAttribute('aria-pressed',l.length===2);
};
// La Joy-Con sent le coup (la main, le moment) ; l'image dit seulement lequel. Un coup que l'image seule jugeait trop
// peu net est donc compté si la manette l'a senti au même moment.
const frappes=[],gestesRecents=[],dernierCoup={G:null,D:null};
const coupVu=x=>{dernierCoup[x.bras]={t:x.g[0].t,aide:!!x.aide};coupsVus.push(x);if(G.mode==='perso')montrerCoup(x);noterVu(x,x.type,x.aide?'senti par la Joy-Con':null);if(!enCombat())retenir(`${NOMS[x.type]}, ${mainDe(x.bras)}`,true);};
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
const attente=creerAttente(),retour=creerRetour();
// Un coup vient d'être joué : tout ce qui suit les coups le note.
const noterJoue=x=>{const n=performance.now();jouesPar[x.bras]=n;retour.joue(x);attente.parti(x,n);departs.joue(x.bras,n);arbitre.joue(x.bras,x.g[0].t);if(enEcole)ecole.joue(x.bras,x.type||x.proche,x.v)};
// Le coup d'avant (atelier) : x est sûr, et l'autre main a lancé juste avant un direct discret, refusé seul. On le joue, et x attend son tour.
const repecher=(x,marge,k)=>{
  if(suiteVoulue==='vite'||!triVoulu||x.apres||x.pic<4.6*k||x.net<marge)return false;const o=attente.faible(x);if(!o||!duel.geste(o.bras==='G'?-1:1,{...o,type:o.proche,avance:.9},-9,1,null,true))return false;
  const [a,b]=AVANT.ecart,now=performance.now();noterJoue(o);parties.differe(o);retenir(`${NOMS[o.proche]} (${mainDe(o.bras)})`,true);if(!x.garde){traits(x);x.garde=true}x.apres=true;attente.ranger(x,now,{marge,k,ouv:ouvertureDe(x)},now+Math.min(b,Math.max(a,x.g[0].t-o.g[0].t)));return true};
const autreBouge=x=>performance.now()-(jouesPar[x.bras==='G'?'D':'G']||-1e9)<TRI.autre&&x.net<TRI.sur;
const frapper=(x,marge,m)=>{if(triVoulu&&!sent(x.bras))retour.dedans(x);const pic=poussee(x.bras,x.g[0].t-450);if(triVoulu&&autreVoulue&&pic==null&&autreBouge(x))return null;if((pic==null||triVoulu&&retour.memePoussee(x.bras,t=>poussee(x.bras,t)||0))&&retour.suite(x,triVoulu&&pic==null))return null;if(pic==null&&repecher(x,marge-(x.reparti?TRI.second:0),m))return null;const n=duel.geste(x.bras==='G'?-1:1,x.garde?x:traits(x),marge-(x.reparti?TRI.second:0),m,pic);if(n)noterJoue(x);return n};
// Le tri (atelier) garde un instant un geste douteux, sans Joy-Con dans cette main ; les mesures du bras sont prises tout de suite.
const patienter=(x,marge,k,ouv)=>{if(!triVoulu||sent(x.bras))return false;attente.voir(x);const second=!retour.suite(x,true)&&x.reparti;if(!second&&attente.accompagne(x))return true;const now=performance.now(),libre=attente.libreA(x),dt=attente.douteux(x,second),apres=Math.max(libre,suiteVoulue==='rythme'?attente.quand(x):0);if(!dt&&apres<=now||x.net<marge-.25-(second?TRI.second:0))return false;traits(x);x.garde=true;attente.ranger(x,now,{marge,k,ouv},dt?Math.max(apres,now+TRI.doute):apres);return true};
// Avec une Joy-Con dans cette main, c'est elle qui décide (arbitre.js) ; l'image donne le nom. Sans elle, l'image décide seule.
// Un geste vif qui n'a donné aucun coup : on attend un peu (la Joy-Con ou la suite du geste peuvent encore le compter), puis on dit pourquoi.
const ignores=[],enAttente=[],jouesPar={G:-1e9,D:-1e9};
const noterIgnore=(x,now)=>{
  if(!enLibre()||!(x.type||x.raison)||x.pic<4||x.etendue<.5)return;
  const txt=x.raison||(sent(x.bras)?'la Joy-Con n’a pas senti de frappe':x.pic<4.6?'trop lent':performance.now()-Math.max(jouesPar.G,jouesPar.D)<500?'en même temps qu’un autre coup':'pas assez net');
  // le même geste a souvent deux pics de vitesse : une seule ligne
  const d=enAttente.at(-1);if(d&&d.bras===x.bras&&x.g[0].t-d.t0<600)d.txt=txt;else enAttente.push({t:now,t0:x.g[0].t,bras:x.bras,txt});
};
const suivreIgnores=now=>{while(enAttente.length&&now-enAttente[0].t>700){const x=enAttente.shift();if(jouesPar[x.bras]>x.t0-600)continue;ignores.unshift(x);ignores.length=Math.min(3,ignores.length)}while(ignores.length&&now-ignores[ignores.length-1].t>7000)ignores.pop()};
const arbitre=creerArbitre(undefined,x=>{if(triVoulu){retour.dedans(x);retour.hauteur(x)}}),sansImage={pic:7,net:0,etendue:1,ampleur:0,avance:1,gain:0,autre:0,bouge:0};
const jouerSur=p=>{const cote=p.bras==='G'?-1:1,type=p.type||'direct-tete';if(!duel.recoit())return'fini';if(!duel.pret(cote,type))return null;
  const x=p.x?traits(p.x):sansImage,n=duel.geste(cote,{...x,type,avance:Math.max(x.avance||0,.9),doute:p.doute,lance:!!avatar.acteur&&avatar.acteur.hesite===(cote<0?'D':'G')},-9,1,Math.max(p.force,poussee(p.bras,p.t-50)||0),true);if(n){jouesPar[p.bras]=performance.now();if(p.x){retour.joue(p.x);const ouv=ouvertureDe(p.x);if(ouv)adaptation.ajouter(p.x.v,ouv,.4)}parties.decide(p,type);if(enEcole)ecole.joue(p.bras,type,p.x&&p.x.v);retenir(`${NOMS[type]} (${mainDe(p.bras)})`,true)}return n};
// Le départ commun d'un coup pas encore nommé (acteur.js). La moitié vient de l'image, l'autre reste ouverte aux trois familles.
const DEPART={'direct-tete':.4,'crochet-tete':.35,uppercut:.25};
const pencherVers=x=>{const o={};for(const t in DEPART)o[t]=DEPART[t]*.5;const n=x.type||x.proche;o[n]=(o[n]||0)+.5;return o};
function hesiter(cote){return!!(avatar.acteur&&G.input==='cam'&&avatar.acteur.recevoir({quoi:'depart',cote,poids:DEPART,sur:1,ferme:true}))}
// Sans Joy-Con dans cette main : l'image devine le départ, le personnage l'accompagne
const departs=creerDepart(),accompagner=(now,P)=>{
  const o=departs.image(now,P,aspect()),A=avatar.acteur;if(!o||!A)return;
  for(const c of o.G>o.D?['G','D']:['D','G'])if(!sent(c))A.recevoir({quoi:'depart',cote:c==='G'?-1:1,poids:DEPART,sur:duel.recoit()?o[c]:0,ferme:false});
};
const arbitrer=now=>{
  for(const q of arbitre.corrections())if(!arbitre.renommer(q.bras,q.type)&&duel.renommer(q.bras==='G'?-1:1,q.type)){if(enEcole)ecole.renomme(q.bras,q.type,q.x.v);retenir(`${NOMS[q.type]} (${mainDe(q.bras)})`,true)}
  for(const p of arbitre.decider(now,c=>poussee(c,now-60)??0)){p.doute=!p.sur;arbitre.ranger(p,now)}
  // tant que le nom n'est pas sûr, le départ commun penche vers ce que l'image croit voir
  if(avatar.acteur&&avatar.acteur.hesite){const c=avatar.acteur.hesite==='G'?'D':'G',x=arbitre.vu(c);if(x)avatar.acteur.recevoir({quoi:'depart',cote:c==='G'?-1:1,poids:pencherVers(x),sur:1,ferme:true})}
};
const gestesVite=[],coupsVite=creerCoups({profil:()=>profilCoups,meneur:()=>gaucher?'D':'G',vite:true,surCoup:()=>{},surGeste:x=>gestesVite.push(x)});
const coups=creerCoups({profil:()=>profilCoups,sensibilite:()=>SENSI[sensi],meneur:()=>gaucher?'D':'G',
  surGeste:x=>gestesVus.push(x),
  surCoup:x=>{const a=dernierCoup[x.bras];if(a&&a.aide&&Math.abs(x.g[0].t-a.t)<450)return;coupVu(x)},
  surRejet:x=>{noterVu(x,null,x.raison);if(!enCombat())retenir(`Ignoré (${mainDe(x.bras)}) : ${x.raison}`,false);}});
let dernierePose=null,avatar=null;
// Accroupi : il faut un geste franc pour y entrer, et se relever nettement pour en sortir. Valeurs en hauteurs de torse.
const BAS=.36,FIN_BAS=.18;let enBas=false,tEtat=0;
const rvfc='requestVideoFrameCallback' in HTMLVideoElement.prototype;
let tImage=0;const surImage=(n,m)=>{const a=performance.now(),k=m&&m.captureTime;tImage=k>0&&k<=a&&a-k<400?k:a;nouvelleImage=true;V.requestVideoFrameCallback(surImage)};

const lisser=(p,dt=.033)=>{const h=p.hanches;if(!lissage){lissage={ex:p.epaules.x,ey:p.epaules.y,el:p.epaules.l,hy:h?h.y:null};return lissage}const a=1-Math.pow(.2,Math.min(3,dt/.033));lissage.ex+=(p.epaules.x-lissage.ex)*a;lissage.ey+=(p.epaules.y-lissage.ey)*a;lissage.el+=(p.epaules.l-lissage.el)*a;lissage.hy=h?(lissage.hy==null?h.y:lissage.hy+(h.y-lissage.hy)*a):null;return lissage};

const OS=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]];
// Image de la caméra derrière le squelette (en miroir), seulement à l'écran : rien n'est enregistré ni envoyé.
// La vignette, en haut à droite : l'image avec le squelette, le squelette seul, ou rien.
const VIGNETTES=[['image','image et squelette'],['squelette','squelette seul'],['non','cachée']];let vignette='image';try{const v=localStorage.getItem('c3c-vignette');vignette=VIGNETTES.some(x=>x[0]===v)?v:localStorage.getItem('c3c-voircam')==='non'?'non':'image'}catch(e){}
const fondCamera=(x,k)=>{
  // téléphone debout : la caméra filme en hauteur, sa vignette aussi
  if(k===dbg&&V.videoWidth){const h=Math.round(k.width*V.videoHeight/V.videoWidth);if(Math.abs(k.height-h)>2)k.height=h}
  x.fillStyle='#1B2A41';x.fillRect(0,0,k.width,k.height);
  if(k===dbg&&vignette!=='image'||!camOn||V.readyState<2)return;
  x.save();x.translate(k.width,0);x.scale(-1,1);x.drawImage(V,0,0,k.width,k.height);x.restore();
  x.fillStyle='rgba(27,42,65,.25)';x.fillRect(0,0,k.width,k.height);
};
const majVoirCam=()=>{dbg.hidden=vignette==='non';$('bVoirCam').textContent='Vignette caméra : '+VIGNETTES.find(x=>x[0]===vignette)[1]};
$('bVoirCam').addEventListener('click',()=>{vignette=VIGNETTES[(VIGNETTES.findIndex(x=>x[0]===vignette)+1)%VIGNETTES.length][0];try{localStorage.setItem('c3c-vignette',vignette)}catch(e){}majVoirCam()});majVoirCam();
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
// en arcade, la bonne main suffit : le coup joué n'est pas forcément celui demandé, donc rien à apprendre
const ouvertureDe=x=>{const o=duel.B.arcade?null:duel.B.ouverture;return o&&o.t>.15&&o.cote===(x.bras==='G'?-1:1)?o.type:null};
// « Entraîner l'IA » : à quel point le visage est caché (par un poing tout devant, par exemple). Un seul nombre par image est gardé :
// l'écart entre la zone du visage et ce qu'elle montre d'habitude. L'image elle-même n'est jamais enregistrée.
const mk=document.createElement('canvas');mk.width=mk.height=12;const mx=mk.getContext('2d',{willReadFrequently:true});let visage=null;
const mesurerMasque=(now,p)=>{
  if(!p||V.readyState<2||!V.videoWidth)return;const L=V.videoWidth,h=V.videoHeight,e=p.epaules,l=Math.hypot((p.points[11].x-p.points[12].x)*L,(p.points[11].y-p.points[12].y)*h),r=l*.38,x=(1-e.x)*L,y=e.y*h-l*.55;if(!(r>6))return;
  mx.fillStyle='#000';mx.fillRect(0,0,12,12);mx.drawImage(V,x-r,y-r,2*r,2*r,0,0,12,12);const d=mx.getImageData(0,0,12,12).data;if(!visage)visage=Float32Array.from(d);
  let s=0;for(let i=0;i<d.length;i++)if(i%4<3)s+=Math.abs(d[i]-visage[i]);s/=432;if(s<40)for(let i=0;i<d.length;i++)visage[i]+=(d[i]-visage[i])*.04;parties.masque(now,Math.round(s));
};
const traiter=(p,now)=>{
  posesVues++;if(G.mode==='play'){parties.image(now,p);if(parties.complet&&PC)mesurerMasque(now,p)}
  const dtc=Math.min(.5,Math.max(.012,(now-derniere)/1000));derniere=now;imgs++;const reel=performance.now();if(reel-tFps>1000){fps=Math.round(imgs*1000/(reel-tFps));if(D.MOBILE&&G.mode==='play')ecartImages=fps<14?46:fps>18?30:ecartImages;imgs=0;tFps=reel;surveiller()}
  if(G.mode==='optim')return;if(p&&G.mode==='play')cadence_.poses++;
  avancees.G=avancees.D=null;
  let pts=p&&p.points;
  mocap.poseOn=essaiPoses&&reperesVus&&(G.mode==='perso'||G.mode==='over');
  if(p){pts=stable.image(now,p.points,aspect());const r=mocap.image(now,pts,aspect(),sent);for(const c of ['G','D'])avancees[c]=Math.max(0,r[c].av);if(calPose)for(const c of ['G','D'])if(sent(c))mocap.J[c].pose(now,mocap.vue(pts,aspect(),c))}
  if(p&&combat3){const g=pts[11],d=pts[12],l=Math.hypot((g.x-d.x)*aspect(),g.y-d.y),a=hauteurs.length?hauteurs[hauteurs.length-1][2]:l;hauteurs.push([now,(g.y+d.y)/2,Math.max(l,a*.997)]);while(now-hauteurs[0][0]>450)hauteurs.shift()}
  if(p&&combat3)for(const c of['G','D']){const r=mocap.res[c],l=lances[c];if(r&&r.h){const L=mocap.longueurs&&mocap.longueurs[c]||[1,.9],n=v=>v[2]/(Math.hypot(...v)||1);const w=pts[c==='G'?15:16],u=hauteurs[hauteurs.length-1][2]||.2,x=(w.x-(pts[11].x+pts[12].x)/2)*aspect()/u,y=(w.y-(pts[11].y+pts[12].y)/2)/u;l.push([now,(L[0]*n(r.h)+L[1]*n(r.a))/(L[0]+L[1]),x,y]);if(avatar&&avatar.acteur){const t=avatar.acteur.tendu||(avatar.acteur.tendu={});t[c==='G'?'D':'G']={a:avancees[c]||0,y}}}while(l.length&&now-l[0][0]>450)l.shift()}
  // après les mesures des coups : leurs seuils ont été réglés avec une seule caméra, la deuxième n'améliore que le personnage
  if(p)fusionner(now,p,pts);
  if(p&&combat3)defense.image(performance.now(),pts,aspect(),!!duel.B.frappe||duel.B.t-Math.max(duel.B.der[-1],duel.B.der[1])<.25);
  dernierePose=p;if(G.mode==='perso')peindreCorps(pcx,pcam);else dessinerSquelette(p);
  $('etat').textContent=`IA : ${D.mode||'…'} · caméra : ${V.videoWidth}×${V.videoHeight} · corps : ${p?'vu':'pas vu'} · ${fps} img/s · ${Math.round(D.duree)} ms`;
  if(!p){lissage=null;if(base&&G.mode==='play'){lost+=1/30;if(lost>1){G.mode='pause';say('Je ne te vois plus','Reviens devant l’écran : épaules et tête visibles')}}return}
  lost=0;
  if(G.mode==='pause'){G.mode='play';screen('none')}
  const s=lisser(p,dtc);
  const combat=G.mode==='play',perso=G.mode==='perso';
  if((G.mode==='perso'||combat3)&&avatar){avatar.calme=G.mode==='perso'||avatar.libre;avatar.mains=avatar.calme?{G:sent('G')?mocap.J.G.vivacite():0,D:sent('D')?mocap.J.D.vivacite():0}:null;avatar.mocap=mocap.res;avatar.elan=aimant.force;for(const c of ['G','D'])avatar.orient[c]=sent(c)&&mocap.J[c].pret?u=>mocap.J[c].orienter(u):null;if(G.mode==='perso')etatPerso()}
  if((G.mode==='perso'||combat3)&&avatar)avatar.poser({...p,points:pts},V.videoWidth/Math.max(1,V.videoHeight),avancees,base,dtc);
  if(seance)noterImage(now,p);
  if(base&&ref&&!perso&&!combat){ref.ey=s.ey;enBas=false;tEtat=0}
  if(!base||!ref||(!perso&&!combat))return;
  const torse=base.torse*Math.min(2.5,Math.max(.4,s.el/base.el)),accroupi=(s.ey-ref.ey)/torse>(enBas?FIN_BAS:BAS);
  tEtat=accroupi&&enBas?tEtat+dtc:0;enBas=accroupi;
  if(!accroupi||tEtat>2.5)ref.ey+=(s.ey-ref.ey)*Math.min(1,dtc/1.2);// après 2,5 s, la hauteur se recale pour ne pas rester bloqué
  const P_=p.points;coupsVus.length=0;gestesVus.length=0;
  // en arcade, rage pleine : les deux poings levés la lancent, et ce geste ne compte pas comme un coup
  const levent=combat&&(duel.ragePrete()||enEcole&&ecole.ecoute)?levee.image(now,P_,aspect()):(levee.remise(),false);if(levent){if(enEcole)ecole.signaler();else duel.rage();arbitre.remise()}
  if(combat&&duel.B.sol)duel.effort(effort.image(now,P_,aspect()));else effort.remise();
  // un geste douteux gardé par le tri : son délai est passé, on le juge comme les autres
  if(combat)attente.servir(performance.now(),(x,q,autre)=>{retour.hauteur(x);const n=!autre&&frapper(x,q.marge,q.k);if(n){attente.joue(x.bras,performance.now());parties.differe(x);if(q.ouv)adaptation.ajouter(x.v,q.ouv,.4);retenir(`${NOMS[x.proche]} (${mainDe(x.bras)})`,true)}else if(!x.vite)noterIgnore(x,now)});else attente.remise();
  if(combat){suivreRelais();accompagner(now,P_);gestesVite.length=0;coupsVite.image(now,P_,aspect());retour.image(now,P_,aspect());for(const x of gestesVite){x.vite=true;const ouv=ouvertureDe(x),aelle=(sent(x.bras)||arbitre.vu(x.bras))&&arbitre.geste(x,performance.now()),n=!aelle&&!patienter(x,-.4,1,ouv)&&x.net>=-.4-(x.reparti?TRI.second:0)&&frapper(x,-.4,1);parties.geste(x,true,!!n,ouv);if(n){if(ouv)adaptation.ajouter(x.v,ouv,.4);retenir(`${NOMS[x.proche]} (${mainDe(x.bras)})`,true)}}}
  coups.image(now,P_,V.videoWidth/Math.max(1,V.videoHeight));if(!combat)jugerFrappes(now);
  for(const x of gestesVus)if(x.pic>=5&&x.etendue>=.7&&(x.type||x.net>=-.35))aimant.annoncer(x.bras,x.type||x.proche,now);
  if(combat){for(const x of gestesVus){
    // sans profil appris, le jeu devine mal les coups : on est alors plus tolérant
    const ouv=ouvertureDe(x),marge={faible:-.4,normale:-.7,forte:-.9}[sensi],k={faible:1.25,normale:1,forte:.8}[sensi],aelle=(sent(x.bras)||arbitre.vu(x.bras))&&arbitre.geste(x,performance.now()),garde=!aelle&&patienter(x,marge,k,ouv),n=!garde&&!aelle&&frapper(x,marge,k);
    parties.geste(x,false,!!n,ouv);if(n&&ouv)adaptation.ajouter(x.v,ouv,.4);
    if(n)retenir(`${n} (${mainDe(x.bras)})`,true);else if(!garde&&!x.apres){noterIgnore(x,now);if(x.pic>6)retenir(`Ignoré (${mainDe(x.bras)})`,false)}}suivreIgnores(now)}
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
  base={ex,ey,torse:h.length>l.length/2?Math.max(.06,milieu(h)):Math.max(.06,el*1.3),el};ref={ex,ey};enBas=false;tEtat=0;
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
  const moi=depart={attend:true,annule:false},titre='En garde !',aide='Poings levés devant ton visage';
  G.mode='calib';base=null;ref=null;if(avatar)majMesures();
  try{
    say(titre,aide);
    for(;;){
      // on attend de bien voir le joueur
      let vu=0,t0=performance.now();while(vu<5){await sleep(50);if(moi.annule)return false;vu=lissage?vu+1:0;if(performance.now()-t0>2500)say('Je ne te vois pas','Recule : ta tête et tes épaules doivent être dans l’image')}
      const l=[];let perdu=0;
      for(let i=3;i>0&&perdu<8;i--){say(String(i),titre+' '+aide);beep(440,.08,'triangle');for(let k=0;k<14&&perdu<8;k++){await sleep(50);if(moi.annule)return false;if(lissage){perdu=0;if(i<3)l.push({...lissage})}else perdu++}}
      if(perdu>=8||l.length<8)continue;
      memoriserPlace(l);for(const c of['G','D'])if(sent(c))mocap.J[c].figer();return true;
    }
  }finally{moi.attend=false}
};
const calibrer=async()=>{
  if(!reglage)await optimiser();
  G.mode='calib';base=null;ref=null;
  // On se calibre dans sa vraie garde, de trois quarts.
  const manettes=['G','D'].filter(c=>sent(c)),jc=manettes.length>0;for(const c of ['G','D'])mocap.J[c].recommencer();
  // Bras tendus devant : l'avancée maximale, et une position connue pour chaque Joy-Con.
  await prendrePose('Tends les deux bras devant toi',jc?'Vers la caméra, bras bien tendus, Joy-Con bien droites, à la verticale':'Vers la caméra, bras bien tendus, poings fermés',jc?'Reste bras tendus, Joy-Con à la verticale':'Reste bras tendus');
  if(jc){await verifierManettes(manettes);say('Parfait, ne bouge plus','Je mesure tes bras tendus');await sleep(500)}
  mocap.noter();calPose=jc;await sleep(1500);calPose=false;mocap.fixer('tendu');if(avatar)majMesures();beep(660,.1,'triangle');say('C’est bon','Relâche les bras');await sleep(1600);
  say('Mets-toi en garde',`De trois quarts, pied ${gaucher?'droit':'gauche'} devant, poings levés, à 2 ou 3 mètres.`);
  let vu=0;for(let i=0;i<60&&vu<20;i++){await sleep(50);if(lissage)vu++;else vu=0}
  if(vu<20){say('Je ne te vois pas','Recule un peu : tes épaules et ta tête doivent être bien visibles');await sleep(2500);return calibrer()}
  await prendrePose('Mets-toi en garde',`De trois quarts, pied ${gaucher?'droit':'gauche'} devant, poings levés`,'Garde la position');
  let n=0,x=0,ey=0,hy=0;
  let el=0,nh=0;
  mocap.noter();calPose=jc;
  for(let i=0;i<35;i++){await sleep(40);if(lissage){x+=lissage.ex;ey+=lissage.ey;el+=lissage.el;if(lissage.hy!=null){hy+=lissage.hy;nh++}n++}}
  calPose=false;mocap.fixer('garde');
    const rate=[];for(const c of manettes){if(!mocap.J[c].conclure())rate.push(c);mocap.J[c].figer()}
    if(rate.length){say('Joy-Con mal reçue',`Main ${rate.map(mainDe).join(' et ')} : pas assez de mesures. L’image prend le relais pour cette main.`);await sleep(3500)}
  if(n<10)return calibrer();
  // Hauteur du torse : épaules → hanches si les hanches sont vues, sinon estimée avec la largeur des épaules.
  const torse=nh>n/2?Math.max(.06,hy/nh-ey/n):Math.max(.06,el/n*1.3);
  base={ex:x/n,ey:ey/n,torse,el:el/n};ref={ex:base.ex,ey:base.ey};enBas=false;tEtat=0;
};

let promIA=null;const chargerDetection=()=>promIA||(promIA=D.chargerIA().then(()=>{iaPrete=true}).catch(e=>{promIA=null;throw e}));
// Pendant que le joueur est au menu, le jeu charge déjà la détection (si la caméra est autorisée) et le ring : « Jouer » démarre alors tout de suite.
setTimeout(async()=>{if(G.mode!=='menu')return;try{const p=await navigator.permissions.query({name:'camera'});if(p.state==='granted'&&(reglage||D.MOBILE))await chargerDetection()}catch(e){}if(G.mode==='menu'&&!avatar)creerLe3D().catch(()=>{})},900);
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
const paysage=async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen()}catch(e){}try{await window.screen.orientation?.lock?.('portrait')}catch(e){}};

// « Jouer » : le jeu et la commande choisis à l'accueil. entree force une autre commande (le clavier, depuis l'atelier).
const dire=t=>{const e=$('chargerEtat');e.hidden=!t;e.textContent=t||''};
const jouerAvec=async(entree=null)=>{
  if(lancement)return;beep(600,.05);
  if(jeuChoisi==='entrainement'&&facon==='guide'&&!entree){montrerEcole();sousMenu('mEcole');nav.choix();return}
  const e=entree||(commande==='joy'?'cam':commande);
  if(e==='manette'&&!manette.presente){dire(MANQUE.manette);return}
  if(!entree&&commande==='joy'&&!joy.actif('G')&&!joy.actif('D')){dire(MANQUE.joy);return}
  if(jeuChoisi==='entrainement'){lancerEcole('libre',null,e);return}
  if(e!=='manette')paysage();if(e==='cam'&&!(await demarrerCamera()))return;
  lancement=true;G.input=e;garderEcranAllume();try{await play()}finally{lancement=false}
};
$('bCam').addEventListener('click',()=>jouerAvec());
$('bKey').addEventListener('click',()=>jouerAvec('key'));
$('bAgain').addEventListener('click',()=>play());
$('bRecal').addEventListener('click',async()=>{beep(600,.05);if(!(await demarrerCamera()))return;if(!(await preparerAvatar()))return;G.input='cam';await calibrer();try{localStorage.setItem('c3c-bras',JSON.stringify(mocap.memoire()))}catch(e){}G.mode='menu';screen('menu');$('chargerEtat').hidden=false;$('chargerEtat').textContent='Calibration enregistrée.'});
$('bMenu').addEventListener('click',()=>{G.mode='menu';seconde?.fermer();screen('menu');if(enEcole)quitterEcole()});
// « Entraîner l'IA » : on prend la place du combat, puis on rend au joueur le jeu qu'il avait choisi
const quitterEcole=()=>{enEcole=false;ecole.arreter();enArcade=true;document.body.dataset.arcade='oui';if(ecoleProg!=='libre'){sousMenu('mEcole');montrerEcole()}};
const montrerEcole=()=>{let r=null;try{r=JSON.parse(localStorage.getItem('c3c-ecole'))}catch(e){}const n=r&&r.rates?r.rates.length:0;$('bEcoleRates').hidden=!n;if(n)$('bEcoleRates').querySelector('small').textContent=`${n} ${r.prog==='combos'?'enchaînement':'coup'}${n>1?'s':''} à revoir`;return r};
// entree : 'cam' (toujours pour le guidé), ou 'manette' / 'key' pour l'entraînement libre
const lancerEcole=async(prog,seul=null,entree='cam')=>{
  if(lancement)return;beep(600,.05);if(entree!=='manette')paysage();if(entree==='cam'&&!(await demarrerCamera()))return;ecoleProg=prog;ecoleSeul=seul;enEcole=true;enArcade=false;document.body.dataset.arcade='non';
  G.input=entree;garderEcranAllume();lancement=true;try{await play()}finally{lancement=false}if(G.mode==='menu')quitterEcole();
};
$('bEcoleCoups').addEventListener('click',()=>lancerEcole('coups'));$('bEcoleCombos').addEventListener('click',()=>lancerEcole('combos'));$('bEcoleRates').addEventListener('click',()=>{const r=montrerEcole();if(r&&r.rates.length)lancerEcole(r.prog,r.rates)});
$('bFs').addEventListener('click',async()=>{try{document.fullscreenElement?await document.exitFullscreen():await document.documentElement.requestFullscreen()}catch(e){}});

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
  try{const r=await fetch('./sw.js?verif='+Date.now(),{cache:'no-store'});if(!r.ok)return;const v=+(/VERSION = 'v([\d.]+)'/.exec(await r.text())||[])[1];
    if(v>MOI&&sessionStorage.getItem('c3c-maj')!==String(v)&&G.mode==='menu'&&!menu.hidden){sessionStorage.setItem('c3c-maj',String(v));$('bMaj').click()}}catch(e){}
};
setTimeout(chercherMaj,2500);setInterval(chercherMaj,45000);addEventListener('visibilitychange',()=>setTimeout(chercherMaj,400));

/* ---------- IA rapide (GPU) ou sûre (CPU) ---------- */
const majBoutonIA=()=>{const b=$('bIA').querySelector('b'),t=D.mode==='CPU'?'IA : sûre (processeur)':'IA : rapide (carte graphique)';if(b.textContent!==t)b.textContent=t};
$('bIA').addEventListener('click',async()=>{const m=D.mode==='CPU'?'GPU':'CPU';$('bIA').querySelector('b').textContent='Changement…';try{await D.changerMode(m)}catch(e){}majBoutonIA()});
setInterval(()=>{if(D.mode)majBoutonIA()},1000);

/* ---------- le profil du joueur ---------- */
const direAppris=n=>{const b=adaptation.bilan,p=v=>Math.round(v*100);return`J’ai appris ${n} de tes coups (${adaptation.total} en tout).`+(!profilCoups&&b&&b.W&&b.apres>b.avant+.02?` Je te reconnais mieux : ${p(b.avant)} % → ${p(b.apres)} %.`:'')};
const nbSeances=()=>profilCoups?(profilCoups.seances||[0]).length:0;
const majJoueur=()=>{majFilm();lireProfil();majSensi()};
const majSensi=()=>{for(const b of document.querySelectorAll('.bSensi'))b.textContent='Sensibilité : '+sensi};
for(const b of document.querySelectorAll('.bSensi'))b.addEventListener('click',()=>{const n=Object.keys(SENSI);sensi=n[(n.indexOf(sensi)+1)%n.length];try{localStorage.setItem('c3c-sensi',sensi)}catch(e){}majSensi()});
majJoueur();majEnvoi();

const peindreCorps=(lx,lc)=>{peindrePose(lx,lc,dernierePose)};
const peindrePose=(lx,lc,p)=>{
  fondCamera(lx,lc);
  if(!p)return;
  lx.strokeStyle='#7BC950';lx.lineWidth=6;lx.lineCap='round';
  for(const [a,b] of OS){const A=p.points[a],B=p.points[b];if(A.v<.4||B.v<.4)continue;lx.beginPath();lx.moveTo(A.x*lc.width,A.y*lc.height);lx.lineTo(B.x*lc.width,B.y*lc.height);lx.stroke()}
  if(avancees.G!=null)dessinerAvancee(lx,lc,p);
  else for(const i of [15,16]){const w=p.points[i];if(w.v<.5)continue;lx.fillStyle=i===15?'#2EC4B6':'#F08A5D';lx.beginPath();lx.arc(w.x*lc.width,w.y*lc.height,12,0,7);lx.fill()}
  lx.fillStyle='#FFD23F';lx.beginPath();lx.arc(p.nez.x*lc.width,p.nez.y*lc.height,12,0,7);lx.fill();
  if(ref){lx.strokeStyle='rgba(255,255,255,.5)';lx.lineWidth=2;lx.setLineDash([8,8]);lx.beginPath();lx.moveTo(ref.ex*lc.width,0);lx.lineTo(ref.ex*lc.width,lc.height);lx.stroke();lx.beginPath();lx.moveTo(0,ref.ey*lc.height);lx.lineTo(lc.width,ref.ey*lc.height);lx.stroke();lx.setLineDash([])}
};
/* ---------- choix du jeu ---------- */
// L'arcade ou l'entraînement (libre ou guidé), puis avec quoi on joue. Le jeu retient tout. Première fois : la caméra seule.
const garder=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const COMMANDES={cam:'Ton corps devant la caméra.',joy:'La caméra, et une Joy-Con dans chaque main : elles sentent la force et le moment du coup.',manette:'Assis, sans caméra : une manette Xbox, ou les deux Joy-Con avec leurs boutons et leurs sticks.',key:'Sans caméra : touche l’écran pour frapper, le cercle pour esquiver.'};
const MANQUE={manette:'Aucune manette trouvée. Branche une manette Xbox et appuie sur un de ses boutons, ou connecte les deux Joy-Con.',joy:'Aucune Joy-Con connectée. Clique sur la ligne « Joy-Con », ou choisis « Caméra ».'};
var facon='libre',commande='cam';
try{if(localStorage.getItem('c3c-facon')==='guide')facon='guide';const v=localStorage.getItem('c3c-commande');if(v==='cam'||(PC?v==='joy'&&joyconPossible()||v==='manette':v==='key'))commande=v}catch(e){}
function majCommande(){
  const guide=jeuChoisi==='entrainement'&&facon==='guide',l=PC?joyconPossible()?['cam','joy','manette']:['cam','manette']:['cam','key'];
  for(const k in COMMANDES){const b=$('cmd-'+k);b.hidden=!l.includes(k);b.setAttribute('aria-pressed',k===commande)}
  $('commandes').hidden=guide&&commande!=='joy'&&!PC;
  $('cmdAide').textContent=guide&&(commande==='manette'||commande==='key')?'Le mode guidé se joue toujours devant la caméra.':commande==='manette'&&manette.presente?manette.paire?'Joy-Con prêtes. Seuls leurs boutons et leurs sticks comptent.':'Manette prête.':COMMANDES[commande];
  const j=$('bJoy');if(j)j.hidden=!PC||commande!=='joy'&&commande!=='manette';
}
const choisirCommande=k=>{commande=k;garder('c3c-commande',k);dire('');majCommande()};
for(const k in COMMANDES)$('cmd-'+k).addEventListener('click',()=>{beep(520,.05,'triangle');choisirCommande(k);if(manetteSert)nav.montrer($('bCam'))});
const choisir=(m,f=facon)=>{
  jeuChoisi=m;facon=f;garder('c3c-jeu',m);garder('c3c-facon',f);
  for(const x of['arcade','entrainement'])$('jeu-'+x).setAttribute('aria-pressed',x===m);
  for(const x of['libre','guide'])$('facon-'+x).setAttribute('aria-pressed',x===f);
  $('facons').hidden=m!=='entrainement';dire('');majCommande();
};
for(const x of['arcade','entrainement'])$('jeu-'+x).addEventListener('click',()=>{beep(520,.05,'triangle');choisir(x)});
for(const x of['libre','guide'])$('facon-'+x).addEventListener('click',()=>{beep(520,.05,'triangle');choisir(jeuChoisi,x)});
document.body.dataset.arcade='oui';choisir(jeuChoisi);majJoueur();

// Deux clics pour tout oublier : le premier prévient.
let oubli=0;$('bOublier').addEventListener('click',()=>{const b=$('bOublier').querySelector('b');if(performance.now()-oubli>4000){oubli=performance.now();b.textContent='Sûr ? Clique encore';setTimeout(()=>{b.textContent='Oublier mes coups'},4000);return}
  oubli=0;adaptation.oublier();b.textContent='Oublier mes coups';try{localStorage.removeItem(cleCoups())}catch(e){}majJoueur();$('chargerEtat').hidden=false;$('chargerEtat').textContent='Profil effacé.'});

/* ---------- personnage 3D : voir comment le jeu comprend nos gestes ---------- */
const montrerCoup=x=>{
  const [f,t]=COULEURS[x.type],e=$('persoCoup');avatar?.frappe(x.bras,f);
  e.textContent=`${NOMS[x.type]}, main ${mainDe(x.bras)}`;e.style.background=f;e.style.color=t;e.classList.add('on');clearTimeout(montrerCoup.t);montrerCoup.t=setTimeout(()=>e.classList.remove('on'),1100);
};
const etatCam2=()=>!seconde||!cam2?'':!seconde.active?'<i class="faible"></i>2e caméra absente<br>':fusion.prete?`<i class="bon"></i>Profondeur : 2 caméras (${Math.round(Math.abs(fusion.angle))}° d’écart)<br>`:!seconde.voit?'<i class="faible"></i>La 2e caméra ne te voit pas<br>':Math.abs(fusion.angle)&&Math.abs(fusion.angle)<18?'<i class="faible"></i>Mets la 2e caméra plus sur le côté<br>':'<i class="moyen"></i>2 caméras : bouge les bras, je me règle…<br>';
const etatPerso=()=>{
  if(performance.now()-(etatPerso.t||0)<500)return;etatPerso.t=performance.now();
  const etat=c=>{if(!joy.M[c])return null;const n=joy.cadence(c),r=mocap.res[c];return`<i class="${n>=45?'bon':n>=20?'moyen':'faible'}"></i>${c==='G'?'Gauche':'Droite'} ${Math.round(n)}/s${r&&r.part>.05?'':' · image seule'}`},l=['G','D'].map(etat).filter(Boolean);
  $('persoInfo').innerHTML=etatCam2()+(l.length?l.join('<br>'):seconde&&seconde.active&&fusion.prete?'':'Profondeur : image seule')+`<br>Coups appris : ${adaptation.total}`;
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
const boxeurs={realiste:'./modele/boxeur-realiste.glb?v=105.91',classique:'./modele/boxeur.glb?v=105.91',pbr:'./modele/boxeur-pbr.glb?v=105.91'};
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
let promAvatar=null;const creerLe3D=()=>promAvatar||(promAvatar=import('./avatar.js?v=105.91').then(m=>m.creerAvatar($('persoVue'))).catch(e=>{promAvatar=null;throw e}));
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
  if(!f)return;try{const d=await f.arrayBuffer();if(avatar)await avatar.charger(d);else await(await import('./modele.js?v=105.91')).chargerModele(await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js'),d);
    monBoxeur=f;boxeur='mien';boxeurVu=avatar?'mien':null;try{localStorage.setItem('c3c-boxeur','mien');(await coffre('readwrite')).put(f,'boxeur')}catch(e){}majBoxeur();dire('Ton boxeur est prêt','go')}
  catch(e){dire(`Modèle refusé : ${e.message}. Envoie-le à Claude pour qu’il ajoute le squelette.`,'attente')}
};
$('fModele').addEventListener('change',async()=>{const f=$('fModele').files[0];$('fModele').value='';await adopter(f,consignePerso);setTimeout(()=>consignePerso(''),5000)});
$('bMonBoxeur').addEventListener('click',()=>$('fMonBoxeur').click());
$('fMonBoxeur').addEventListener('change',async()=>{const f=$('fMonBoxeur').files[0];$('fMonBoxeur').value='';$('err').textContent='';await adopter(f,t=>{$('err').textContent=t+'.'});beep(700,.08,'triangle',.05)});
let lecteur=null;
const ecran3D=mode=>{fermerCombat3();const a=mode==='anim';screen('none');$('perso').hidden=false;$('perso').classList.toggle('anim',a);for(const n of ['animListe','animBarre','dosage'])$(n).hidden=!a;for(const n of ['persoCam','persoInfo','bAimant','bMiroir'])$(n).hidden=a;$('bPoses').hidden=true;$('persoForce').textContent='';avatar.decale=a&&innerWidth>900?Math.round(innerWidth*.09):0;G.mode=mode};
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
  const g=el('div','','agrille');for(const[n,t,z]of COUPS_LISTE){const e=el('span',n);if(z)e.append(el('i',z==='corps'?' au corps':' à la tête'));g.append(e);for(const c of['g','d']){const b=bouton(c==='g'?'Avant':'Arrière',()=>jouerClip(source+b.dataset.coup));b.dataset.coup=`${t}-${c}${z==='corps'?'-corps':''}`;b.setAttribute('aria-label',`${n} ${z} ${b.textContent}`);g.append(b)}}
  const a=el('div','','aautres');for(const c of l)if(!COUP_CLIP.test(c.id)){const b=bouton(nomClip(c),()=>jouerClip(c.id));b.dataset.id=c.id;a.append(b)}
  const tout=bouton('',()=>{for(const x of Object.values(ANIM_COUP).flat())if(idsClips.includes(source+x))prises[x]=source;garderPrises()});tout.id='aTout';
  L.replaceChildren(h,g,tout,el('b','Garde, esquives, enchaînements'),a);
};
// un boxeur n'est pas forcément droitier : on dit la main avant et la main arrière
const nomClip=c=>c.nom==='Gauche, droite'?'Avant, arrière':/^Esquive/.test(c.nom)?c.nom.replace(/ (gauche|droite)$/,' à $1'):c.nom.replace(/ \((filmé|ancien)\)/,'').replace(/ gauche\b/,' avant').replace(/ droit\b/,' arrière');
const clipVoisin=d=>{const o=ordreClips(),i=o.indexOf(lecteur.clip.id);jouerClip(o[(i+d+o.length)%o.length])};
$('aPris').addEventListener('click',()=>{const m=COUP_CLIP.exec(lecteur.clip.id);if(!m)return;prises[m[2]]=m[1]||'';garderPrises()});
$('aAvant').addEventListener('click',()=>clipVoisin(-1));$('aApres').addEventListener('click',()=>clipVoisin(1));
$('bAnim').addEventListener('click',async()=>{
  beep(600,.05);if(!(await preparerAvatar()))return;
  if(!lecteur){
    const m=await import('./animations.js?v=105.91');lecteur=m.creerLecteur(avatar.V);
    rangerClips(m.CLIPS);
  }
  avatar.remise();ecran3D('anim');majLecteur();boucleAnim();
});
const majLecteur=()=>{
  majDosage();const id=lecteur.clip.id;for(const b of $('animListe').querySelectorAll('button')){const c=b.dataset.coup;b.setAttribute('aria-pressed',b.dataset.source!=null?b.dataset.source===source:c?source+c===id:b.dataset.id===id);if(c){b.disabled=!idsClips.includes(source+c);b.classList.toggle('pris',priseDe(c)===source)}}
  {const l=Object.values(ANIM_COUP).flat().filter(x=>idsClips.includes(source+x)),ok=l.every(x=>priseDe(x)===source);$('aTout').textContent=ok?'✓ Toute la série sert en combat':'Utiliser toute la série en combat';$('aTout').disabled=ok}
  const mc=COUP_CLIP.exec(id),pris=mc&&priseDe(mc[2])===(mc[1]||'');$('aPris').hidden=!mc;$('aPris').textContent=pris?'✓ Utilisé en combat':'Utiliser en combat';$('aPris').setAttribute('aria-pressed',!!pris);
  $('aNom').textContent=nomClip(lecteur.clip);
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
// Les deux poses de l'essai. Si le joueur ne les fait pas, on continue sans : rien ne bloque.
const prendreReperes=async()=>{
  // poings à hauteur du visage et près de lui ; bras tendus : nettement plus loin qu'aux joues
  const pres=()=>{const p=dernierePose&&dernierePose.points;if(!p||!lissage)return false;const a=aspect(),l=Math.max(.04,Math.hypot((p[11].x-p[12].x)*a,p[11].y-p[12].y));return[15,16].every(i=>Math.hypot((p[i].x-p[0].x)*a,p[i].y-p[0].y)<l*.75)},
    brut=c=>mocap.res[c]?mocap.res[c].brut:0,
    pose=async(titre,aide,bon)=>{say(titre,aide);let n=0;for(let i=0;i<160&&n<8;i++){await sleep(50);n=bon()?n+1:0}if(n<8)return null;say(titre,'Ne bouge plus…');beep(440,.08,'triangle');mocap.noter();await sleep(900);const m=mocap.lireNotes();beep(660,.1,'triangle');return m&&m.G!=null&&m.D!=null?m:null};
  mocap.poseOn=false;const j=await pose('Poings contre les joues','Colle tes deux poings à ton visage',pres);
  const t=j&&await pose('Bras tendus','Tends les deux bras droit devant toi',()=>lissage&&['G','D'].every(c=>brut(c)>j[c]+.12));
  if(t){const avant=gaucher?'D':'G',q={};for(const c of['G','D'])q[c]={joues:+j[c].toFixed(3),tendu:+t[c].toFixed(3),cote:c===avant?'avant':'arriere'};mocap.poses=q}
  if(!t||!mocap.poses){say('On continue sans les poses','Tu pourras les refaire en rouvrant cette page');await sleep(1600);return}
  try{localStorage.setItem('c3c-poses',JSON.stringify(mocap.poses))}catch(e){}say('C’est bon','Relâche tes bras');await sleep(700);
};
$('bPerso').addEventListener('click',async()=>{
  beep(600,.05);if(!(await demarrerCamera()))return;
  if(!(await preparerAvatar()))return;
  G.input='cam';garderEcranAllume();avatar.remise();avatar.gaucher=gaucher;
  if(seconde&&cam2&&!seconde.active){say('Un instant…','Ouverture de la 2e caméra');await ouvrirCam2()}
  suivreCam2();
  if(!(await sePlacer())){seconde?.fermer();G.mode='menu';screen('menu');return}
  if(essaiPoses)await prendreReperes();
  if(G.mode!=='calib')return;
  etatPerso.t=0;
  majMiroir();ecran3D('perso');majPoses();coupsVite.remise();bouclePerso();
});
const consignePerso=(t,cl='')=>{const e=$('persoTest');e.hidden=!t;e.textContent=t||'';e.className=cl};
const telecharger=(nom,donnees)=>{const a=document.createElement('a'),u=URL.createObjectURL(new Blob([JSON.stringify(donnees)],{type:'application/json'}));a.href=u;a.download=nom;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000)};
$('bPersoFin').addEventListener('click',()=>{if(G.mode==='perso'&&seconde){seconde.ecouter(null);seconde.fermer()}consignePerso('');$('bPoses').hidden=$('perso').hidden=true;G.mode='menu';screen('menu');sousMenu('mAtelier')});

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
    if(ok.length&&zoneMenu()?.id==='mAccueil')nav.montrer($('bCam'));// A lance le jeu, au lieu de rouvrir la connexion
    if(ok.length===2)verifierSignal();
    else e.textContent=ok.length?`Joy-Con ${ok[0]==='G'?'gauche':'droite'} connectée. Clique encore une fois pour ajouter l’autre.`:n?'La manette n’a pas répondu. Refais l’appairage Bluetooth, puis réessaie.':'Aucune manette choisie. Si la liste est vide, connecte d’abord les Joy-Con dans les paramètres Bluetooth de Windows.';
  }catch(x){e.textContent='Impossible d’ouvrir la manette. Ferme Steam ou tout autre logiciel qui l’utilise, puis réessaie.'}
});
// Manettes déjà autorisées : reprises seules à l'ouverture, avec un contrôle discret qui ne parle qu'en cas de problème.
if(joyconPossible())joy.reprendre().then(()=>verifierSignal(false));majJoy();

// Les réglages s'écrivent « Nom : valeur » : on les met en deux colonnes, la valeur à droite.
const enLigne=b=>{const t=b.textContent,i=t.indexOf(' : ');if(i<0||b.querySelector('b'))return;const n=document.createElement('span'),v=document.createElement('b');n.textContent=t.slice(0,i);v.textContent=t.slice(i+3);b.replaceChildren(n,v)};
for(const b of document.querySelectorAll('.lignes .cycle')){enLigne(b);new MutationObserver(()=>enLigne(b)).observe(b,{childList:true,characterData:true,subtree:true})}
