// Analyse d'une vidéo : le squelette est trouvé image par image, le moteur du jeu propose les coups, et on les nomme ou on les corrige.
// Tout se passe dans le navigateur. Le fichier enregistré contient des points et des noms de coups, jamais la vidéo.
import {BASE as MP} from './detection.js?v=105.91';
import {creerCoups,NOMS} from './coups.js?v=105.91';
import * as M from './analyses.js?v=105.91';
import {branche,envoyer,enClair,heureFichier} from './envoi.js?v=105.91';
import{creerFilmer}from'./filmer.js?v=105.91';
const $=id=>document.getElementById(id),lon=Math.hypot,borne=(v,a,b)=>Math.max(a,Math.min(b,v)),V=$('video'),T=$('toile'),x=T.getContext('2d'),PI=$('piste'),pf=PI.getContext('2d'),fond=document.createElement('canvas'),px=fond.getContext('2d'),V3=$('v3'),x3=V3.getContext('2d');
const TYPES=[['direct-tete','Direct tête'],['direct-corps','Direct corps'],['crochet-tete','Crochet tête'],['crochet-corps','Crochet corps'],['uppercut','Uppercut tête'],['uppercut-corps','Uppercut corps'],['garde','Garde'],['esquive','Esquive'],['blocage','Blocage']],NOM=Object.fromEntries(TYPES);
const OS=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]],PTS=[0,11,12,13,14,15,16,23,24,25,26,27,28],ECHANGE={11:12,13:14,15:16,23:24,25:26,27:28,7:8,2:5};for(const k of Object.keys(ECHANGE))ECHANGE[ECHANGE[k]]=+k;
const estGauche=i=>i%2===1&&i>10;
let nom='',cle='',taille=[960,540],duree=0,bornes=[0,0],J=[],X=[],F=[],C=[],choisi=null,cible=null,vus=[],vusT=-1,lecture=false,boucle=false,vit=1,tNu=0,arret=false,occupe=false,annuler=[],zoom=null,PL=null,modeleCharge='',courbes=null,video=false;
// La garde du boxeur : droitier = main gauche devant. Les fichiers gardent la vraie main (G ou D) ; seul l'affichage dit avant ou arrière.
let gaucher=false;const devant=()=>gaucher?'D':'G',estAvant=m=>m===devant(),BLEU='#4FB3FF',ROUGE='#FF6B6B',teinte=m=>estAvant(m)?BLEU:ROUGE,cote=m=>estAvant(m)?'av.':'arr.';
let A=null,W_=null,analyse_=false;// A : l'analyse ouverte. W_ : sa vidéo affichée
/* ---------- temps : celui de la vidéo, ou une horloge simple quand on a repris un travail sans sa vidéo ---------- */
const temps=()=>video?V.currentTime*1000:tNu;
// J : passages jetés [début, fin]. serre/ouvre : du temps de la vidéo au temps gardé, et retour
const serre=t=>{let r=t;for(const[a,b]of J)if(t>a)r-=Math.min(t,b)-a;return r},ouvre=u=>{for(const[a,b]of J)if(u>=a-1e-6)u+=b-a;return u},jete=t=>J.find(([a,b])=>t>=a&&t<b),garde=()=>serre(duree);
const morceaux=(a,b)=>{const l=[];for(const[c,d]of J){if(d<=a||c>=b)continue;if(c>a)l.push([a,c]);a=Math.max(a,d)}if(b-a>1)l.push([a,b]);return l.filter(m=>m[1]-m[0]>60)};
const aller=t=>{t=borne(t,0,duree);const j=jete(t);if(j)t=t<temps()&&j[0]>0||j[1]>=duree?Math.max(0,j[0]-20):j[1];if(video)V.currentTime=t/1000;else tNu=t;dessiner(t)};
const indice=t=>{let a=0,b=F.length-1;if(b<0)return-1;while(b-a>1){const m=(a+b)>>1;F[m].t<=t?a=m:b=m}return Math.abs(F[a].t-t)<=Math.abs(F[b].t-t)?a:b};
// Mesure de la lecture : rythme des images dans le fichier, rythme à l'écran, moments où la page s'est figée.
let essai=null,fluide=null,chaque=null;const med_=l=>l.length?l.slice().sort((a,b)=>a-b)[l.length>>1]:0,compteur=()=>{const q=V.getVideoPlaybackQuality?.();return q?[q.totalVideoFrames,q.droppedVideoFrames]:[0,0]};
const mesurer=on=>{if(on){if(video&&vit===1&&!boucle)essai={t:performance.now(),q:compteur(),gels:0,l:[]};return}const e=essai;essai=null;if(!e||!video)return;const s=(performance.now()-e.t)/1000,[a,b]=compteur(),n=a-e.q[0],l=e.l.slice(5);if(s<3||l.length<20)return;
  const E=[],M_=[];let sac=0;for(let i=1;i<l.length;i++){const de=l[i][0]-l[i-1][0],dm=l[i][1]-l[i-1][1];if(dm<=0||dm>900)continue;E.push(de);M_.push(dm);if(Math.abs(de-dm)>20)sac++}const m=med_(M_),k=E.length||1;
  fluide={methode,s:+s.toFixed(1),taille:taille.join('x'),ips:Math.round(1000/m),irregulier:Math.round(100*M_.filter(x=>Math.abs(x-m)>m*.3).length/k),saccades:Math.round(100*sac/k),perdues:n>0?Math.round(100*(b-e.q[1])/n):0,gels:e.gels,ecran:Math.round(1000*E.length/E.reduce((p,q)=>p+q,1))};if(chaque)chaque[methode]=fluide;
  $('sLecture').textContent=`Dernière lecture : méthode ${methode}, ${fluide.ips} images/s, ${fluide.saccades} % de saccades, ${fluide.perdues} % perdues, fichier irrégulier à ${fluide.irregulier} %, ${pluriel(e.gels,'arrêt')}.`};
// Le test : cinq secondes de la même vidéo avec chaque méthode. C'est l'œil du joueur qui décide.
const testerLecture=async()=>{if(!video||!(await libre()))return;const b=$('testLecture'),c=$('choixLecture'),avant=methode,t0=temps()>duree-7000?0:temps(),v0=vit,bo=boucle;b.disabled=true;c.hidden=true;vit=1;boucle=false;chaque={};const u=V.src,dire=t=>{$('methodeVue').hidden=!t;$('methodeVue').textContent=t};
  try{for(const m of[1,2,3]){jouer(false);methode=m;aller(t0);await new Promise(r=>setTimeout(r,700));if(V.src!==u)return;dire(`Méthode ${m}`);jouer(true);await new Promise(r=>setTimeout(r,5200));if(V.src!==u)return;jouer(false)}
    $('choixTexte').textContent='Laquelle était la plus fluide ?';c.hidden=false;for(const q of c.querySelectorAll('[data-m]'))q.setAttribute('aria-pressed',+q.dataset.m===avant)}finally{dire('');methode=avant;vit=v0;boucle=bo;b.disabled=false;if(V.src===u)aller(t0)}};
const jouer=on=>{const lisait=lecture;if(on!==lisait)mesurer(on);lecture=on;if(on&&!lisait&&V2.src){V2.removeAttribute('src');V2.load()}
  if(!on&&lisait&&video&&methode===3){V.pause();if(montree&&!occupe&&duree&&V.currentTime*1000-montree.t<700&&V.currentTime*1000>montree.t)V.currentTime=montree.t/1000;vider()}$('lire').textContent=on?'Pause':'Lire';if(video){V.playbackRate=vit;on?V.play().catch(()=>{lecture=false}):V.pause()}if(!on&&lisait&&!occupe&&duree){dessiner();if(video&&!F.length)apercu()}};
const pas=k=>{jouer(false);if(F.length){const i=borne(indice(temps())+k,0,F.length-1);aller(F[i].t)}else aller(temps()+k*33)};
const seek=s=>new Promise(ok=>{const fin=()=>{clearTimeout(z);V.removeEventListener('seeked',fin);ok()},z=setTimeout(fin,1500);V.addEventListener('seeked',fin);V.currentTime=s});
/* ---------- ouvrir ---------- */
const erreur=t=>{$('erreur').textContent=t||''};
const montrer=()=>{document.body.classList.remove('vide');$('accueil').hidden=$('invite').hidden=true;$('s1').hidden=!video;$('bas').hidden=false;const ok=F.length>0;for(const i of['s2','s3','s4'])$(i).hidden=!ok;ajuster();maj()};
/* ---------- les analyses ---------- une analyse contient des vidéos ; tout est gardé dans le navigateur, au fur et à mesure */
const rien=()=>{jouer(false);const u=V.src;video=false;nom=cle='';F=[];C=[];J=[];X=[];vus=[];vusT=-1;vignettes.clear();file=[];choisi=cible=null;annuler=[];zoom=null;courbes=null;boucle=false;$('boucle').setAttribute('aria-pressed',false);$('lireCombo').setAttribute('aria-pressed',false);$('defait').disabled=true;$('sLecture').textContent='';$('choixLecture').hidden=true;chaque=null;vider();if(u){V.removeAttribute('src');V.load();V2.removeAttribute('src');V2.load();URL.revokeObjectURL(u)}W_=null};
// on ne change pas de vidéo pendant une analyse ; un simple aperçu, lui, se termine vite
const libre=async()=>{if(analyse_){$('aTexte').textContent='Attends la fin, ou clique sur Arrêter';return false}while(occupe)await new Promise(r=>setTimeout(r,40));return true};
const pluriel=(n,m)=>`${n} ${m}${n>1?'s':''}`,poids=o=>o>1e9?(o/1e9).toFixed(1).replace('.',',')+' Go':Math.max(1,Math.round(o/1e6))+' Mo';
const element=(n,t,cl)=>{const e=document.createElement(n);if(t)e.textContent=t;if(cl)e.className=cl;return e},bouton=(t,f,cl)=>{const b=element('button',t,cl);b.type='button';b.onclick=f;return b};
const noter=()=>{if(!A)return Promise.resolve();A.modifie=Date.now();return M.ecrire('analyses',A.id,A).catch(plein)};
const plein=()=>{$('sGarde').textContent='La mémoire du navigateur est pleine : ce travail n’est plus gardé tout seul. Clique sur « Extraire », ou supprime une vieille analyse.'};
const accueil=async()=>{document.body.classList.add('vide');$('accueil').hidden=false;$('invite').hidden=$('bas').hidden=true;const l=await M.lister().catch(()=>[]),L=$('mesAnalyses');
  L.replaceChildren(...l.map(a=>{const e=element('li'),n=a.videos.reduce((s,v)=>s+(v.coups||0),0),b=bouton('',()=>ouvrirAnalyse(a.id),'carte');b.append(element('b',a.nom),element('small',`${pluriel(a.videos.length,'vidéo')}, ${pluriel(n,'coup')} validé${n>1?'s':''}, modifiée le ${new Date(a.modifie).toLocaleDateString('fr-FR',{day:'numeric',month:'long'})}`));
    const s=bouton('Supprimer',async()=>{if(confirm(`Supprimer l’analyse « ${a.nom} » ? Ses vidéos sont retirées de la mémoire du navigateur, et les coups nommés sont perdus. Tes fichiers sur l’ordinateur ne bougent pas.${a.videos.some(v=>v.filme)?' Les vidéos filmées ici sont perdues si tu n’en as pas fait de copie.':''}`)){await M.supprimer(a).catch(()=>{});accueil()}});s.setAttribute('aria-label',`Supprimer ${a.nom}`);e.append(b,s);return e}));$('aucune').hidden=l.length>0};
