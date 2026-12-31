// Détection du corps avec MediaPipe Pose Landmarker (dans le navigateur, rien n'est envoyé).
// L'IA tourne dans un « worker » (ia.js). Si le navigateur ne le permet pas, elle tourne dans la page.
// Chaque résultat : épaules, hanches et nez en coordonnées 0..1 (x déjà inversé en miroir), avec l'heure de l'image.
const VERSION='0.10.14';export const BASE=self.__iaTest||{bibli:`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/vision_bundle.mjs`,wasm:`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`,modele:n=>`https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_${n}/float16/1/pose_landmarker_${n}.task`};
export const MOBILE=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
export let modele=MOBILE?'lite':'full',cadence=30,mode='',duree=0,apart=false;
try{const m=localStorage.getItem('c3c-modele2'),c=+localStorage.getItem('c3c-cadence');if(!MOBILE&&['lite','full','heavy'].includes(m))modele=m;// un téléphone garde toujours le modèle rapide
  if(c===60)cadence=60}catch(e){}
if(typeof globalThis.dbg!=='function')globalThis.dbg=(...m)=>console.warn('[MediaPipe]',...m);

let ouvrier=null,attente=new Map(),id=0,libre=true,envoi=0,surPose=()=>{},PL=null,fileset=null,ici=null,erreurs=0,secours=false;
export const quandPose=f=>{surPose=f};
const demande=(m,n)=>new Promise((ok,non)=>{const k=++id,fin=setTimeout(()=>{attente.delete(k);non(new Error('délai dépassé'))},60000);attente.set(k,e=>{clearTimeout(fin);e?non(new Error(e)):ok()});ouvrier.postMessage({type:'creer',id:k,mode:m,modele:BASE.modele(n),bibli:BASE.bibli,wasm:BASE.wasm})});
const creerIci=async(m,n)=>{
  if(!PL){const v=await import(BASE.bibli);PL=v.PoseLandmarker;fileset=await v.FilesetResolver.forVisionTasks(BASE.wasm)}
  const nv=await PL.createFromOptions(fileset,{baseOptions:{modelAssetPath:BASE.modele(n),delegate:m},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.5,minPosePresenceConfidence:.4,minTrackingConfidence:.5});
  try{ici?.close?.()}catch(e){}ici=nv;
};
const creer=async(m,n)=>{await(ouvrier?demande(m,n):creerIci(m,n));mode=m;modele=n;erreurs=0};
const recu=e=>{
  const m=e.data;if(m.type==='pret'){const f=attente.get(m.id);attente.delete(m.id);f?.(m.erreur);return}
  libre=true;if(m.erreur){echec();return}
  duree=m.ms;surPose(lire(m.p,m.w),m.t);
};
// Plusieurs erreurs de suite sur la carte graphique : on essaie un modèle plus léger, puis le processeur.
const echec=async()=>{
  if(++erreurs<4||secours)return;secours=true;
  try{if(mode==='GPU'&&modele==='heavy')await creer('GPU','full');else if(mode==='GPU')await creer('CPU','lite')}catch(e){}
  secours=false;
};

export async function chargerIA(){
  // La carte graphique est bien plus rapide : le processeur ne sert que si elle échoue, ou si le joueur l'a choisi.
  let pref=null;try{pref=localStorage.getItem('c3c-ia2')}catch(e){}
  const essais=pref==='CPU'?[['CPU',modele==='heavy'?'full':modele]]:[['GPU',modele],['CPU','lite']];
  if('Worker' in self&&'OffscreenCanvas' in self&&'createImageBitmap' in self){
    try{ouvrier=new Worker(new URL('./ia.js?v=105.91',import.meta.url));ouvrier.onmessage=recu;ouvrier.onerror=()=>{for(const f of attente.values())f('worker');attente.clear()};
      for(const[m,n]of essais)try{await creer(m,n);apart=true;return}catch(e){console.warn('[IA à part]',m,e)}
    }catch(e){}
    try{ouvrier?.terminate()}catch(e){}ouvrier=null;
  }
  let der;for(const[m,n]of essais)try{await creer(m,n);return}catch(e){der=e}
  throw der;
}
// id : la caméra principale déjà utilisée, pour ne pas la confondre avec une deuxième caméra branchée plus tard
export async function ouvrirCamera(video,id=null){
  const flux=await navigator.mediaDevices.getUserMedia({video:{...(id?{deviceId:{ideal:id}}:{facingMode:'user'}),width:{ideal:MOBILE?480:640},height:{ideal:MOBILE?360:480},frameRate:{ideal:MOBILE?30:cadence}},audio:false});
  video.srcObject=flux;video.setAttribute('playsinline','');await video.play();
}
const lire=(l,w)=>{
  if(!l)return null;const P=l.map(q=>({x:1-q[0],y:q[1],v:q[2]})),eg=P[11],ed=P[12],hg=P[23],hd=P[24];
  // Les épaules suffisent : les pieds, et même les hanches, peuvent sortir du champ.
  if(Math.min(eg.v,ed.v)<.4)return null;
  return{nez:P[0],epaules:{x:(eg.x+ed.x)/2,y:(eg.y+ed.y)/2,l:Math.hypot(eg.x-ed.x,eg.y-ed.y)},hanches:Math.min(hg.v,hd.v)>.5?{x:(hg.x+hd.x)/2,y:(hg.y+hd.y)/2}:null,points:P,monde:w?w.map(q=>({x:q[0],y:q[1],z:q[2]})):null};
};
// Envoie l'image à l'IA. Renvoie faux si elle travaille encore : on lui donnera alors l'image la plus récente.
export function envoyer(video,t){
  if(video.readyState<2||!video.videoWidth||secours)return false;
  if(ouvrier){
    if(!libre&&performance.now()-envoi<3000)return false;libre=false;envoi=performance.now();
    createImageBitmap(video).then(image=>ouvrier.postMessage({type:'image',image,t},[image])).catch(()=>{libre=true});return true;
  }
  if(!ici)return false;const a=performance.now();
  try{const r=ici.detectForVideo(video,a),l=r.landmarks&&r.landmarks[0],w=r.worldLandmarks&&r.worldLandmarks[0];duree=performance.now()-a;surPose(lire(l&&l.map(q=>[q.x,q.y,q.visibility??1]),w&&w.map(q=>[q.x,q.y,q.z])),t)}catch(e){echec()}
  return true;
}
export async function changerMode(m){await creer(m,m==='CPU'&&modele==='heavy'?'full':modele);try{localStorage.setItem('c3c-ia2',m)}catch(e){}}
// Change de modèle sans perdre le précédent si le nouveau ne se charge pas.
export async function changerModele(n){if(n===modele&&mode)return true;try{await creer(mode||'GPU',n);return true}catch(e){return false}}
export async function changerCadence(video,ips){cadence=ips;try{await video.srcObject.getVideoTracks()[0].applyConstraints({frameRate:{ideal:ips}})}catch(e){}}
export function retenir(){try{localStorage.setItem('c3c-modele2',modele);localStorage.setItem('c3c-cadence',cadence)}catch(e){}}
