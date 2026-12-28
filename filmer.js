// Filmer depuis la page d'analyse. L'application Caméra de Windows ne donnait que 17,6 images par seconde sur le PC de l'auteur :
// c'était le mode 720p de sa webcam, qui donne 30 en 2560×1440. On mesure donc le vrai rythme et on essaie d'autres tailles si la caméra ne suit pas. Rien n'est envoyé, et aucun lieu n'est noté.
const $=i=>document.getElementById(i),TAILLES={720:[1280,720],1080:[1920,1080],480:[640,480],1440:[2560,1440]},ORDRE=['720','1080','480','1440'],CLE='gamera-filmer';
const FORMATS=['video/webm;codecs=vp8','video/webm','video/mp4;codecs=avc1.42E01F','video/mp4'],attendre=ms=>new Promise(r=>setTimeout(r,ms));
export function creerFilmer({surVideo}){
  const v=$('filmVue');let flux=null,taille='720',auto=true,cam='',tour=0,ips=0,enr=null,annule=false,bip=null,t0=0,seconde=0,images=0,vues=[];
  try{const m=JSON.parse(localStorage.getItem(CLE)||'{}');cam=m.cam||'';if(TAILLES[m.taille]){taille=m.taille;auto=!!m.auto}for(const i of['filmDelai','filmDuree'])if(m[i])$(i).value=m[i]}catch(e){}
  const garder=()=>{try{localStorage.setItem(CLE,JSON.stringify({cam,taille,auto,filmDelai:$('filmDelai').value,filmDuree:$('filmDuree').value}))}catch(e){}};
  const dire=t=>{$('filmTexte').textContent=t},couper=()=>{flux?.getTracks().forEach(t=>t.stop());flux=null;v.srcObject=null};
  // rythme réel : les images vraiment arrivées, sur la dernière seconde et demie
  const compter=(n,m)=>{if(!flux)return;vues.push([m.presentationTime??n,m.presentedFrames]);while(vues.length>2&&vues.at(-1)[0]-vues[0][0]>1500)vues.shift();const a=vues[0],b=vues.at(-1);if(b[0]-a[0]>700){ips=(b[1]-a[1])*1000/(b[0]-a[0]);$('filmIps').textContent=`${Math.round(ips)} images/s`;$('filmIps').className=ips>=25?'bon':ips>=20?'moyen':'faible'}if(enr)images=m.presentedFrames;v.requestVideoFrameCallback(compter)};
  const brancher=async t=>{const n=++tour;couper();vues=[];ips=0;$('filmIps').textContent='…';$('filmIps').className='';const[w,h]=TAILLES[t];
    const f=await navigator.mediaDevices.getUserMedia({video:{...(cam?{deviceId:{ideal:cam}}:{facingMode:'user'}),width:{ideal:w},height:{ideal:h},frameRate:{ideal:30}},audio:false});
    if(n!==tour||$('film').hidden){f.getTracks().forEach(q=>q.stop());return false}flux=f;const p=f.getVideoTracks()[0],r=p.getSettings();cam=r.deviceId||cam;p.onended=()=>{if(flux===f)dire('La caméra s’est débranchée. Ferme cette fenêtre, puis recommence.')};v.srcObject=f;await v.play();v.requestVideoFrameCallback(compter);
    $('filmTaille').options[0].textContent=`Automatique (${r.width}×${r.height})`;$('filmTaille').value=auto?'':t;return true};
  const mesurer=async()=>{const n=tour;await attendre(2600);return n===tour&&flux?ips:-1};
  const enClair=e=>e.name==='NotAllowedError'?'Le navigateur n’a pas le droit d’utiliser la caméra. Clique sur l’icône à gauche de l’adresse de la page, puis autorise la caméra.':e.name==='NotFoundError'?'Aucune caméra trouvée. Branche-la, puis recommence.':e.name==='NotReadableError'||e.name==='AbortError'?'La caméra est prise par un autre programme. Ferme l’application Caméra, ou l’autre onglet du jeu.':'La caméra ne démarre pas : '+(e.message||e.name);
  const lister=async()=>{const l=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput');$('filmCam').replaceChildren(...l.map((d,i)=>{const o=document.createElement('option');o.value=d.deviceId;o.textContent=d.label||`Caméra ${i+1}`;o.selected=d.deviceId===cam;return o}));$('filmCamera').hidden=l.length<2};
  // d'abord la grande image ; si elle rame, la petite ; on garde la plus fluide
  const regler=async()=>{$('filmGo').disabled=true;try{dire('Je mesure le rythme de la caméra…');if(!(await brancher(taille)))return;await lister();const a=await mesurer();if(a<0)return;
      // trop lent : on essaie les autres tailles, et on s'arrête à la première qui suit
      if(auto&&a<25){let mieux=[taille,a],ici=taille;for(const t of ORDRE.filter(t=>t!==taille)){dire(`La caméra est lente dans cette taille. J’essaie ${TAILLES[t].join('×')}…`);let b=0;try{if(!(await brancher(t)))return;ici=t;b=await mesurer()}catch(e){if(e.name!=='OverconstrainedError'&&e.name!=='NotReadableError')throw e}if(b<0)return;if(b>mieux[1]*1.1)mieux=[t,b];if(b>=25)break}
        taille=mieux[0];if(ici!==taille&&!(await brancher(taille)))return;if(ici!==taille&&(await mesurer())<0)return}
      if(auto)garder();
      const n=Math.round(ips||a);dire(n>=25?'Bon rythme : tu peux filmer. Recule pour qu’on voie tout ton buste et tes poings.':n>0?'La caméra est lente. Essaie une autre taille d’image, plus de lumière, ou une autre prise USB.':'Le rythme n’a pas pu être mesuré, mais tu peux filmer.');$('filmGo').disabled=false
    }catch(e){dire(enClair(e));console.warn('[filmer]',e)}};
  const son=(f,d=.12)=>{try{bip=bip||new AudioContext();const o=bip.createOscillator(),g=bip.createGain();o.frequency.value=f;g.gain.value=.12;o.connect(g).connect(bip.destination);o.start();o.stop(bip.currentTime+d)}catch(e){}};
  const fini=()=>{clearInterval(seconde);$('filmGros').textContent='';$('filmGo').textContent='Filmer';$('filmGo').classList.remove('enCours');for(const i of['filmCam','filmDelai','filmDuree'])$(i).disabled=false;$('filmTaille').disabled=false};
  let compte=false;
  const lancer=async()=>{if(enr){enr.stop();return}if(compte){compte=false;return}if(!flux)return;garder();son(1,.01);compte=true;annule=false;$('filmGo').textContent='Annuler';for(const i of['filmCam','filmDelai','filmDuree'])$(i).disabled=true;$('filmTaille').disabled=true;
    for(let k=+$('filmDelai').value;k>0&&compte;k--){$('filmGros').textContent=k;son(520);for(let q=0;q<10&&compte;q++)await attendre(100)}
    if(!compte||!flux){compte=false;fini();return}compte=false;const type=FORMATS.find(f=>MediaRecorder.isTypeSupported(f))||'',morceaux=[],debut=new Date(),max=+$('filmDuree').value;
    try{enr=new MediaRecorder(flux,{...(type?{mimeType:type}:{}),videoBitsPerSecond:{480:4e6,720:8e6,1080:12e6,1440:18e6}[taille],videoKeyFrameIntervalDuration:1000})}catch(e){try{enr=new MediaRecorder(flux)}catch(x){enr=null;fini();dire('Ce navigateur ne sait pas filmer. Essaie avec Chrome.');return}}
    const r=enr;r.ondataavailable=e=>{if(e.data.size)morceaux.push(e.data)};
    const i0=vues.at(-1)?.[1]||0;images=i0;t0=performance.now();
    r.onstop=()=>{const s=(performance.now()-t0)/1000,n=images-i0;enr=null;fini();son(440,.3);if(annule||s<.6||!morceaux.length){if(!annule)dire('Trop court : recommence.');return}
      const t=r.mimeType||type||'video/webm',d=q=>String(q).padStart(2,'0'),f=new File(morceaux,`Filmé le ${debut.getDate()}-${d(debut.getMonth()+1)} à ${d(debut.getHours())}h${d(debut.getMinutes())}m${d(debut.getSeconds())}.${/mp4/.test(t)?'mp4':'webm'}`,{type:t.split(';')[0]});fermer();surVideo(f,{ips:Math.round(n/s*10)/10})};
    r.onerror=()=>{dire('L’enregistrement s’est arrêté tout seul.');if(r.state!=='inactive')r.stop()};
    r.start(1000);son(880,.25);$('filmGo').textContent='Arrêter';$('filmGo').classList.add('enCours');dire('Ça filme.');
    const voir=()=>{const s=Math.floor((performance.now()-t0)/1000);$('filmGros').textContent=`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;if(max&&s>=max&&enr===r)r.stop()};voir();seconde=setInterval(voir,200)};
  const fermer=()=>{tour++;compte=false;if(enr){annule=true;enr.stop()}couper();$('film').hidden=true};
  $('filmGo').onclick=lancer;$('filmFermer').onclick=fermer;$('filmCam').onchange=()=>{cam=$('filmCam').value;taille='720';auto=true;garder();regler()};
  $('filmTaille').onchange=()=>{const t=$('filmTaille').value;auto=!t;taille=t||'720';garder();regler()};
  addEventListener('keydown',e=>{if($('film').hidden)return;if(e.key==='Escape'&&!enr)fermer();e.stopImmediatePropagation()},true);
  addEventListener('pagehide',couper);
  return{ouvrir(){if(!navigator.mediaDevices?.getUserMedia||!self.MediaRecorder){$('film').hidden=false;dire('Ce navigateur ne sait pas filmer. Essaie avec Chrome.');$('filmGo').disabled=true;return}$('film').hidden=false;fini();regler()},fermer,get enCours(){return!!enr||compte}};
}