const inviter=t=>{document.body.classList.remove('vide');$('accueil').hidden=$('bas').hidden=true;for(const i of['s1','s2','s3','s4'])$(i).hidden=true;$('invite').hidden=false;$('inviteTexte').textContent=t||'Ajoute une ou plusieurs vidéos. Elles sont gardées dans cette analyse, sur ton ordinateur.'};
const majAnalyse=()=>{if(!A)return;if(document.activeElement!==$('nomAnalyse'))$('nomAnalyse').value=A.nom;
  $('lesVideos').replaceChildren(...A.videos.map(v=>{const e=element('li'),b=bouton('',()=>afficher(v),'carte');b.setAttribute('aria-pressed',v===W_);b.append(element('b',v.nom),element('small',v.coups?pluriel(v.coups,'coup')+' validé'+(v.coups>1?'s':''):v.faite?'squelette trouvé':'pas encore analysée'));const s=bouton('✕',()=>retirer(v));s.title='Retirer de l’analyse';s.setAttribute('aria-label',`Retirer ${v.nom} de l’analyse`);e.append(b,s);return e}))};
const nouvelleAnalyse=async n=>{if(A&&!(await fermer()))return false;A=M.nouvelle(n||`Analyse du ${new Date().toLocaleDateString('fr-FR',{day:'numeric',month:'long'})}`);M.persister();await noter();majAnalyse();inviter();return true};
const ouvrirAnalyse=async id=>{if(A&&!(await fermer()))return;const a=await M.lire('analyses',id).catch(()=>null);if(!a){erreur('Cette analyse est introuvable.');return}A=a;erreur('');majAnalyse();const v=a.videos.find(v=>v.id===a.vue)||a.videos[0];v?await afficher(v):inviter()};
const fermer=async()=>{if(!(await libre()))return false;await garderVite();await noter();rien();A=null;$('sGarde').textContent='';return true};
const supprimerOuverte=async()=>{const a=A;if(!a||!(await libre())||!confirm(`Supprimer l’analyse « ${a.nom} » ? Ses vidéos sont retirées de la mémoire du navigateur, et les coups nommés sont perdus. Tes fichiers sur l’ordinateur ne bougent pas.${a.videos.some(v=>v.filme)?' Les vidéos filmées ici sont perdues si tu n’en as pas fait de copie.':''}`))return;clearTimeout(aGarder);aGarder=0;rien();A=null;$('sGarde').textContent='';await M.supprimer(a).catch(()=>{});accueil()};
const retirer=async v=>{if(!(await libre())||!confirm(`Retirer « ${v.nom} » de cette analyse ? Ses coups nommés sont perdus. ${v.filme?'Elle a été filmée ici : sans copie sur ton ordinateur, elle est perdue aussi.':'Le fichier sur ton ordinateur ne bouge pas.'}`))return;if(v===W_)rien();else await garderVite();if(!A)return;A.videos=A.videos.filter(q=>q!==v);await noter();await M.effacer('videos',v.id).catch(()=>{});await M.effacer('travaux',v.id).catch(()=>{});if(!A)return;majAnalyse();if(!W_)A.videos.length?afficher(A.videos[0]):inviter()};
// une vidéo filmée dans le navigateur ne dit pas sa durée : on va tout au bout pour la connaître
const trouverDuree=async e=>{if(isFinite(e.duration)&&e.duration>0)return;await new Promise(ok=>{const z=setTimeout(ok,8000);e.ondurationchange=()=>{if(isFinite(e.duration)&&e.duration>0){clearTimeout(z);ok()}};e.currentTime=1e7});e.ondurationchange=null;await new Promise(ok=>{const z=setTimeout(ok,3000);e.addEventListener('seeked',()=>{clearTimeout(z);ok()},{once:true});e.currentTime=0})};
const charge=f=>new Promise((ok,non)=>{const z=setTimeout(()=>non(new Error('délai')),20000);V.onloadeddata=async()=>{V.onloadeddata=null;await trouverDuree(V);clearTimeout(z);ok()};V.onerror=()=>{clearTimeout(z);non(new Error('format'))};V.src=URL.createObjectURL(f)});
// Affiche une vidéo de l'analyse, avec son travail. fichier : quand on vient de la choisir. Sinon elle sort de la mémoire du navigateur.
const afficher=async(v,fichier=null)=>{
  if(!A||!(await libre()))return false;await garderVite();rien();occupe=true;let s=null;
  try{const f=fichier||await M.lire('videos',v.id).catch(()=>null);s=await M.lire('travaux',v.id).catch(()=>null);W_=v;nom=v.nom;cle=v.cle;
    if(f){try{await charge(f)}catch(e){rien();majAnalyse();inviter('Cette vidéo ne s’ouvre pas dans le navigateur. Essaie un fichier .mp4 (H.264).');return false}video=true;taille=[V.videoWidth,V.videoHeight];duree=V.duration*1000}
    else if(s&&s.duree&&s.F&&s.F.length){taille=s.taille;duree=s.duree}
    else{majAnalyse();inviter(s?`Ton travail sur « ${v.nom} » est gardé, mais pas la vidéo. Choisis-la sur ton ordinateur pour continuer.`:`« ${v.nom} » n’est plus dans la mémoire du navigateur. Choisis-la sur ton ordinateur.`);return false}
  }finally{occupe=false}
  bornes=[0,duree];$('miroir').checked=!!(s&&s.miroir);gaucher=s?s.garde==='gaucher':false;majGarde();if(s&&s.F){F=s.F;C=s.C;J=s.J||[];X=s.X||[];if(F.length)calculer()}
  A.vue=v.id;noter();majAnalyse();$('retrouver').hidden=video;$('garderVideo').hidden=!(video&&v.filme);
  $('sNom').textContent=infos();montrer();aller(0);if(video&&!F.length)apercu();return true;
};
// La vidéo est copiée dans le navigateur, pour la retrouver en rouvrant l'analyse. Trop lourde, seul le travail est gardé.
const ranger=async(v,f)=>{const a=A,dire=t=>{if(A===a)$('sGarde').textContent=t};if(!(await M.tient(f.size))){dire(`« ${v.nom} » pèse ${poids(f.size)} : trop pour la mémoire du navigateur. Ton travail est gardé, mais il faudra rechoisir la vidéo la prochaine fois.`);return}
  dire(`Je garde « ${v.nom} » (${poids(f.size)})… Ne ferme pas encore la page.`);try{await M.ecrire('videos',v.id,f);if(!a.videos.includes(v))await M.effacer('videos',v.id);dire('Tout est gardé dans ton navigateur.')}catch(e){dire(`« ${v.nom} » n’a pas pu être gardée. Ton travail l’est, mais il faudra rechoisir la vidéo.`)}};
