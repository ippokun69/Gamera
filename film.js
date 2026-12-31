// Filme un combat entier, si le joueur l'a demandé : à gauche le jeu, à droite sa caméra avec le squelette vu par l'IA, et en bas ce
// que le jeu a compris. Le film se fabrique et reste dans le navigateur. Rien n'est envoyé : le joueur le télécharge s'il veut.
const L=1280,H=540,G_=960,NOMS={'direct-tete':'direct tête','direct-corps':'direct corps','crochet-tete':'crochet tête','crochet-corps':'crochet corps',uppercut:'uppercut tête','uppercut-corps':'uppercut corps'};
const POST={garde:'normale',tete:'renforcée (visage)',teteG:'tempe gauche',teteD:'tempe droite',corps:'ventre',corpsG:'côté gauche',corpsD:'côté droit',relache:'bras relâchés'};
const OS=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24]];
export const possible=()=>typeof MediaRecorder!=='undefined'&&!!HTMLCanvasElement.prototype.captureStream;
export function creerFilm(){
  const cv=document.createElement('canvas');cv.width=L;cv.height=H;const x=cv.getContext('2d',{alpha:false});
  let rec=null,morceaux=[],t0=0,der=0,lignes=[],evts=[],vuF=null,vuD=null,vuA=null,vuP=null,fini=null;
  const note=(t,coul)=>{lignes.unshift({t,coul,h:((performance.now()-t0)/1000).toFixed(1)});lignes.length=Math.min(9,lignes.length)};
  return{
    get actif(){return!!rec},evenements:()=>evts,
    commencer(){
      this.arreter();if(!possible())return false;morceaux=[];lignes=[];evts=[];vuF=vuD=vuA=null;t0=performance.now();der=0;
      const type=['video/mp4;codecs=avc1.42E01F','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(m=>MediaRecorder.isTypeSupported(m));
      try{rec=new MediaRecorder(cv.captureStream(30),{mimeType:type,videoBitsPerSecond:2200000})}catch(e){rec=null;return false}
      const r=rec;fini=new Promise(ok=>{r.ondataavailable=e=>{if(e.data.size)morceaux.push(e.data)};r.onstop=()=>ok(morceaux.length?new Blob(morceaux,{type:r.mimeType||type}):null);r.onerror=()=>ok(null)});
      r.start(1000);return true;
    },
    impact(c,force){if(!rec)return;evts.push({t:Math.round(performance.now()-t0),quoi:'joycon',main:c,force:+force.toFixed(1)});note(`Joy-Con ${c} : ${force.toFixed(1)} g`,'#8FD3FF')},
    // à appeler juste après le dessin du jeu, dans la même image
    image({fond,jeu,camera,points,camera2,points2,B,posture}){
      if(!rec||rec.state!=='recording')return;const n=performance.now();if(n-der<28)return;der=n;
      x.fillStyle='#10152a';x.fillRect(0,0,L,H);
      const place=c=>{if(!c||!c.width)return;const k=Math.min(G_/c.width,H/c.height),w=c.width*k,h=c.height*k;x.drawImage(c,(G_-w)/2,(H-h)/2,w,h)};place(fond);place(jeu);
      const cw=L-G_,ch=cw*.75;
      if(camera&&camera.videoWidth){x.save();x.translate(L,0);x.scale(-1,1);x.drawImage(camera,0,0,cw,ch);x.restore()}
      if(points){x.strokeStyle='#7CFF9B';x.lineWidth=2.5;x.beginPath();for(const[a,b]of OS){const p=points[a],q=points[b];if(!p||!q||p.v<.3||q.v<.3)continue;x.moveTo(G_+p.x*cw,p.y*ch);x.lineTo(G_+q.x*cw,q.y*ch)}x.stroke()}
      // la deuxième caméra, en plus petit, en bas à droite
      const deux=!!(camera2&&camera2.videoWidth),w2=212,h2=deux?Math.round(w2*camera2.videoHeight/camera2.videoWidth):0,x2=L-w2-6,y2=H-h2-6;
      if(deux){x.save();x.translate(L-6,0);x.scale(-1,1);x.drawImage(camera2,0,y2,w2,h2);if(points2){x.strokeStyle='#8FD3FF';x.lineWidth=2;x.beginPath();for(const[a,b]of OS){const p=points2[a],q=points2[b];if(p[2]<.3||q[2]<.3)continue;x.moveTo(p[0]*w2,y2+p[1]*h2);x.lineTo(q[0]*w2,y2+q[1]*h2)}x.stroke()}x.restore()}
      const f=B.frappe,d=B.dernier;
      if(f&&f!==vuF){vuF=f;evts.push({t:Math.round(n-t0),quoi:'coup',main:f.cote<0?'G':'D',type:f.type,plein:f.plein,force:+f.force.toFixed(1)});note(`${f.cote<0?'G':'D'} ${NOMS[f.type]}${f.plein?'':' (mi-chemin)'}`,'#FFD23F')}
      if(d&&d!==vuD){vuD=d;evts.push({t:Math.round(n-t0),quoi:'resultat',main:d.cote<0?'G':'D',type:d.type,resultat:d.quoi});note(`   → ${d.quoi}`,'#9BE870')}
      if(posture&&posture!==vuP){vuP=posture;evts.push({t:Math.round(n-t0),quoi:'garde',posture});note(`Garde : ${POST[posture]||posture}`,'#C9D3E4')}
      const at=B.derAtt;if(at&&at!==vuA){vuA=at;evts.push({t:Math.round(n-t0),quoi:'attaque',type:at.type,main:at.cote<0?'G':'D',resultat:at.quoi,comment:at.comment});note(`Lui : ${NOMS[at.type]} → ${at.comment}`,'#FF9D94')}
      x.font='600 17px sans-serif';x.textBaseline='top';x.fillStyle='#fff';x.fillText(`${((n-t0)/1000).toFixed(1)} s`,G_+10,ch+8);lignes.forEach((l,i)=>{if(deux&&ch+34+i*28+22>y2)return;x.globalAlpha=1-i*.09;x.fillStyle=l.coul;x.fillText(`${l.h}  ${l.t}`,G_+10,ch+34+i*28)});x.globalAlpha=1;
    },
    pause(on){if(rec)try{on&&rec.state==='recording'?rec.pause():!on&&rec.state==='paused'&&rec.resume()}catch(e){}},
    // renvoie le film (Blob), ou null
    async arreter(){if(!rec)return null;const r=rec;rec=null;try{r.stop()}catch(e){return null}return fini}
  };
}
