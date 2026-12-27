// L'IA tourne ici, à part : l'affichage et les Joy-Con ne l'attendent jamais. Les images restent dans le navigateur.
self.dbg=()=>{};
let v=null,f=null,L=null,tp=0;
const mode=m=>m==='GPU'?{delegate:'GPU',canvas:new OffscreenCanvas(1,1)}:{delegate:'CPU'};
const creer=async m=>{
  if(!v){v=await import(m.bibli);f=await v.FilesetResolver.forVisionTasks(m.wasm)}
  const{delegate,canvas}=mode(m.mode),n=await v.PoseLandmarker.createFromOptions(f,{baseOptions:{modelAssetPath:m.modele,delegate},...(canvas?{canvas}:{}),runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.5,minPosePresenceConfidence:.4,minTrackingConfidence:.5});
  const a=L;L=n;try{a?.close()}catch(e){}
};
let file=Promise.resolve();
self.onmessage=e=>{const m=e.data;file=file.then(async()=>{
  if(m.type==='creer'){try{await creer(m);postMessage({type:'pret',id:m.id})}catch(x){postMessage({type:'pret',id:m.id,erreur:String(x&&x.message||x)})}return}
  const t=performance.now();
  try{tp=Math.max(tp+1,m.t);const r=L.detectForVideo(m.image,tp),p=r.landmarks&&r.landmarks[0],w=r.worldLandmarks&&r.worldLandmarks[0];
    postMessage({type:'pose',t:m.t,ms:performance.now()-t,p:p?p.map(q=>[q.x,q.y,q.visibility??1]):null,w:w?w.map(q=>[q.x,q.y,q.z]):null})}
  catch(x){postMessage({type:'pose',t:m.t,ms:0,p:null,erreur:String(x&&x.message||x)})}
  finally{try{m.image.close()}catch(x){}}
})};