const ajouter=async(l,film=null)=>{l=[...l].filter(f=>/^video\//.test(f.type)||/\.(mp4|m4v|mov|webm|mkv|avi)$/i.test(f.name));if(!l.length)return;erreur('');if(!(await libre()))return;if(!A&&!(await nouvelleAnalyse(l.length===1?l[0].name.replace(/\.[^.]*$/,''):'')))return;
  let montre=null;const suite=[];for(const f of l){const k=`${f.name}|${f.size}`;let v=A.videos.find(v=>v.cle===k);
    // même vidéo sous un autre nom : celle dont on attend l'image
    if(!v&&l.length===1&&W_&&!video&&await memeDuree(f))v=W_;
    if(!v){v={id:M.numero(),cle:k,nom:f.name,coups:0,...(film?{filme:true,ips:film.ips}:{})};// déjà travaillée ailleurs : on repart de ce travail-là
      for(const a of await M.lister().catch(()=>[])){const d=a.videos.find(q=>q.cle===k),t=d&&await M.lire('travaux',d.id).catch(()=>null);if(t){await M.ecrire('travaux',v.id,t).catch(()=>{});v.coups=d.coups;v.faite=d.faite;break}}A.videos.push(v)}
    montre=montre||[v,f];suite.push([v,f])}
  await noter();majAnalyse();if(!(await afficher(...montre))&&!video){await M.effacer('travaux',montre[0].id).catch(()=>{});A.videos=A.videos.filter(v=>v!==montre[0]||v.coups);suite.shift();await noter();majAnalyse()}for(const[v,f]of suite)await ranger(v,f)};
const memeDuree=f=>new Promise(ok=>{const e=document.createElement('video'),u=URL.createObjectURL(f),fin=r=>{URL.revokeObjectURL(u);ok(r)};e.preload='metadata';e.onloadedmetadata=async()=>{await trouverDuree(e);fin(Math.abs(e.duration*1000-duree)<250)};e.onerror=()=>fin(false);setTimeout(()=>fin(false),8000);e.src=u});
$('testLecture').onclick=testerLecture;for(const q of $('choixLecture').querySelectorAll('[data-m]'))q.onclick=()=>{jouer(false);methode=+q.dataset.m;try{localStorage.setItem('gamera-lecture',methode)}catch(e){}for(const p of $('choixLecture').querySelectorAll('[data-m]'))p.setAttribute('aria-pressed',p===q);$('choixTexte').textContent=`Méthode ${methode} gardée pour toutes tes vidéos.`;$('sLecture').textContent='Mesures : '+Object.values(chaque||{}).map(f=>`méthode ${f.methode} : ${f.saccades} % de saccades, ${f.perdues} % perdues, ${f.gels} arrêts`).join(' ; ')+(chaque&&chaque[1]?`. Fichier : ${chaque[1].ips} images/s, irrégulier à ${chaque[1].irregulier} %.`:'')};
const film=creerFilmer({surVideo:(f,q)=>ajouter([f],q)});for(const i of['filmerAccueil','filmerInvite','filmer'])$(i).onclick=async()=>{if(!(await libre()))return;jouer(false);film.ouvrir()};
$('garderVideo').onclick=async()=>{const f=W_&&await M.lire('videos',W_.id).catch(()=>null);if(!f){$('sGarde').textContent='La vidéo n’est pas encore gardée. Attends un instant, puis recommence.';return}const a=document.createElement('a'),u=URL.createObjectURL(f);a.href=u;a.download='gamera-'+W_.nom.normalize('NFD').replace(/[^\w.-]+/g,'-').toLowerCase();document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)};
$('nouvelle').onclick=()=>nouvelleAnalyse();$('supprimerAnalyse').onclick=supprimerOuverte;$('fermer').onclick=async()=>{if(await fermer())accueil()};
$('ajouterVideo').onclick=$('inviteChoisir').onclick=$('retrouver').onclick=()=>$('fVideo').click();$('fVideo').onchange=e=>{const l=[...e.target.files];e.target.value='';ajouter(l)};
$('nomAnalyse').onchange=()=>{const n=$('nomAnalyse').value.trim();if(A&&n)A.nom=n;noter();$('nomAnalyse').value=A?A.nom:''};$('nomAnalyse').onkeydown=e=>{if(e.key==='Enter')$('nomAnalyse').blur()};
for(const n of['dragover','dragleave','drop'])$('scene').addEventListener(n,e=>{e.preventDefault();for(const i of['accueil','invite'])$(i).classList.toggle('survol',n==='dragover');if(n==='drop')ajouter(e.dataTransfer.files)});
$('reprendre').onclick=()=>$('fTravail').click();
// un fichier extrait (toute une analyse), ou un ancien fichier d'une seule vidéo
$('fTravail').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;let l,n,vue=null;
  const relire=(d,X=[])=>{if(d.format!=='gamera-analyse-1')throw 0;return{F:d.images.map(depuisFichier),C:d.coups.map(c=>({...c})),J:d.jetes||[],X,garde:d.garde==='gaucher'?'gaucher':'droitier',miroir:!!d.miroir,taille:[d.video.largeur,d.video.hauteur],duree:d.video.duree}};
  try{const d=JSON.parse(await f.text());if(d.format==='gamera-projet-1'){n=d.nom;l=d.videos.map(v=>({nom:v.nom,cle:v.cle,s:v.travail&&relire(v.travail,v.coupes)}))}else{n=d.video.nom.replace(/\.[^.]*$/,'');l=[{nom:d.video.nom,cle:d.cle||d.video.nom,s:relire(d)}]}}catch(e){erreur('Ce fichier n’est pas une analyse enregistrée ici.');return}
  if(!(await nouvelleAnalyse(n)))return;try{for(const q of l){const v={id:M.numero(),cle:q.cle,nom:q.nom,faite:!!(q.s&&q.s.F.length),coups:q.s?q.s.C.filter(c=>c.etat==='valide').length:0};if(q.s)await M.ecrire('travaux',v.id,q.s);A.videos.push(v);if(!vue&&v.faite)vue=v}}catch(e){plein()}
  await noter();majAnalyse();vue=vue||A.videos[0];if(vue&&await afficher(vue)&&F.length){choisi=C[0]||null;aller(choisi?choisi.t:F[0].t);maj()}};
/* ---------- le travail est gardé tout seul ---------- */
const etatTravail=()=>({F,C,J,X,bornes,garde:gaucher?'gaucher':'droitier',miroir:$('miroir').checked,taille,duree,modifie:Date.now()});
let aGarder=0;const garderVite=async()=>{if(!aGarder)return;clearTimeout(aGarder);aGarder=0;if(!A||!W_)return;const v=W_,vide_=!F.length&&!J.length&&!X.length;v.faite=F.length>0;v.coups=C.filter(c=>c.etat==='valide').length;v.modifie=Date.now();
  try{vide_?await M.effacer('travaux',v.id):await M.ecrire('travaux',v.id,etatTravail());await noter();majAnalyse()}catch(e){plein()}};
const garder=()=>{clearTimeout(aGarder);aGarder=setTimeout(garderVite,700)};
document.addEventListener('visibilitychange',()=>{if(document.hidden)garderVite()});
/* ---------- squelette ---------- */
// Une erreur de réseau ou de carte graphique ne doit pas obliger à recharger la page : on réessaie, par un autre serveur, puis sur le processeur.
let surProcesseur=false,outil_=null;const etapes=async(quoi,f)=>{try{return await f()}catch(e){const x=new Error(quoi+' : '+(e&&e.message||e&&e.type||e));x.quoi=quoi;throw x}};
const sources=()=>self.__iaTest?[[MP.bibli,MP.wasm]]:[0,1,2].map(n=>{const u=t=>n===1?t.replace('cdn.jsdelivr.net/npm','unpkg.com'):t;return[u(MP.bibli)+(n===2?'?essai='+Date.now():''),u(MP.wasm)]});
const charger=async()=>{const m=$('modele').value;if(PL&&modeleCharge===m)return;const ancien=PL;PL=null;modeleCharge='';try{ancien?.close?.()}catch(e){}
  if(!outil_){let der;for(const[b,w]of sources())try{const v=await etapes('outil',()=>import(b)),fs=await etapes('outil',()=>v.FilesetResolver.forVisionTasks(w));outil_={v,fs};await creerPL(m);return}catch(e){der=e;outil_=null;console.warn('[détection]',b,e)}throw der}
  await creerPL(m)};
const creerPL=async m=>{const{v,fs}=outil_,o=d=>({baseOptions:{modelAssetPath:MP.modele(m),delegate:d},runningMode:'VIDEO',numPoses:3,minPoseDetectionConfidence:.4,minPosePresenceConfidence:.4,minTrackingConfidence:.4});let der;
  for(const d of surProcesseur?['CPU','CPU']:['GPU','CPU','CPU'])try{PL=await v.PoseLandmarker.createFromOptions(fs,o(d));modeleCharge=m;return}catch(e){der=e;console.warn('[détection]',d,e);await new Promise(r=>setTimeout(r,400))}
  const x=new Error('modèle : '+(der&&der.message||der));x.quoi='modele';throw x};
