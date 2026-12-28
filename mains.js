// Essai « regarder les poings » : l'outil des mains de MediaPipe tourne ici, à part, pour ne jamais ralentir le suivi du corps.
self.dbg=()=>{};let L=null,tp=0;
self.onmessage=async e=>{const m=e.data;
  if(m.type==='creer'){try{const v=await import(m.bibli),f=await v.FilesetResolver.forVisionTasks(m.wasm),o=d=>({baseOptions:{modelAssetPath:m.modele,delegate:d},...(d==='GPU'?{canvas:new OffscreenCanvas(1,1)}:{}),runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.4,minHandPresenceConfidence:.4,minTrackingConfidence:.4});
      try{L=await v.HandLandmarker.createFromOptions(f,o('GPU'))}catch(x){L=await v.HandLandmarker.createFromOptions(f,o('CPU'))}postMessage({type:'pret'})}catch(x){postMessage({type:'pret',erreur:String(x&&x.message||x)})}return}
  const t=performance.now();
  try{tp=Math.max(tp+1,m.t);const r=L.detectForVideo(m.image,tp),c=r.handedness||r.handednesses||[];
    postMessage({type:'mains',t:m.t,ms:performance.now()-t,mains:(r.landmarks||[]).map((l,i)=>({c:c[i]&&c[i][0]?c[i][0].categoryName:'',l:l.map(q=>[q.x,q.y]),w:(r.worldLandmarks&&r.worldLandmarks[i]||[]).map(q=>[q.x,q.y,q.z])}))})}
  catch(x){postMessage({type:'mains',t:m.t,ms:0,mains:[],erreur:String(x&&x.message||x)})}
  finally{try{m.image.close()}catch(x){}}
};
