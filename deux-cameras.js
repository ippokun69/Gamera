// Enregistre le corps vu par deux caméras à la fois. Avec deux points de vue, on peut calculer la vraie profondeur de chaque geste :
// c'est ce qui sert ensuite à mieux entraîner le jeu, qui lui continue de fonctionner avec une seule caméra.
const VERSION='0.10.14',B=self.__iaTest||{bibli:`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/vision_bundle.mjs`,wasm:`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`,modele:n=>`https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_${n}/float16/latest/pose_landmarker_${n}.task`};
const $=i=>document.getElementById(i),OS=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[0,11],[0,12]];
const attendre=ms=>new Promise(r=>setTimeout(r,ms));let ac=null;const bip=(f,d=.09)=>{try{ac=ac||new AudioContext();const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;g.gain.value=.08;o.connect(g).connect(ac.destination);o.start();g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+d);o.stop(ac.currentTime+d)}catch(e){}};
// Chaque ligne : ce qui est demandé, combien de fois, et la durée de chaque essai en secondes
export const COMPLET=[
  ['bras','Lève vite les deux bras','puis redescends-les',3,2.2],['garde','En garde','ne bouge plus',1,4],
  ...[['direct-tete','Direct à la tête'],['direct-corps','Direct au corps'],['crochet-tete','Crochet à la tête'],['crochet-corps','Crochet au corps'],['uppercut','Uppercut']].flatMap(([t,n])=>[['G','gauche'],['D','droite']].map(([b,m])=>[`${t}-${b}`,`${n}, ${m}`,'puis reviens en garde',4,1.8])),
  ['suite-1','Gauche, droite','enchaîne les deux directs',3,2.6],['suite-2','Gauche, droite, crochet gauche','enchaîne',3,3],
  ['esquive-G','Penche la tête à gauche','puis reviens',3,2],['esquive-D','Penche la tête à droite','puis reviens',3,2],['baisse','Baisse-toi','puis remonte',3,2.2],
  ['garde-tete','Protège ta tête','tiens la position',1,3],['garde-corps','Protège ton ventre','tiens la position',1,3],['garde-corpsG','Protège ton côté gauche','tiens la position',1,3],['garde-corpsD','Protège ton côté droit','tiens la position',1,3],['relache','Relâche les bras','tiens la position',1,3],
  ['bras','Lève vite les deux bras','puis redescends-les',3,2.2]
];
// Les animations à refaire : à chaque fois on part de la garde normale, on tient un peu, et on y revient
export const ANIMATIONS=[
  ['bras','Lève vite les deux bras','puis redescends-les',3,2.2],['garde','Garde normale','ne bouge plus',1,4],
  ['garde-tete','Garde renforcée','monte les deux gants sur ton visage, tiens, reviens en garde',4,3],
  ['garde-teteG','Protège ta tempe gauche','bras gauche contre la tête, tiens, reviens',3,3],['garde-teteD','Protège ta tempe droite','bras droit contre la tête, tiens, reviens',3,3],
  ['garde-corps','Protège ton ventre','les deux mains sur le ventre, tiens, reviens',4,3],
  ['garde-corpsG','Protège ton côté gauche','penche-toi un peu, coude gauche sur les côtes, reviens',3,3],['garde-corpsD','Protège ton côté droit','penche-toi un peu, coude droit sur les côtes, reviens',3,3],
  ['crochet-corps-G','Crochet au corps, gauche','bien complet, pas trop vite, puis en garde',5,2.4],['crochet-corps-D','Crochet au corps, droite','bien complet, pas trop vite, puis en garde',5,2.4],
  ['direct-corps-G','Direct au corps, gauche','plie les genoux, puis en garde',4,2.2],
  ['direct-lent-G','Direct gauche au ralenti','tends le bras doucement, puis reviens',3,3],['direct-lent-D','Direct droit au ralenti','tends le bras doucement, puis reviens',3,3],
  ['esquive-G','Penche la tête à gauche','puis reviens',3,2.4],['esquive-D','Penche la tête à droite','puis reviens',3,2.4],['baisse','Baisse-toi','puis remonte',3,2.4],['recul','Recule le buste','puis reviens',3,2.4],
  ['touche-tete','Fais comme si tu prenais un coup à la tête','puis reviens en garde',3,2.4],['touche-corps','Fais comme si tu prenais un coup au ventre','puis reviens en garde',3,2.4],
  ['sonne','Fais comme si tu étais sonné','titube un peu, bras qui tombent',2,4],['appuis','Sautille sur place, en garde','petits pas de boxeur',1,6],['relache','Relâche les bras et souffle','',1,4],['victoire','Lève les bras, tu as gagné !','',1,4]
];
let PROGRAMME=ANIMATIONS;$('liste').addEventListener('change',()=>{PROGRAMME=$('liste').value==='complet'?COMPLET:ANIMATIONS});
const CAM=[0,1].map(i=>({i,v:Object.assign(document.createElement('video'),{muted:true,playsInline:true}),x:$('c'+i).getContext('2d'),ia:null,flux:null,der:-1,P:null,n:0,ips:0,ms:0,images:[],vis:{G:0,D:0}}));
let enCours=false,note_=false,t0=0,etapes=[],fichier=null,pret=false,tI=0,outils=null;
const lister=async()=>{const l=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput');for(const c of CAM){const s=$('s'+c.i),avant=s.value;s.innerHTML='<option value="">Choisir une caméra…</option>'+l.map((d,k)=>`<option value="${d.deviceId}">${(d.label||'Caméra '+(k+1)).replace(/[<&]/g,'')}</option>`).join('');s.value=avant&&l.some(d=>d.deviceId===avant)?avant:l[c.i]?l[c.i].deviceId:''}return l};
const ouvrir=async c=>{
  c.flux?.getTracks().forEach(t=>t.stop());c.flux=null;c.P=null;const id=$('s'+c.i).value;if(!id)return;
  try{c.flux=await navigator.mediaDevices.getUserMedia({video:{deviceId:{exact:id},width:{ideal:640},height:{ideal:480},frameRate:{ideal:30}},audio:false});c.v.srcObject=c.flux;await c.v.play();$('e'+c.i).textContent=''}
  catch(e){$('e'+c.i).textContent='Cette caméra ne s’ouvre pas : '+(e.name==='NotReadableError'?'elle est déjà utilisée par un autre programme.':e.message)}
};
$('bOuvrir').addEventListener('click',async()=>{
  $('bOuvrir').disabled=true;$('info').textContent='Ouverture…';
  try{
    // une première ouverture donne l'autorisation, et le nom des caméras avec
    const f=await navigator.mediaDevices.getUserMedia({video:true});f.getTracks().forEach(t=>t.stop());const l=await lister();
    if(l.length<2)$('info').textContent='Une seule caméra trouvée. Branche ou connecte la deuxième, puis recommence.';
    await ouvrir(CAM[0]);await ouvrir(CAM[1]);
    if(!outils){$('info').textContent='Chargement de l’IA…';const m=await import(B.bibli),w=await m.FilesetResolver.forVisionTasks(B.wasm);outils=true;for(const c of CAM){const faire=(d,n)=>m.PoseLandmarker.createFromOptions(w,{baseOptions:{modelAssetPath:B.modele(n),delegate:d},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.5,minPosePresenceConfidence:.4,minTrackingConfidence:.5});try{c.ia=await faire('GPU','heavy')}catch(e){c.ia=await faire('CPU','lite')}}requestAnimationFrame(boucle);setInterval(suivre,1000)}
    if(l.length>1)$('info').textContent='';
  }catch(e){$('info').textContent='Caméra refusée ou absente : '+e.message}
  $('bOuvrir').disabled=false;$('bOuvrir').textContent='Chercher à nouveau';
});
for(const c of CAM)$('s'+c.i).addEventListener('change',()=>ouvrir(c));navigator.mediaDevices?.addEventListener?.('devicechange',lister);
// Avant de commencer, on dit ce que chaque caméra voit mal. La visibilité est lissée sur une seconde environ.
const conseil=c=>{if(!c.P)return'recule ou recentre-toi';const m=[['G','gauche'],['D','droit']].filter(([k])=>c.vis[k]<.5).map(x=>x[1]);
  if(m.length===2)return'⚠️ tes deux bras sont mal vus : lève les poings, ou recule';if(m.length)return`⚠️ bras ${m[0]} caché : la caméra est trop de profil, rapproche-la de l’autre`;
  if([15,16,23,24].some(k=>{const p=c.P[k];return p.x<.02||p.x>.98||p.y<.02||p.y>.98}))return'⚠️ une main ou une hanche sort de l’image : recule';return'✅ bien placée'};
const suivre=()=>{for(const c of CAM){c.ips=c.n;c.n=0;if(c.flux)$('e'+c.i).textContent=`${c.P?'Corps vu':'Corps pas vu'} · ${c.ips} images/s · ${conseil(c)}`}
  pret=CAM.every(c=>c.flux&&c.P)&&$('s0').value!==$('s1').value;$('bGo').disabled=!pret||enCours;if($('s0').value&&$('s0').value===$('s1').value)$('info').textContent='Choisis deux caméras différentes.'};
const boucle=()=>{requestAnimationFrame(boucle);for(const c of CAM){
  if(!c.ia||!c.flux||c.v.readyState<2||c.v.currentTime===c.der)continue;c.der=c.v.currentTime;const n=performance.now();tI=Math.max(tI+.01,n);let r;try{r=c.ia.detectForVideo(c.v,tI)}catch(e){continue}c.ms=performance.now()-n;c.n++;
  const l=r.landmarks&&r.landmarks[0],w=r.worldLandmarks&&r.worldLandmarks[0];c.P=l?l.map(q=>({x:q.x,y:q.y,v:q.visibility??1})):null;if(c.P)for(const[k,a,b]of[['G',13,15],['D',14,16]])c.vis[k]+=(Math.min(c.P[a].v,c.P[b].v)-c.vis[k])*.04;
  const x=c.x,W=640,H=480;x.save();x.translate(W,0);x.scale(-1,1);x.drawImage(c.v,0,0,W,H);if(c.P){x.strokeStyle='#7CFF9B';x.lineWidth=4;x.beginPath();for(const[a,b]of OS){const p=c.P[a],q=c.P[b];if(p.v<.3||q.v<.3)continue;x.moveTo(p.x*W,p.y*H);x.lineTo(q.x*W,q.y*H)}x.stroke()}x.restore();
  // en millièmes ; le repère n'est pas en miroir, contrairement au jeu
  if(note_&&l)c.images.push([Math.round(n-t0),...l.flatMap(q=>[Math.round(q.x*1e4),Math.round(q.y*1e4),Math.round((q.visibility??1)*100)]),...(w?[11,12,13,14,15,16,23,24].flatMap(k=>[Math.round(w[k].x*1e3),Math.round(w[k].y*1e3),Math.round(w[k].z*1e3)]):[])]);
}};
$('bGo').addEventListener('click',async()=>{
  enCours=true;fichier=null;etapes=[];for(const c of CAM)c.images=[];$('bGo').disabled=true;$('bFichier').hidden=true;$('bStop').hidden=false;$('aide').hidden=true;$('suite').textContent='Mets-toi en place';for(let i=8;i>0&&enCours;i--){$('consigne').textContent=i;bip(i<4?520:360);await attendre(1000)}
  t0=performance.now();note_=enCours;const total=PROGRAMME.reduce((a,p)=>a+p[3]*p[4]*1000+1800,0);let fait=0;const barre=$('barre').firstElementChild;
  for(const[id,gros,petit,fois,duree]of PROGRAMME){if(!enCours)break;$('consigne').textContent=gros;$('suite').textContent=petit+(fois>1?` · ${fois} fois, au bip`:'');bip(440,.2);await attendre(1800);
    for(let k=0;k<fois&&enCours;k++){etapes.push({id,n:k+1,t:Math.round(performance.now()-t0),duree:duree*1000});bip(880,.12);if(fois>1)$('suite').textContent=`${k+1} / ${fois}`;await attendre(duree*1000)}
    fait+=fois*duree*1000+1800;barre.style.width=100*fait/total+'%'}
  const complet=enCours;enCours=note_=false;$('bStop').hidden=true;$('aide').hidden=false;
  if(CAM.every(c=>c.images.length>60)){fichier={format:'gamera-deux-cameras-1',date:new Date().toISOString(),complet,cameras:CAM.map(c=>({nom:$('s'+c.i).selectedOptions[0]?.textContent||'',largeur:c.v.videoWidth,hauteur:c.v.videoHeight,ips:c.ips,images:c.images})),etapes};$('bFichier').hidden=false;$('consigne').textContent='C’est fini, merci !';$('suite').textContent='Télécharge le fichier et envoie-le à Claude'}
  else{$('consigne').textContent='Pas assez d’images';$('suite').textContent='Vérifie que ton corps est vu par les deux caméras, puis recommence'}
  bip(700,.3);
});
$('bStop').addEventListener('click',()=>{enCours=false});
$('bFichier').addEventListener('click',()=>{if(!fichier)return;const a=document.createElement('a'),u=URL.createObjectURL(new Blob([JSON.stringify(fichier)],{type:'application/json'}));a.href=u;a.download=`gamera-deux-cameras-${fichier.date.slice(0,16).replace(/[:T]/g,'-')}.json`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),9000)});