let horo=0;const lireImage=()=>{horo=Math.max(horo+1,performance.now());const r=PL.detectForVideo(V,horo);return(r.landmarks||[]).map((l,i)=>({P:l.map(q=>[q.x,q.y,q.visibility??1]),W:(r.worldLandmarks[i]||l).map(q=>[q.x,q.y,q.z])}))};
// l'image doit être prête ; après une erreur l'outil est inutilisable : on en refait un, sur le processeur
const imagePrete=async()=>{for(let k=0;k<60&&V.readyState<2;k++)await new Promise(r=>setTimeout(r,50));if(V.readyState<2||!V.videoWidth){const x=new Error('image pas prête');x.quoi='image';throw x}};
const detecter=async()=>{if(V.readyState<2)await imagePrete();try{return lireImage()}catch(e){console.warn('[détection]',e);surProcesseur=true;try{PL?.close?.()}catch(x){}PL=null;modeleCharge='';outil_=null;await charger();return etapes('lecture',async()=>lireImage())}};
const RAISON={outil:'L’outil de détection n’a pas pu être téléchargé. Vérifie ta connexion, ou un bloqueur de publicité.',modele:'Le modèle de détection n’a pas pu se charger. Vérifie ta connexion, ou choisis une autre précision.',image:'L’image de la vidéo n’était pas encore prête.',lecture:'La détection a échoué sur cette image.'};
const panne=e=>{attendre(null);$('sNom').textContent=(RAISON[e.quoi]||'La détection s’est arrêtée.')+` (${String(e.message||e).slice(0,140)})`;$('reessayer').hidden=false;console.warn(e)};
const centre=P=>[(P[11][0]+P[12][0]+P[23][0]+P[24][0])/4,(P[11][1]+P[12][1]+P[23][1]+P[24][1])/4],grandeur=P=>lon((P[11][0]+P[12][0]-P[23][0]-P[24][0])/2,(P[11][1]+P[12][1]-P[23][1]-P[24][1])/2);
// la personne suivie : la plus proche de la dernière position connue ; au départ, celle choisie, sinon la plus grande
const suivre=l=>{if(!l.length)return null;if(!cible)return l.sort((a,b)=>grandeur(b.P)-grandeur(a.P))[0];const d=l.map(q=>{const c=centre(q.P);return[lon(c[0]-cible[0],c[1]-cible[1]),q]}).sort((a,b)=>a[0]-b[0])[0];return d[0]<.3?d[1]:null};
const attendre=(t,v)=>{$('attente').hidden=t==null;if(t!=null){$('aTexte').textContent=t;$('aBarre').value=v||0}};
const apercu=async()=>{if(occupe||!video)return;occupe=true;try{attendre('Chargement de la détection…',0);await charger();vus=await detecter();vusT=temps();$('reessayer').hidden=true;$('sNom').textContent=infos();attendre(null);dessiner()}catch(e){panne(e)}occupe=false};
$('reessayer').onclick=()=>{$('reessayer').hidden=true;apercu()};
$('analyser').onclick=async()=>{
  if(occupe||!video)return;const[a,b]=bornes,ici_=c=>c.t>=a&&c.t<=b;if(C.some(c=>ici_(c)&&(c.etat==='valide'||c.retouche))&&!confirm('Refaire l’analyse de ce passage efface les coups que tu y as validés. Continuer ?'))return;
  occupe=analyse_=true;arret=false;jouer(false);$('analyser').disabled=true;const dep=cible&&[...cible],F0=F,C0=C,N_=[];
  try{attendre('Chargement de la détection…',0);await charger();const ec=1000/+$('ips').value,Q_=morceaux(a,b).flatMap(([c,d])=>Array.from({length:Math.floor((d-c)/ec)+1},(_,k)=>c+k*ec)),N=Math.max(1,Q_.length-1),t0=performance.now();let perdu=0;
    for(let k=0;k<Q_.length&&!arret;k++){const t=Q_[k];if(k&&t-Q_[k-1]>2000)cible=dep&&[...dep];await seek(t/1000);const q=suivre(await detecter());if(q){perdu=0;cible=centre(q.P);N_.push({t:Math.round(t),P:q.P,W:q.W})}else if(++perdu>30)cible=null;
      if(k%4===0){const r=(performance.now()-t0)/(k+1)*(N-k)/1000;attendre(`Analyse ${Math.round(100*k/N)} %${k>12?`, encore ${r>90?Math.round(r/60)+' min':Math.max(1,Math.round(r))+' s'}`:''}`,k/N);dessiner(t,N_.at(-1));await new Promise(r=>setTimeout(r))}}
    cible=dep;const fini=arret&&N_.length?N_.at(-1).t:b;if(N_.length<10){attendre(null);$('s1').open=true;$('sNom').textContent='Personne n’a été trouvé. Choisis un passage où tout le buste est visible.'}else{F=[...F0.filter(f=>f.t<a||f.t>fini),...N_].sort((p,q)=>p.t-q.t);C=C0.filter(c=>c.t<a||c.t>fini);annuler=[];calculer();proposer(a,fini);montrer();choisir(C.find(c=>c.t>=a&&c.t<=fini)||null);garder()}
  }catch(e){panne(e)}
  attendre(null);occupe=analyse_=false;$('analyser').disabled=false;
};
$('arreter').onclick=()=>{arret=true};
/* ---------- moteur du jeu : il attend une image en miroir, main gauche à gauche ---------- */
const pourMoteur=P=>{const m=$('miroir').checked;return P.map((q,i)=>{const s=m&&ECHANGE[i]!=null?P[ECHANGE[i]]:q;return{x:m?s[0]:1-s[0],y:s[1],v:s[2]}})};
const asp=()=>taille[0]/taille[1];
const calculer=()=>{ // vitesse des deux mains, pour la frise
  courbes={G:new Float32Array(F.length),D:new Float32Array(F.length),max:8};const Q=F.map(f=>pourMoteur(f.P));let l=0;
  for(let i=0;i<F.length;i++){const P=Q[i],w=lon((P[11].x-P[12].x)*asp(),P[11].y-P[12].y);l=l?l+(w-l)*.1:w;if(!i)continue;const R=Q[i-1],dt=(F[i].t-F[i-1].t)/1000;for(const[c,j]of[['G',15],['D',16]]){const r=p=>[(p[j].x-(p[11].x+p[12].x)/2)*asp(),p[j].y-(p[11].y+p[12].y)/2],a=r(P),b=r(R);courbes[c][i]=dt>0&&dt<.3?Math.min(30,lon(a[0]-b[0],a[1]-b[1])/Math.max(.02,l)/dt):0}}
  for(const c of['G','D']){const s=courbes[c],o=s.slice();for(let i=1;i<s.length-1;i++)s[i]=(o[i-1]+2*o[i]+o[i+1])/4}for(const c of['G','D'])for(const v of courbes[c])if(v>courbes.max)courbes.max=v;
};
const proposer=(de=-1,a=1e12)=>{const G=[],e=creerCoups({surCoup:()=>{},surGeste:g=>G.push(g)});for(const f of F)if(f.t>=de&&f.t<=a)e.image(f.t,pourMoteur(f.P),asp());
  const L=[];for(const g of G.filter(g=>g.pic>=4&&g.net>=-.7).sort((p,q)=>q.pic-p.pic)){const t=g.g[0].t;if(L.some(c=>Math.abs(c.t-t)<(c.main===g.bras?320:180)))continue;L.push(neuf(t,g.bras,g.proche,'propose'))}C=[...C.filter(c=>c.etat!=='propose'||c.t<de||c.t>a),...L.filter(l=>!C.some(c=>c.etat!=='propose'&&c.main===l.main&&Math.abs(c.t-l.t)<250))].sort((a,b)=>a.t-b.t)};
const neuf=(t,main,type,etat)=>({t:Math.round(t),main,type,etat,debut:Math.round(Math.max(bornes[0],t-420)),fin:Math.round(Math.min(bornes[1],t+420))});
/* ---------- fiche du coup ---------- */
TYPES.forEach(([id,n],i)=>{const b=document.createElement('button');b.type='button';b.dataset.id=id;b.innerHTML=`${n} <kbd>${i+1}</kbd>`;b.onclick=e=>{regler({type:id});if(e.detail)b.blur()};$('types').append(b)});
/* ---------- combos ---------- les coups d'un même combo portent le même numéro. Un coup refusé n'en fait plus partie ; seul, un coup n'est pas un combo */
const avant=c=>C.filter(q=>q!==c&&q.t<=c.t&&q.etat!=='refuse').at(-1)||null,comboDe=c=>{if(!c||c.combo==null||c.etat==='refuse')return null;const l=C.filter(q=>q.combo===c.combo&&q.etat!=='refuse');return l.length>1?l:null};
const combos=()=>[...new Set(C.map(c=>c.combo).filter(n=>n!=null))].map(n=>comboDe(C.find(c=>c.combo===n&&c.etat!=='refuse'))).filter(Boolean),relie=c=>{const p=avant(c);return!!p&&!!comboDe(c)&&p.combo===c.combo};
const relier=()=>{const c=choisi,p=c&&c.etat!=='refuse'&&avant(c);if(!p)return;const nouveau=Math.max(0,...C.map(q=>q.combo??0))+1;
  if(relie(c)){for(const q of comboDe(c))if(C.indexOf(q)>=C.indexOf(c))q.combo=nouveau}// détacher : ce coup et la suite forment un autre combo
  else{const a=comboDe(p),b=comboDe(c),n=a?p.combo:b?c.combo:nouveau;for(const q of new Set([p,c,...(b||[])]))q.combo=n}garder();maj()};
const majCombo=()=>{const l=comboDe(choisi),p=avant(choisi),lie=relie(choisi);$('comboNom').textContent=l?`Combo de ${l.length} : ${l.map(q=>`${NOM[q.type].toLowerCase()} ${cote(q.main)}`).join(', ')}`:choisi.etat==='refuse'?'Noté « pas un coup » : il ne peut pas être dans un combo.':p?`Ce coup est seul. Le coup d’avant est ${((choisi.t-p.t)/1000).toFixed(1).replace('.',',')} s plus tôt.`:'C’est le premier coup de la vidéo.';
  $('relierNom').textContent=lie?'Détacher du coup d’avant':'Relier au coup d’avant';$('relier').disabled=!p||choisi.etat==='refuse';$('lireCombo').hidden=!l};
$('relier').onclick=e=>{relier();if(e.detail)$('relier').blur()};
/* ---------- angle de la caméra ---------- sa place autour du boxeur, vue de dessus, en degrés dans le sens des aiguilles d'une montre :
   0 devant lui (là où il frappe), 90 à sa droite, 180 derrière, 270 à sa gauche. C'est la vraie droite du boxeur, même si la vidéo est en miroir. */
const ANGLES=[[0,'devant lui','8'],[45,'devant, à sa droite','9'],[90,'à sa droite','6'],[135,'derrière, à sa droite','3'],[180,'derrière lui','2'],[225,'derrière, à sa gauche','1'],[270,'à sa gauche','4'],[315,'devant, à sa gauche','7']];
for(const[a,n,k]of ANGLES){const b=document.createElement('button'),r=a*Math.PI/180;b.type='button';b.dataset.a=a;b.title=`Caméra ${n} (pavé numérique ${k})`;b.setAttribute('aria-label','Caméra '+n);b.style.left=50+39.2*Math.sin(r)+'%';b.style.top=50-39.2*Math.cos(r)+'%';b.onclick=e=>{regler({angle:a});if(e.detail)b.blur()};$('boussole').append(b)}
// tant qu'un coup n'a pas d'angle, on propose celui du coup d'avant ; « C'est bon » l'accepte
const angleDe=c=>{if(c.angle!=null)return c.angle;let p=null;for(const q of C)if(q!==c&&q.angle!=null&&q.etat!=='refuse'&&(q.t<=c.t||!p))p=q;return p?p.angle:null},manque=()=>C.filter(c=>c.etat==='valide'&&c.angle==null);
const majAngle=()=>{if(!choisi)return;const a=angleDe(choisi),sur=choisi.angle!=null,n=ANGLES.find(q=>q[0]===a);for(const b of $('boussole').querySelectorAll('button')){const ici=+b.dataset.a===a;b.setAttribute('aria-pressed',ici&&sur);b.classList.toggle('propose',ici&&!sur)}
  $('angleNom').textContent=!n?'Clique sur un point':sur?`Caméra ${n[1]}`:`${n[1][0].toUpperCase()+n[1].slice(1)}, comme le coup voisin ?`;
  const o=n?a*Math.PI/180:0;$('champ').setAttribute('d',n?`M${125+98*Math.sin(o)} ${125-98*Math.cos(o)} L${125+45*Math.cos(o)} ${125+45*Math.sin(o)} L${125-45*Math.cos(o)} ${125-45*Math.sin(o)} Z`:'');
  const v=C.filter(c=>c!==choisi&&c.angle==null&&c.etat!=='refuse').length;$('angleTous').hidden=!sur||!v;$('angleTous').textContent=v>1?`Donner cet angle aux ${v} coups qui n’en ont pas`:'Donner cet angle au coup qui n’en a pas'};
