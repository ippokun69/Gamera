// Deuxième caméra, facultative. Le jeu ne s'en sert pas pour jouer : pendant un combat filmé, elle note seulement les points du
// corps vus sous un autre angle. Avec les deux points de vue, on calcule ensuite la vraie profondeur, pour entraîner l'IA.
// Aucune image n'est gardée ni envoyée.
export const possible=()=>'Worker' in self&&'OffscreenCanvas' in self&&'createImageBitmap' in self&&!!navigator.mediaDevices?.enumerateDevices;
export function creerSeconde(base){
  const v=Object.assign(document.createElement('video'),{muted:true,playsInline:true});let flux=null,ia=null,pret=false,libre=true,envoi=0,der=-1,noter=null,vu=0,n=0,ips=0,tI=0,nom='',minuteur=0,dernier=0;
  const recu=e=>{const m=e.data;if(m.type==='pret'){pret=!m.erreur;libre=true;return}libre=true;if(m.p){dernier=performance.now();n++;vu+=(Math.min(...[11,12,15,16].map(i=>m.p[i][2]))-vu)*.08;if(noter)noter(m.t,m.p,m.w)}else vu*=.92};
  const boucle=()=>{
    if(!flux)return;if(v.requestVideoFrameCallback)v.requestVideoFrameCallback(boucle);else requestAnimationFrame(boucle);
    const t=performance.now();if(t-minuteur>1000){ips=n;n=0;minuteur=t}
    // seulement pendant un enregistrement, ou deux fois par seconde pour savoir si elle voit le joueur ; jamais plus de 30 images/s
    if(!pret||!libre&&t-envoi<3000||t-envoi<(noter?30:450)||v.readyState<2||v.currentTime===der)return;der=v.currentTime;libre=false;envoi=t;tI=t;createImageBitmap(v).then(image=>ia.postMessage({type:'image',image,t:tI},[image])).catch(()=>{libre=true});
  };
  return{
    get active(){return!!flux},get nom(){return nom},get ips(){return ips},get voit(){return!!flux&&performance.now()-dernier<1500},taille:()=>[v.videoWidth,v.videoHeight],
    async lister(sauf){const l=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput'&&d.deviceId&&d.deviceId!==sauf);return l.map(d=>({id:d.deviceId,nom:d.label||'Caméra'}))},
    async ouvrir(id,n_){
      this.fermer();flux=await navigator.mediaDevices.getUserMedia({video:{deviceId:{exact:id},width:{ideal:640},height:{ideal:480},frameRate:{ideal:30}},audio:false});nom=n_||flux.getVideoTracks()[0].label;v.srcObject=flux;await v.play();
      flux.getVideoTracks()[0].addEventListener('ended',()=>{flux=null});
      if(!ia){ia=new Worker(new URL('./ia.js?v=70',import.meta.url));ia.onmessage=recu;ia.onerror=()=>{pret=false};ia.postMessage({type:'creer',id:1,mode:'GPU',modele:base.modele('heavy'),bibli:base.bibli,wasm:base.wasm})}
      boucle();
    },
    fermer(){flux?.getTracks().forEach(t=>t.stop());flux=null;noter=null;v.srcObject=null},
    // f(t, points, points en 3D) à chaque image, ou null pour arrêter
    ecouter(f){noter=f}
  };
}