$('angleTous').onclick=()=>{if(!choisi||choisi.angle==null)return;const a=choisi.angle,t=choisi;retenir();C=C.map(c=>c.angle==null&&c.etat!=='refuse'?{...c,angle:a}:c);choisi=C.find(c=>c===t)||null;garder();maj()};
$('sansAngle').onclick=()=>{const l=manque();if(l.length)choisir(l.find(c=>choisi&&c.t>choisi.t)||l[0])};
const infos=()=>`${taille[0]}×${taille[1]} · ${heure(duree)}${W_&&W_.ips?` · filmée à ${Math.round(W_.ips)} images/s`:''}`;
const heure=t=>`${Math.floor(t/60000)}:${((t%60000)/1000).toFixed(2).padStart(5,'0')}`;
const choisir=(c,bouge=true)=>{choisi=c;if(c&&bouge){jouer(false);aller(c.t);if(zoom){const u=serre(c.t),d=(zoom[1]-zoom[0])/2;if(u<zoom[0]||u>zoom[1])zoom=[u-d,u+d]}}maj()};
const regler=o=>{if(!choisi)return;Object.assign(choisi,o);if(choisi.etat==='refuse')choisi.etat='propose';garder();maj()};
const suivantA=(d,seul)=>{const l=C.filter(c=>!seul||c.etat==='propose');if(!l.length)return null;const t=choisi?choisi.t:temps();return d>0?l.find(c=>c.t>t)||l[0]:[...l].reverse().find(c=>c.t<t)||l.at(-1)};
const juger=e=>{if(!choisi)return;if(e==='valide'&&choisi.angle==null){const a=angleDe(choisi);if(a!=null)choisi.angle=a}choisi.etat=e;garder();choisir(suivantA(1,true)||choisi)};
$('valider').onclick=()=>juger('valide');$('refuser').onclick=()=>juger('refuse');$('prec').onclick=()=>choisir(suivantA(-1));$('suiv').onclick=()=>choisir(suivantA(1));
$('mAv').onclick=()=>regler({main:devant()});$('mAr').onclick=()=>regler({main:gaucher?'G':'D'});
const majGarde=()=>{$('gDroitier').setAttribute('aria-pressed',!gaucher);$('gGaucher').setAttribute('aria-pressed',gaucher);$('gardeNote').textContent=gaucher?'Gaucher : la main droite est devant.':'Droitier : la main gauche est devant.';for(const m of['G','D'])for(const e of document.querySelectorAll('#boussole .main'+m)){const a=e.hasAttribute('stroke')?'stroke':'fill';e.setAttribute(a,teinte(m))}};
for(const[i,g]of[['gDroitier',false],['gGaucher',true]])$(i).onclick=()=>{gaucher=g;majGarde();garder();maj();dessiner()};$('cDeb').onclick=()=>regler({debut:Math.round(Math.min(temps(),choisi.t-30))});$('cFin').onclick=()=>regler({fin:Math.round(Math.max(temps(),choisi.t+30))});
$('ajouter').onclick=()=>{const i=indice(temps()),c=neuf(temps(),courbes&&courbes.D[i]>courbes.G[i]?'D':'G','direct-tete','propose');C.push(c);C.sort((a,b)=>a.t-b.t);garder();choisir(c)};
const maj=()=>{
  const v=C.filter(c=>c.etat==='valide').length,r=C.filter(c=>c.etat==='propose').length;const nc=combos().length;$('bilan').textContent=C.length?`${v} coup${v>1?'s':''} validé${v>1?'s':''}, ${r} à vérifier${nc?`, ${nc} combo${nc>1?'s':''}`:''}`:'Aucun coup proposé : ajoute-les avec le bouton du bas.';
  $('fiche').hidden=!choisi;if(choisi){for(const b of $('types').children)b.setAttribute('aria-pressed',b.dataset.id===choisi.type);$('mAv').setAttribute('aria-pressed',estAvant(choisi.main));$('mAr').setAttribute('aria-pressed',!estAvant(choisi.main));majCombo();majAngle()}
  {const m=manque().length;$('sansAngle').hidden=!m;$('sansAngle').textContent=`Voir ${m>1?`les ${m} coups validés`:'le coup validé'} sans angle`}
  {const e=bornes[0]<50&&bornes[1]>duree-50;const g=morceaux(...bornes).reduce((s,m)=>s+m[1]-m[0],0);$('portee').textContent=e?(J.length?`Il reste ${heure(g)} de vidéo sur ${heure(duree)}`:`Toute la vidéo (${heure(duree)})`):`Passage choisi : ${heure(bornes[0])} à ${heure(bornes[1])}`;for(const i of['marqueT','jeter','que'])$(i).disabled=e;$('remettre').disabled=!J.length&&!X.length;const k=F.some(f=>f.t>=bornes[0]&&f.t<=bornes[1]);$('oublier').hidden=!k;$('oublier').textContent=e?'Effacer le squelette et les coups':'Effacer le squelette et les coups du passage'}$('annuler').disabled=!annuler.length;$('lisser').disabled=!choisi;frise();dessiner3();
};
$('marqueA').onclick=()=>{bornes[0]=Math.min(temps(),bornes[1]-500);maj()};$('marqueB').onclick=()=>{bornes[1]=Math.max(temps(),bornes[0]+500);maj()};
const retenir=()=>{annuler.push({F,C,J,X,bornes});$('defait').disabled=false},effacer=(a,b)=>{F=F.filter(f=>f.t<a||f.t>b);C=C.filter(c=>c.t<a||c.t>b);choisi=null;prise=null};
const refaire=()=>{if(F.length)calculer();else courbes=null;garder();for(const i of['s2','s3','s4'])$(i).hidden=!F.length;maj();dessiner()};
const jeter=l=>{l=l.filter(([a,b])=>b-a>60);if(!l.length)return;jouer(false);retenir();for(const[a,b]of l)effacer(a,b);const T_=[];for(const[a,b]of[...J,...l].sort((p,q)=>p[0]-q[0])){const d=T_.at(-1);d&&a<=d[1]+1?d[1]=Math.max(d[1],b):T_.push([a,b])}J=T_;bornes=[0,duree];zoom=null;refaire();aller(temps())};
$('jeter').onclick=()=>jeter([[...bornes]]);$('que').onclick=()=>jeter([[0,bornes[0]],[bornes[1],duree]]);$('remettre').onclick=()=>{jouer(false);retenir();J=[];X=[];bornes=[0,duree];zoom=null;refaire()};
$('oublier').onclick=()=>{jouer(false);retenir();effacer(...bornes);refaire()};$('defait').onclick=()=>defaire();
$('marqueT').onclick=()=>{bornes=[0,duree];maj()};$('miroir').onchange=()=>{if(F.length){calculer();proposer();choisi=null;garder();maj()}};$('modele').onchange=()=>{if(!F.length)apercu()};
/* ---------- image et squelette ---------- */
const ajuster=()=>{const s=$('scene').getBoundingClientRect(),k=Math.min(s.width/taille[0],s.height/taille[1]),d=Math.min(2,devicePixelRatio||1);for(const e of[T,V]){e.style.width=taille[0]*k+'px';e.style.height=taille[1]*k+'px'}V.style.visibility=video?'visible':'hidden';T.width=Math.round(taille[0]*k*d);T.height=Math.round(taille[1]*k*d);const p=PI.getBoundingClientRect();if(p.width){PI.width=Math.round(p.width*d);PI.height=Math.round(p.height*d)}dessiner()};
new ResizeObserver(()=>{if(!$('bas').hidden)ajuster()}).observe($('scene'));addEventListener('resize',()=>{if(!$('bas').hidden){ajuster();maj()}});
const couleur=i=>i>10?teinte(estGauche(i)!==$('miroir').checked?'G':'D'):'#fff';
const squelette=(P,fort=true)=>{const w=T.width,h=T.height,u=Math.max(1,h/540);x.lineCap='round';x.globalAlpha=fort?1:.45;for(const[a,b]of OS){if(P[a][2]<.25||P[b][2]<.25)continue;x.strokeStyle=a%2===b%2?couleur(a):'#E7ECF6';x.lineWidth=4*u;x.beginPath();x.moveTo(P[a][0]*w,P[a][1]*h);x.lineTo(P[b][0]*w,P[b][1]*h);x.stroke()}for(const i of PTS){x.fillStyle=prise&&prise.i===i?'#FFD23F':couleur(i);x.beginPath();x.arc(P[i][0]*w,P[i][1]*h,(i===15||i===16?8:5.5)*u,0,7);x.fill();x.strokeStyle='#090D1A';x.lineWidth=1.5*u;x.stroke()}x.globalAlpha=1};
let prise=null;
// La vidéo s'affiche elle-même, sous la toile : ici on ne dessine que le squelette. « leger », pendant la lecture : la frise ne bouge que sa tête.
// tImage : le moment de l'image vraiment affichée, pour que le squelette colle à elle.
// Trois méthodes de lecture, car certains PC saccadent avec la première :
// 1 : la vidéo s'affiche elle-même sous le squelette ; 2 : chaque image est dessinée dans la toile ;
// 3 : comme la 2, avec un quart de seconde d'avance en réserve, pour rendre un rythme régulier aux vidéos irrégulières.
let methode=1;try{methode=borne(+localStorage.getItem('gamera-lecture')||1,1,3)}catch(e){}
let tImage=-1,der3=-1,reserve=[],montree=null,horloge=null;
const vider=()=>{for(const q of reserve)q.b&&q.b.close();reserve=[];montree&&montree.b.close();montree=null;horloge=null};
if('requestVideoFrameCallback' in V){const suivre_=(n,m)=>{const t=m.mediaTime*1000;if(lecture&&methode===3&&!occupe){const d=reserve.at(-1);if(d&&(t<d.t||t-d.t>1000)){for(const q of reserve)q.b&&q.b.close();reserve=[];horloge=null}
    if(reserve.length<24){const q={t,b:null};reserve.push(q);createImageBitmap(V,{resizeWidth:Math.min(T.width,taille[0]),resizeHeight:Math.min(T.height,taille[1]),resizeQuality:'medium'}).then(b=>{reserve.includes(q)?q.b=b:b.close()},()=>{reserve=reserve.filter(p=>p!==q)})}}else tImage=t;V.requestVideoFrameCallback(suivre_)};V.requestVideoFrameCallback(suivre_)}
// la réserve avance à son propre rythme ; si elle se vide ou déborde, on se recale en douceur
const puiser=dt=>{const l=reserve;if(horloge==null){if(l.length<3||l.at(-1).t-l[0].t<230*vit||!l[0].b)return;horloge=l[0].t}else{const av=l.length?l.at(-1).t-horloge:0;horloge+=dt*vit*(av>330*vit?1.06:av<120*vit?.94:1);if(!l.length)return}
  let n=-1;for(let i=0;i<l.length&&l[i].b&&l[i].t<=horloge+4;i++)n=i;if(n<0)return;montree&&montree.b.close();for(let i=0;i<n;i++)l[i].b.close();montree=l[n];tImage=montree.t;reserve=l.slice(n+1)};
const dessiner=(t=temps(),direct=null,leger=false)=>{x.clearRect(0,0,T.width,T.height);const ts=leger&&video&&Math.abs(tImage-t)<(methode===3?700:200)?tImage:t;
  if(leger&&video&&methode>1){const i=methode===3?montree&&montree.b:V;if(i)x.drawImage(i,0,0,T.width,T.height)}
  if(direct)squelette(direct.P);else if(F.length){const f=F[indice(ts)];if(f&&Math.abs(f.t-ts)<250)squelette(f.P)}
  // avant l'analyse, le squelette n'est connu que pour l'image où il a été cherché
  else if(!leger&&Math.abs(vusT-t)<20){const lui=suivre([...vus]);for(const q of vus)squelette(q.P,q===lui)}
  const h=`${heure(serre(t))} / ${heure(garde())}`;if($('temps').textContent!==h)$('temps').textContent=h;
  if(!leger){frise(t);dessiner3(t)}else{tete(t);const i=F.length?indice(ts):-1;if(i!==der3){der3=i;dessiner3(ts)}}};
let tApercu=0;V.addEventListener('seeked',()=>{if(occupe)return;dessiner();clearTimeout(tApercu);if(!F.length&&!lecture)tApercu=setTimeout(()=>{if(!F.length&&!lecture)apercu()},250)});
const ici=e=>{const r=T.getBoundingClientRect();return[(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]};
T.addEventListener('pointerdown',e=>{const[a,b]=ici(e);if(!F.length){const q=vus.map(q=>{const c=centre(q.P);return[lon(c[0]-a,c[1]-b),c]}).sort((m,n)=>m[0]-n[0])[0];if(q&&q[0]<.3){cible=q[1];dessiner()}else apercu();return}
  jouer(false);const n=indice(temps()),P=F[n].P,r=T.getBoundingClientRect();let m=null;for(const i of PTS){const d=lon((P[i][0]-a)*r.width,(P[i][1]-b)*r.height);if(d<22&&(!m||d<m[0]))m=[d,i]}if(!m)return;
  const k=+$('portee2').value,de=Math.max(0,n-k),a_=Math.min(F.length-1,n+k),av=[];for(let q=de;q<=a_;q++)av.push([q,m[1],[...F[q].P[m[1]]],[...F[q].W[m[1]]]]);prise={i:m[1],n,av,k,x:P[m[1]][0],y:P[m[1]][1]};T.setPointerCapture(e.pointerId);dessiner()});
T.addEventListener('pointermove',e=>{if(!prise)return;const[a,b]=ici(e),dx=a-prise.x,dy=b-prise.y,P=F[prise.n].P,W=F[prise.n].W,g=lon((P[11][0]+P[12][0]-P[23][0]-P[24][0])/2*asp(),(P[11][1]+P[12][1]-P[23][1]-P[24][1])/2),gw=lon(...[0,1,2].map(c=>(W[11][c]+W[12][c]-W[23][c]-W[24][c])/2)),r=g>.01?gw/g:1;
  for(const[q,i,p,w]of prise.av){const u=prise.k?(1+Math.cos(Math.PI*Math.abs(q-prise.n)/(prise.k+1)))/2:1;F[q].P[i]=[p[0]+dx*u,p[1]+dy*u,Math.max(p[2],.9)];F[q].W[i]=[w[0]+dx*asp()*r*u,w[1]+dy*r*u,w[2]]}dessiner()});
T.addEventListener('pointerup',()=>{if(!prise)return;annuler.push(prise.av);if(annuler.length>60)annuler.shift();const c=C.find(c=>F[prise.n].t>=c.debut&&F[prise.n].t<=c.fin);if(c)c.retouche=true;prise=null;calculer();garder();maj();dessiner()});
const defaire=()=>{const a=annuler.pop();if(!a)return;$('defait').disabled=!annuler.some(q=>q.F);if(a.F){F=a.F;C=a.C;J=a.J;X=a.X;bornes=a.bornes;zoom=null;choisi=null;refaire();return}for(const[q,i,p,w]of a){F[q].P[i]=p;F[q].W[i]=w}calculer();garder();maj();dessiner()};$('annuler').onclick=defaire;
$('lisser').onclick=()=>{if(!choisi)return;const a=indice(choisi.debut),b=indice(choisi.fin),av=[];if(b-a<4)return;const cp=[];for(let q=a;q<=b;q++)cp.push({P:F[q].P.map(p=>[...p]),W:F[q].W.map(p=>[...p])});for(let q=a+1;q<b;q++)for(const i of PTS){av.push([q,i,[...F[q].P[i]],[...F[q].W[i]]]);for(const n of['P','W'])for(let c=0;c<(n==='P'?2:3);c++)F[q][n][i][c]=(cp[q-a-1][n][i][c]+2*cp[q-a][n][i][c]+cp[q-a+1][n][i][c])/4}annuler.push(av);choisi.retouche=true;calculer();garder();maj();dessiner()};
$('portee2').oninput=()=>{$('pV').textContent=$('portee2').value};
/* ---------- 3D ---------- */
let az=.5,el=.12,g3=null;V3.addEventListener('pointerdown',e=>{g3=[e.clientX,e.clientY,az,el];V3.setPointerCapture(e.pointerId)});V3.addEventListener('pointermove',e=>{if(!g3)return;az=g3[2]+(e.clientX-g3[0])*.01;el=borne(g3[3]+(e.clientY-g3[1])*.008,-1.2,1.2);dessiner3()});V3.addEventListener('pointerup',()=>{g3=null});
const dessiner3=(t=temps())=>{if($('s3').hidden||!F.length)return;const W=F[indice(t)].W,w=V3.width,h=V3.height,m=[0,1,2].map(c=>(W[23][c]+W[24][c])/2),k=h*.42,Q=W.map(q=>{const a=q[0]-m[0],b=q[1]-m[1],c=q[2]-m[2],X=a*Math.cos(az)+c*Math.sin(az),Z=-a*Math.sin(az)+c*Math.cos(az),Y=b*Math.cos(el)-Z*Math.sin(el);return[w/2+X*k,h*.55+Y*k,Z]});
  x3.fillStyle='#0C1122';x3.fillRect(0,0,w,h);x3.lineCap='round';for(const[a,b]of OS){x3.strokeStyle=a%2===b%2?couleur(a):'#E7ECF6';x3.lineWidth=9;x3.beginPath();x3.moveTo(Q[a][0],Q[a][1]);x3.lineTo(Q[b][0],Q[b][1]);x3.stroke()}x3.fillStyle='#fff';x3.beginPath();x3.arc(Q[0][0],Q[0][1],20,0,7);x3.fill();for(const i of[15,16]){x3.fillStyle=couleur(i);x3.beginPath();x3.arc(Q[i][0],Q[i][1],17,0,7);x3.fill()}};
/* ---------- frise ---------- */
const total=()=>[0,Math.max(1,garde())],fenetre=()=>zoom||total(),X_=t=>{const[a,b]=fenetre();return(serre(t)-a)/Math.max(1,b-a)*PI.width},U_=e=>{const r=PI.getBoundingClientRect(),[a,b]=fenetre();return a+(e.clientX-r.left)/r.width*(b-a)},T_=e=>borne(ouvre(borne(U_(e),0,garde())),0,duree);
const COUL={propose:'#FFD23F',valide:'#7BC950',refuse:'#56617F'};
// morceaux : la vidéo gardée, découpée par les ciseaux (X) et par ce qui a été jeté (J)
const HAUT={regle:18,coups:32,noms:51,bas:52},H_=190,clips=()=>{const p=[...new Set([0,duree,...X,...J.flat()])].sort((a,b)=>a-b),l=[];for(let i=1;i<p.length;i++){const m=[p[i-1],p[i]];if(m[1]-m[0]>40&&!jete((m[0]+m[1])/2))l.push(m)}return l},clipDe=t=>clips().find(m=>t>=m[0]-1&&t<m[1]+1),choix=()=>bornes[0]>50||bornes[1]<duree-50;
const court=t=>{const h=Math.floor(t/3600000),m=Math.floor(t/60000)%60,q=Math.floor(t/1000)%60;return(h?h+':'+String(m).padStart(2,'0'):m)+':'+String(q).padStart(2,'0')};
/* vignettes : une deuxième lecture de la même vidéo, une image à la fois, seulement pour ce qui est affiché */
const V2=document.createElement('video');V2.muted=true;V2.preload='auto';const vignettes=new Map();let file=[],enVue=false;
const vignette=async()=>{if(enVue||!video||!file.length||occupe||lecture)return;enVue=true;try{const u0=V.src;while(file.length&&!occupe&&!lecture&&V.src===u0){const t=file.shift();if(vignettes.has(t))continue;if(V2.src!==V.src){V2.src=V.src;await new Promise(ok=>{V2.onloadeddata=ok;setTimeout(ok,6000)})}await new Promise(ok=>{const z=setTimeout(ok,1500);V2.onseeked=()=>{clearTimeout(z);ok()};V2.currentTime=t/1000});if(V.src!==u0)break;if(lecture||V2.readyState<2){file.unshift(t);break}const c=document.createElement('canvas');c.height=90;c.width=Math.max(20,Math.round(90*taille[0]/taille[1]));c.getContext('2d').drawImage(V2,0,0,c.width,c.height);vignettes.set(t,c);if(vignettes.size>400)vignettes.delete(vignettes.keys().next().value);frise()}}catch(e){}enVue=false;if(file.length&&!lecture&&!occupe&&video)setTimeout(vignette,60)};
// la tête de lecture, posée sur la frise déjà dessinée
const tete=t=>{const h=PI.height,d=h/H_,u=X_(t);pf.drawImage(fond,0,0);pf.fillStyle='#fff';pf.fillRect(u-d,0,2*d,h);pf.beginPath();pf.moveTo(u-7*d,0);pf.lineTo(u+7*d,0);pf.lineTo(u,10*d);pf.fill()};
const frise=(t=temps())=>{if($('bas').hidden)return;const w=PI.width,h=PI.height,d=h/H_,hb=h-HAUT.bas*d;if(fond.width!==w||fond.height!==h){fond.width=w;fond.height=h}px.fillStyle='#0C1122';px.fillRect(0,0,w,h);const[fa,fb]=fenetre();
  // règle des temps
  px.textBaseline='middle';px.font=`600 ${13*d}px 'Barlow Condensed',sans-serif`;px.textAlign='left';const pas_=[200,500,1000,2000,5000,10000,15000,30000,60000,120000,300000,600000,1200000,3600000].find(p=>p/(fb-fa)*w>74*d)||7200000;
  for(let u=Math.ceil(fa/pas_)*pas_;u<=fb;u+=pas_){const a=(u-fa)/(fb-fa)*w;px.fillStyle='rgba(169,180,203,.28)';px.fillRect(a,0,d,HAUT.regle*d);px.fillStyle='#A9B4CB';px.fillText(pas_<1000?(u/1000).toFixed(1).replace('.',',')+' s':court(u),a+4*d,9*d)}
  // la bande des morceaux, avec les vignettes
  const hv=(HAUT.bas-6)*d,lv=hv*taille[0]/taille[1],yv=hb+3*d,voulu=[];
  for(const m of clips()){const a=X_(m[0]),b=X_(m[1]-.01);if(b<0||a>w)continue;px.save();px.beginPath();px.roundRect(a+d,yv,Math.max(2,b-a-2*d),hv,6*d);px.clip();px.fillStyle='#27314D';px.fillRect(a,yv,b-a,hv);
    if(video&&lv>4){const pm=(fb-fa)*lv/w,q=[250,500,1000,2000,5000,10000,20000,30000,60000,120000,300000].find(p=>p>=pm*.6)||600000;for(let u=a-((a%lv)+lv)%lv;u<b;u+=lv){if(u+lv<0||u>w)continue;const v=Math.round(ouvre(borne(fa+(u+lv/2)/w*(fb-fa),0,garde()))/q)*q,k=borne(v,0,duree-60),c=vignettes.get(k);if(c)px.drawImage(c,u,yv,lv,hv);else voulu.push(k)}}
    const sel=choix()&&m[0]>=bornes[0]-2&&m[1]<=bornes[1]+2;if(sel){px.fillStyle='rgba(255,210,63,.28)';px.fillRect(a,yv,b-a,hv)}px.restore();px.strokeStyle=sel?'#FFD23F':'#56617F';px.lineWidth=(sel?3:1.5)*d;px.beginPath();px.roundRect(a+d,yv,Math.max(2,b-a-2*d),hv,6*d);px.stroke()}
  file=[...new Set(voulu)];if(file.length)vignette();
  if(choix()){px.fillStyle='rgba(255,210,63,.13)';px.fillRect(X_(bornes[0]),0,X_(bornes[1])-X_(bornes[0]),hb);px.fillStyle='#FFD23F';for(const b of bornes)px.fillRect(X_(b)-d,0,2*d,h)}
  if(choisi){px.fillStyle='rgba(255,255,255,.1)';px.fillRect(X_(choisi.debut),HAUT.regle*d,X_(choisi.fin)-X_(choisi.debut),hb-HAUT.regle*d)}
  if(courbes)for(const[c,k]of[['G',teinte('G')],['D',teinte('D')]]){px.strokeStyle=k;px.lineWidth=1.6*d;px.beginPath();let v=false;for(let i=0;i<F.length;i++){const a=X_(F[i].t);if(a<-20||a>w+20){v=false;continue}if(i&&F[i].t-F[i-1].t>400)v=false;const b=hb-5*d-courbes[c][i]/courbes.max*(hb-68*d);v?px.lineTo(a,b):px.moveTo(a,b);v=true}px.stroke()}
  for(const l of combos()){const a=X_(l[0].t),b=X_(l.at(-1).t);if(b<0||a>w)continue;px.strokeStyle=l.includes(choisi)?'#fff':'#B58CFF';px.lineWidth=5*d;px.lineCap='round';px.beginPath();px.moveTo(a,HAUT.coups*d);px.lineTo(b,HAUT.coups*d);px.stroke();px.lineCap='butt'}
  px.textAlign='center';let fin=-1e9;const xs=choisi?X_(choisi.t):-1e9;
  for(const c of C){const a=X_(c.t);if(a<-40||a>w+40)continue;const s=c===choisi;px.fillStyle=COUL[c.etat];px.beginPath();px.arc(a,HAUT.coups*d,(s?9:6.5)*d,0,7);px.fill();if(c.etat==='valide'&&c.angle==null){px.fillStyle='#0C1122';px.beginPath();px.arc(a,HAUT.coups*d,3.2*d,0,7);px.fill();px.fillStyle=COUL[c.etat]}px.fillRect(a-.75*d,HAUT.coups*d,1.5*d,hb-HAUT.coups*d);if(s||a-fin>84*d&&Math.abs(a-xs)>84*d){px.fillStyle=s?'#fff':'#A9B4CB';px.fillText(`${NOM[c.type]} ${cote(c.main)}`,borne(a,42*d,w-42*d),HAUT.noms*d);fin=a}}
  tete(t);const z=$('defile');z.disabled=!zoom;if(zoom&&document.activeElement!==z)z.value=1000*fa/Math.max(1,garde()-(fb-fa))};
// zoom : autour de la tête de lecture avec les boutons, autour de la souris avec la molette
const cadrer=(a,l)=>{const B=garde();if(l>=B)zoom=null;else{l=Math.max(800,l);a=borne(a,0,B-l);zoom=[a,a+l]}frise()},zoomer=(k,c=serre(temps()))=>{const[a,b]=fenetre();if(c<a||c>b)c=(a+b)/2;const l=Math.max(800,(b-a)*k);cadrer(c-(c-a)/(b-a)*l,l)};
$('zPlus').onclick=()=>zoomer(.5);$('zMoins').onclick=()=>zoomer(2);$('zTout').onclick=()=>{zoom=null;frise()};$('defile').oninput=()=>{const l=zoom?zoom[1]-zoom[0]:garde();cadrer($('defile').value/1000*(garde()-l),l)};
PI.addEventListener('wheel',e=>{e.preventDefault();const[a,b]=fenetre(),dx=e.deltaX||(e.shiftKey?e.deltaY:0);if(dx&&Math.abs(dx)>=Math.abs(e.shiftKey?0:e.deltaY)){if(zoom)cadrer(a+dx*(b-a)*.0012,b-a);return}zoomer(Math.exp(e.deltaY*.0018),U_(e))},{passive:false});
// ciseaux
const couper=()=>{const t=Math.round(temps()),m=clipDe(t);if(!m||t-m[0]<80||m[1]-t<80)return;retenir();X=[...X,t].sort((a,b)=>a-b);bornes=[0,duree];refaire()};$('couper').onclick=couper;
let gl=null,glx=0;const poser=e=>{const t=T_(e);if(gl==='tete')aller(t);else if(gl==='a'){bornes[0]=Math.min(t,bornes[1]-100);aller(bornes[0]);maj()}else if(gl==='b'){bornes[1]=Math.max(t,bornes[0]+100);aller(bornes[1]);maj()}else if(gl){bornes=[Math.min(gl.t,t),Math.max(gl.t,t)];aller(t);maj()}};
PI.addEventListener('pointerdown',e=>{jouer(false);const t=T_(e),r=PI.getBoundingClientRect(),y=(e.clientY-r.top)*H_/r.height,k=r.width/PI.width,ec=q=>Math.abs(X_(q)*k-(e.clientX-r.left)),p=C.map(c=>[ec(c.t),c]).sort((m,n)=>m[0]-n[0])[0],bord=choix()&&(ec(bornes[0])<8&&bornes[0]>50?'a':ec(bornes[1])<8&&bornes[1]<duree-50?'b':null);
  if(e.shiftKey)gl={t};else if(p&&p[0]<11&&y>20&&y<58){choisir(p[1]);return}else if(bord)gl=bord;else if(y>H_-HAUT.bas){const m=clipDe(t);if(m)bornes=clips().length<2?[0,duree]:[...m];aller(t);maj();return}else gl='tete';PI.setPointerCapture(e.pointerId);if(gl==='tete')aller(t)});
PI.addEventListener('pointermove',e=>{if(gl)poser(e)});for(const n of['pointerup','pointercancel'])PI.addEventListener(n,()=>{gl=null});
const lireTemps=s=>{const p=s.trim().replace(',','.').split(/[:hm ]+/).filter(Boolean).map(Number);return p.length&&p.every(n=>n>=0)?p.reduce((a,b)=>a*60+b,0)*1000:null};$('allerA').onchange=()=>{const t=lireTemps($('allerA').value);if(t!=null){jouer(false);aller(ouvre(borne(t,0,garde())));if(zoom)cadrer(serre(temps())-(zoom[1]-zoom[0])/2,zoom[1]-zoom[0])}$('allerA').value='';$('allerA').blur()};
/* ---------- lecture ---------- */
let der=0,imVue=-1,dessine=0;const tour=n=>{requestAnimationFrame(tour);const ec=n-der,dt=Math.min(60,ec);der=n;if(!lecture||occupe)return;if(essai&&ec>45)essai.gels++;if(!video)tNu+=dt*vit;else if(methode===3)puiser(dt);let t=temps();const jt=jete(t);if(jt){if(jt[1]>=duree-30){jouer(false);aller(jt[0]);return}aller(jt[1]);if(video&&V.paused)V.play().catch(()=>{});return}const l=boucle&&choisi?passage():[0,duree-20];if(t>=l[1]||t<l[0]-60){if(boucle&&choisi){aller(l[0]);if(video&&V.paused)V.play().catch(()=>{});return}jouer(false);return}let page=false;if(zoom){const u=serre(t),d=zoom[1]-zoom[0];if(u<zoom[0]||u>zoom[1]){zoom=[u,u+d];page=true}}if(page)frise(t);const im=video&&'requestVideoFrameCallback'in V?tImage:t;if(!page&&im===imVue&&n-dessine<120)return;if(essai&&im!==imVue)essai.l.push([n,im]);imVue=im;dessine=n;dessiner(methode===3&&montree?montree.t:t,null,true)};requestAnimationFrame(tour);
$('lire').onclick=()=>jouer(!lecture);$('arr').onclick=()=>pas(-1);$('av').onclick=()=>pas(1);
// boucle : false, 'coup' ou 'combo'
const passage=()=>{const l=boucle==='combo'&&comboDe(choisi);return l?[Math.min(...l.map(c=>c.debut)),Math.max(...l.map(c=>c.fin))]:[choisi.debut,choisi.fin]};
const boucler=m=>{boucle=boucle===m?false:m;$('boucle').setAttribute('aria-pressed',boucle==='coup');$('lireCombo').setAttribute('aria-pressed',boucle==='combo');if(boucle&&choisi){aller(passage()[0]);jouer(true)}else if(m==='combo')jouer(false)};
$('boucle').onclick=()=>boucler('coup');$('lireCombo').onclick=e=>{boucler('combo');if(e.detail)$('lireCombo').blur()};
$('vitesse').onclick=()=>{vit={1:.5,.5:.25,.25:1}[vit];$('vitesse').textContent='×'+String(vit).replace('.',',');V.playbackRate=vit};
addEventListener('keydown',e=>{if($('bas').hidden||occupe||/^(SELECT|INPUT)$/.test(e.target.tagName)&&e.target.type!=='range')return;const k=e.key;
  if((e.ctrlKey||e.metaKey)&&k.toLowerCase()==='z'){defaire();e.preventDefault();return}if(e.ctrlKey||e.metaKey||e.altKey)return;
  const pn=/^Numpad([1-9])$/.exec(e.code||'');if(pn){const q=ANGLES.find(q=>q[2]===pn[1]);if(q)regler({angle:q[0]});e.preventDefault();return}
  if(k===' '){jouer(!lecture)}else if(k==='ArrowLeft')pas(e.shiftKey?-10:-1);else if(k==='ArrowRight')pas(e.shiftKey?10:1);else if(k==='ArrowUp')choisir(suivantA(-1));else if(k==='ArrowDown')choisir(suivantA(1));
  else if(k>='1'&&k<='9')regler({type:TYPES[k-1][0]});else if(k.toLowerCase()==='a')regler({main:devant()});else if(k.toLowerCase()==='r')regler({main:gaucher?'G':'D'});else if(k.toLowerCase()==='l')relier();else if(k==='Enter'&&e.target.tagName!=='BUTTON')juger('valide');else if(k==='Delete'||k==='Backspace')juger('refuse');else if(k.toLowerCase()==='b')$('boucle').click();else if(k.toLowerCase()==='i')$('marqueA').click();else if(k.toLowerCase()==='o')$('marqueB').click();else if(k.toLowerCase()==='x'&&!$('jeter').disabled)$('jeter').click();else if(k.toLowerCase()==='c')couper();else if(k==='+'||k==='=')zoomer(.5);else if(k==='-')zoomer(2);else if(k==='0')$('zTout').click();else return;e.preventDefault()});
/* ---------- fichier ---------- */
const r4=v=>Math.round(v*1e4),MONDE=[0,...PTS.slice(1)];
const versFichier=f=>[f.t,...f.P.flatMap(p=>[r4(p[0]),r4(p[1]),Math.round(p[2]*100)]),...MONDE.flatMap(i=>f.W[i].map(v=>Math.round(v*1e3)))];
const depuisFichier=a=>{const P=Array.from({length:33},(_,i)=>[a[1+i*3]/1e4,a[2+i*3]/1e4,a[3+i*3]/100]),W=Array.from({length:33},()=>[0,0,0]);MONDE.forEach((j,n)=>{W[j]=[0,1,2].map(c=>a[100+n*3+c]/1e3)});return{t:a[0],P,W}};
const travail=()=>({format:'gamera-analyse-1',...(A?{analyse:A.nom}:{}),...(fluide?{lecture:chaque&&Object.keys(chaque).length?{...fluide,test:chaque}:fluide}:{}),cle,video:{nom,largeur:taille[0],hauteur:taille[1],duree},bornes,jetes:J.map(j=>j.map(Math.round)),miroir:$('miroir').checked,garde:gaucher?'gaucher':'droitier',mains:'main : la vraie main du boxeur, G gauche ou D droite ; la main avant est la gauche pour un droitier, la droite pour un gaucher',...(W_&&W_.ips?{filme:{ips:W_.ips}}:{}),angles:'place de la caméra autour du boxeur, vue de dessus, sens horaire : 0 devant lui, 90 à sa droite, 180 derrière, 270 à sa gauche ; absent = pas indiqué',points:'33 points de l’image d’origine, puis '+MONDE.join(' ')+' en 3D',combos:'les coups qui portent le même numéro « combo » s’enchaînent, dans l’ordre du temps',coups:C.map(c=>{const{combo,...q}=c;return comboDe(c)?{...q,combo}:q}),images:F.map(versFichier)});
// le même fichier pour une vidéo qui n'est pas à l'écran
const travailDe=(v,s)=>{const o=[F,C,J,bornes,taille,duree,nom,cle,fluide,$('miroir').checked,gaucher,W_];try{gaucher=s.garde==='gaucher';W_=v;F=s.F;C=s.C;J=s.J||[];taille=s.taille||[0,0];duree=s.duree||s.F.at(-1).t;bornes=s.bornes||[0,duree];nom=v.nom;cle=v.cle;fluide=null;$('miroir').checked=!!s.miroir;return travail()}finally{let m;[F,C,J,bornes,taille,duree,nom,cle,fluide,m,gaucher,W_]=o;$('miroir').checked=m}};
const nomFichier=(n=nom)=>`gamera-analyse-${n.replace(/\.[^.]*$/,'').replace(/[^\p{L}\p{N}]+/gu,'-').slice(0,40)}`;
// Extraire : toute l'analyse dans un seul fichier, à rouvrir plus tard ou sur un autre ordinateur. Les vidéos n'y sont pas, trop lourdes.
$('exporter').onclick=async()=>{if(!A||!(await libre()))return;jouer(false);await garderVite();const videos=[];for(const v of A.videos){const s=await M.lire('travaux',v.id).catch(()=>null);videos.push({nom:v.nom,cle:v.cle,coupes:s&&s.X||[],travail:s&&s.duree?travailDe(v,s):null})}
  const a=document.createElement('a'),u=URL.createObjectURL(new Blob([JSON.stringify({format:'gamera-projet-1',nom:A.nom,cree:A.cree,videos})],{type:'application/json'}));a.href=u;a.download=`${nomFichier(A.nom+'.')}-${heureFichier()}.json`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),20000);$('sGarde').textContent='Analyse extraite dans tes téléchargements. Garde aussi tes vidéos : elles ne sont pas dans le fichier.'};
// envoi direct dans le dépôt privé, si la clé a été mise dans l'atelier du jeu
const majEnvoi=()=>{const c=branche();$('envoyer').hidden=!c;$('envoiNote').textContent=c?`Toutes les vidéos de cette analyse, dans ton dépôt privé « ${c.depot} » : les points et les noms des coups, jamais l’image.`:'Pas encore branché. Pour l’envoyer d’un seul bouton, colle d’abord ta clé : dans le jeu, Réglages, Atelier, « Envoi direct ».'};majEnvoi();addEventListener('storage',majEnvoi);
// toutes les vidéos de l'analyse qui ont changé depuis le dernier envoi, un fichier chacune
$('envoyer').onclick=async()=>{const b=$('envoyer');if(!A||!(await libre()))return;jouer(false);b.disabled=true;await garderVite();const ici_=W_,l=A.videos.filter(v=>v.faite&&!(v.envoye>=(v.modifie||1)));let n=0,x_='';
  try{for(const v of l){b.textContent=l.length>1?`Envoi ${n+1} sur ${l.length}…`:'Envoi…';let d;if(v===ici_)d=travail();else{const s=await M.lire('travaux',v.id);if(!s||!s.F||!s.F.length)continue;d=travailDe(v,s)}const quand=Date.now();await envoyer(`${nomFichier(v.nom)}-${heureFichier()}.json`,d);v.envoye=quand;n++}
    x_=n?`${n>1?pluriel(n,'vidéo')+' rangées':'C’est rangé'} dans ton dépôt privé.`:'Déjà envoyé : rien n’a changé depuis.';b.textContent=n?'Envoyé ✓':'Déjà envoyé ✓';setTimeout(()=>{b.textContent='Envoyer'},4000)}catch(e){b.textContent='Envoyer';x_=(n?pluriel(n,'vidéo')+' envoyée'+(n>1?'s':'')+', puis : ':'')+enClair(e)}
  $('envoiNote').textContent=x_;await noter();b.disabled=false};
addEventListener('beforeunload',e=>{if(occupe)e.preventDefault()});
if(new URL(location.href).searchParams.has('test'))window.__t={etat:()=>({J,bornes,F:F.length,C,choisi,annuler:annuler.length}),F:()=>F};
M.reprendreAnciens().catch(e=>console.warn('[analyses]',e)).then(accueil);
/* ---------- nouvelle version ---------- la page peut rester ouverte longtemps : elle regarde si le site a changé. Le travail est gardé avant de recharger. */
const ICI=+new URL(import.meta.url).searchParams.get('v');let tVersion=0;
const verifierVersion=async()=>{if(Date.now()-tVersion<60000)return;tVersion=Date.now();try{const h=await(await fetch('analyse.html',{cache:'no-store'})).text(),v=+(/analyse\.js\?v=(\d+)/.exec(h)||[])[1];if(v>ICI)$('nouvelleVersion').hidden=false}catch(e){}};
$('recharger').onclick=async()=>{if(!(await libre()))return;await garderVite();location.reload()};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)verifierVersion()});setInterval(verifierVersion,600000);verifierVersion();
