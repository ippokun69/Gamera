// Mode rythme : des cercles montent vers une ligne, à gauche pour la main gauche, à droite pour la droite. Il faut frapper quand le
// cercle arrive sur la ligne. La musique est fabriquée par le jeu (aucun fichier) et donne l'heure à tout le reste.
const FAMILLE={d:'direct-tete',b:'direct-corps',c:'crochet-tete',k:'crochet-corps',u:'uppercut'};
// Une mesure = 8 demi-temps. G ou D : la main ; d direct, b direct au corps, c crochet, k crochet au corps, u uppercut.
const FACILE=['Gd . . . Dd . . .','Gd . . . Gd . Dd .','Gd . Dd . . . Dd .','Gc . . . Dc . . .','Gd . Dd . Gd . Dd .'];
const MOYEN=['Gd . Dd . Gc . . .','Gd . Dd . Gb . Dd .','Gc . Dc . Gc . Dc .','Du . Gc . Dd . . .','Gu . Du . Gu . Du .','Gd . Gd . Dd . Gc .','Gb . Db . Gd . Dd .'];
const FORT=['Gd Dd . . Gc . Du .','Gd . Gd Dd . . Gc .','Gb . Db . Gc . Dc .','Gk . Dd . Gc . Dd .','Gd Dd . . Gu . Dc .','Gc . Dk . Gu . Dd .','Gd . Dd . Gc Du . .'];
const JAUNE='#FFD23F',VERT='#9BE870',CIEL='#8FD3FF',BPM=116,MONTEE=2.3;
const ACCORDS=[[110,[220,261.6,329.6,440]],[87.31,[174.6,220,261.6,349.2]],[130.81,[196,261.6,329.6,392]],[98,[196,246.9,293.7,392]]];
export function creerRythme({c,couleurs,symbole,taille,beep,fin,contexte}){
  const B={},temps1=60/BPM;let son=null;
  // Ce que chaque source annonce par rapport au vrai moment du coup, en secondes ; le jeu s'ajuste tout seul au joueur.
  const decal={J:.09,I:-.07,K:0};
  const rond=(x,y,r,f)=>{c.fillStyle=f;c.beginPath();c.arc(x,y,r,0,7);c.fill()},boite=(x,y,w,h,r)=>{c.beginPath();c.roundRect(x,y,w,h,r)};
  const ecrire=()=>{
    const l=[],tirer=(L,n)=>{const p=L.slice(),r=[];while(r.length<n)r.push(p.splice(Math.random()*p.length|0,1)[0]||L[0]);return r};
    let m=2;const poser=(motif,fois)=>{for(let k=0;k<fois;k++,m++)motif.split(' ').forEach((n,i)=>{if(n!=='.')l.push({t:(m*4+i/2)*temps1,cote:n[0]==='G'?-1:1,type:FAMILLE[n[1]],juge:null})})};
    // chaque enchaînement revient deux ou quatre fois : on a le temps de l'apprendre
    for(const x of tirer(FACILE,4))poser(x,2);for(const x of tirer(MOYEN,4))poser(x,x.includes('Dd . . .')?2:3);for(const x of tirer(FORT,3))poser(x,4);
    B.mesures=m;return l;
  };
  const reset=()=>{Object.assign(B,{t:0,temps:0,score:0,serie:0,meilleure:0,reussis:0,rates:0,kos:0,notes:{parfait:0,bien:0,presque:0,touche:0},niveau:1,forceMax:0,cible:null,histoire:[],attente:null,poing:null,touche:0,toucheCote:0,texte:null,effets:[],mots:{},lance:false,ko:0,perf:performance.now()});B.liste=ecrire();B.finT=(B.mesures*4+2)*temps1;arreter()};
  // ---------- musique ----------
  const arreter=()=>{if(son){try{son.sortie.gain.cancelScheduledValues(0);son.sortie.disconnect()}catch(e){}son=null}};
  const lancer=()=>{
    const a=contexte&&contexte();if(!a)return;if(a.state==='suspended')a.resume().catch(()=>{});
    const s=a.createGain(),k=a.createDynamicsCompressor();s.gain.value=.55;s.connect(k).connect(a.destination);
    const n=a.createBuffer(1,a.sampleRate*.25,a.sampleRate),d=n.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    son={a,sortie:s,bruit:n,debut:a.currentTime+.12-B.t,pas:Math.ceil(B.t/temps1*4)};
  };
  const note=(t,f,d,type,v,filtre)=>{const{a,sortie}=son,o=a.createOscillator(),g=a.createGain();o.type=type;o.frequency.setValueAtTime(f,t);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);let x=o.connect(g);if(filtre){const q=a.createBiquadFilter();q.type='lowpass';q.frequency.setValueAtTime(filtre,t);q.frequency.exponentialRampToValueAtTime(filtre*.35,t+d);x=x.connect(q)}x.connect(sortie);o.start(t);o.stop(t+d+.02);return o};
  const souffle=(t,d,v,bas,haut)=>{const{a,sortie,bruit}=son,s=a.createBufferSource(),g=a.createGain(),q=a.createBiquadFilter();s.buffer=bruit;q.type='bandpass';q.frequency.value=(bas+haut)/2;q.Q.value=(bas+haut)/2/(haut-bas);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(q).connect(g).connect(sortie);s.start(t);s.stop(t+d)};
  const musique=()=>{
    if(!son)return;const{a}=son;
    while(true){
      const s=son.pas,q=s*temps1/4,t=son.debut+q;if(t>a.currentTime+.22||q>B.finT-temps1)break;son.pas++;if(t<a.currentTime-.02)continue;
      const mes=s/16|0,i=s%16,[basse,ac]=ACCORDS[mes%4],partie=mes<2?0:mes<10?1:mes<20?2:3;
      if(partie||mes===1){if(i%4===0){const o=note(t,150,.22,'sine',.95);o.frequency.exponentialRampToValueAtTime(45,t+.12)}}
      if(partie&&(i===4||i===12))souffle(t,.16,.42,1200,3800);
      if(i%4===2||partie>2&&i%2===0)souffle(t,.045,partie?.16:.1,7000,11000);
      if(partie&&(partie>1?[0,3,6,8,11,14]:[0,6,8,14]).includes(i))note(t,basse/(i===14?1:2)*(i===11?1.5:1),.2,'sawtooth',.26,420);
      if(i%2===0||partie>2)note(t,ac[(i/2|0)*(partie>1?3:1)%4]*(partie>2&&i%8===6?2:1),.17,'triangle',partie?.1:.13);
      if(partie>1&&i===0)for(const f of ac.slice(0,3))note(t,f,temps1*3.6,'sawtooth',.028,1400);
      if(partie===1&&i===0&&mes%2===0)for(const f of ac.slice(0,3))note(t,f,temps1*3.6,'triangle',.05);
    }
  };
  const pause=on=>{if(!son)return;if(on)son.a.suspend().catch(()=>{});else son.a.resume().catch(()=>{});B.enPause=on};
  // ---------- jugement ----------
  const NOTES={parfait:['Parfait !',20,JAUNE],bien:['Bien !',15,VERT],touche:['OK',8,'#fff']};
  const enPerf=t=>B.perf+(t-B.t)*1000,enTemps=p=>B.t+(p-B.perf)/1000;
  const dire=(cote,t,coul)=>{B.mots[cote]={t,coul,r:.8}};
  const frapper=(cote,perf,source,force=3)=>{
    const te=enTemps(perf)+decal[source];let n=null,m=.4;for(const x of B.liste){if(x.t>te+.5)break;const d=Math.abs(x.t-te);if(!x.juge&&x.cote===cote&&d<m){m=d;n=x}}
    if(!n)return null;const e=te-n.t;decal[source]=Math.max(-.3,Math.min(.3,decal[source]-Math.max(-.12,Math.min(.12,e))*.12));
    n.juge=m<=.11?'parfait':m<=.21?'bien':'touche';n.quand=B.t;const N=NOTES[n.juge],pts=N[1]+Math.min(10,(B.serie/5|0)*2);
    B.serie++;B.meilleure=Math.max(B.meilleure,B.serie);B.reussis++;B.notes[n.juge]++;B.score+=pts;B.forceMax=Math.max(B.forceMax,source==='J'?force:0);
    B.poing={cote,type:n.type,t:0};B.touche=.3;B.toucheCote=cote;B.toucheType=n.type;B.force=force;dire(cote,N[0],N[2]);B.effets.push({cote,t:0,coul:couleurs[n.type][0],force});
    B.histoire.push({type:n.type,cote,debut:enPerf(n.t)-500,t:perf,ok:true});
    beep(n.type.endsWith('corps')?200:300,.07,'square',.05);if(n.juge==='parfait')setTimeout(()=>beep(880,.08,'triangle',.05),40);
    return n;
  };
  // L'image dit quel coup a été fait. Mauvaise famille : on perd quelques points, et le jeu dit ce qu'il attendait.
  const verifier=(n,x)=>{
    const vu=x.type||x.net>-.2&&x.proche;if(!vu||n.verifie)return;n.verifie=true;
    if(vu.split('-')[0]===n.type.split('-')[0]){B.score+=5;return}
    if(!x.type)return;B.score=Math.max(0,B.score-5);B.notes[n.juge]--;B.notes.presque++;dire(n.cote,n.type.startsWith('direct')?'Direct !':n.type.startsWith('crochet')?'Crochet !':'Uppercut !',CIEL);
  };
  const impact=(cote,force,seuil=3.2)=>{if(force<seuil*.75)return false;const n=frapper(cote,performance.now(),'J',force);if(!n)return false;B.attente={cote,n,t:.7};return true};
  const qualifier=(cote,x)=>{const a=B.attente;if(!a||a.cote!==cote)return null;if(x.net<-.5)return'';verifier(a.n,x);if(x.type)B.attente=null;return''};
  const geste=(cote,x,seuil=-.35,m=1)=>{if(!(x.pic>=5.5*m&&x.etendue>=.75*m&&(x.type||x.net>=seuil-.25)))return null;const n=frapper(cote,x.g[0].t,'I',x.force||3);if(!n)return null;verifier(n,x);return NOTES[n.juge][0]};
  const coup=(cote,type)=>{const n=frapper(cote,performance.now(),'K');if(n)verifier(n,{type,net:1,proche:type});else B.poing={cote,type,t:0}};
  const maj=dt=>{
    if(!B.lance){B.lance=true;lancer()}
    const a=son&&son.a;if(a&&a.state==='running'){const t=a.currentTime-son.debut;B.t=Math.abs(t-B.t-dt)<.06?B.t+dt+(t-B.t-dt)*.15:Math.max(B.t,t)}else{B.t+=dt;if(a)son.debut=a.currentTime-B.t}
    B.perf=performance.now();musique();B.touche=Math.max(0,B.touche-dt);if(B.poing&&(B.poing.t+=dt)>.28)B.poing=null;if(B.attente&&(B.attente.t-=dt)<=0)B.attente=null;
    for(const k in B.mots)if(B.mots[k]&&(B.mots[k].r-=dt)<=0)B.mots[k]=null;B.effets=B.effets.filter(e=>(e.t+=dt)<.45);
    for(const n of B.liste){if(n.t>B.t)break;if(!n.juge&&B.t-n.t>.6){n.juge='rate';B.serie=0;B.rates++;dire(n.cote,'Raté','#fff');B.histoire.push({type:n.type,cote:n.cote,debut:enPerf(n.t)-500,t:enPerf(n.t)+450,ok:false})}}
    B.temps=Math.max(0,B.finT-B.t);if(B.t>=B.finT){arreter();fin()}
  };
  // ---------- dessin ----------
  const etoile=(x,y,r,f,n=10)=>{c.fillStyle=f;c.beginPath();for(let i=0;i<n*2;i++){const a=i*Math.PI/n,q=i%2?r*.55:r;c.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q)}c.closePath();c.fill()};
  const dessin=(affichage=true,coach=false)=>{
    const[W,H]=taille(),cx=W/2,bat=B.t/temps1,puls=Math.exp(-(bat-Math.floor(bat))*4),r=Math.min(H*.062,W*.075),ec=Math.min(W*.5-r*1.7,H*.62),yl=H*.19;
    if(coach)c.clearRect(0,0,W,H);
    else{const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#141238');g.addColorStop(1,'#3a1d63');c.fillStyle=g;c.fillRect(0,0,W,H);
      // anneaux qui partent du centre à chaque temps, et barres qui suivent la musique
      for(let k=0;k<4;k++){const u=(bat-Math.floor(bat)+k)/4;c.strokeStyle=`rgba(160,130,255,${.22*(1-u)})`;c.lineWidth=H*.012*(1-u)+1;c.beginPath();c.arc(cx,H*.56,H*(.06+u*.42),0,7);c.stroke()}
      rond(cx,H*.56,H*(.045+.02*puls),'rgba(190,170,255,.5)');
      for(let i=0;i<32;i++){const h=H*(.03+.13*Math.abs(Math.sin(i*1.7+B.t*2.3))*(.45+puls*.55));c.fillStyle=`hsla(${250+i*3} 75% 65% / .4)`;c.fillRect(W*i/32+2,H-h,W/32-4,h)}}
    if(!affichage)return;
    // les deux couloirs et la ligne
    for(const s of[-1,1]){const x=cx+s*ec,g=c.createLinearGradient(0,yl,0,H);g.addColorStop(0,'rgba(20,24,52,.62)');g.addColorStop(1,'rgba(20,24,52,.28)');c.fillStyle=g;boite(x-r*1.45,yl-r*1.6,r*2.9,H-yl+r*2,r*1.4);c.fill()}
    c.strokeStyle='rgba(255,255,255,.85)';c.lineWidth=Math.max(3,H*.006);c.beginPath();c.moveTo(cx-ec-r*1.45,yl);c.lineTo(cx+ec+r*1.45,yl);c.stroke();
    for(const s of[-1,1]){const x=cx+s*ec;c.fillStyle='rgba(20,24,52,.9)';c.beginPath();c.arc(x,yl,r*1.12,0,7);c.fill();c.strokeStyle='#fff';c.lineWidth=H*(.008+.005*puls);c.beginPath();c.arc(x,yl,r*(1.12+.07*puls),0,7);c.stroke();c.fillStyle='rgba(255,255,255,.4)';c.font=`800 ${r*.95}px 'Baloo 2',sans-serif`;c.textAlign='center';c.textBaseline='middle';c.fillText(s<0?'G':'D',x,yl+r*.07)}
    // les cercles qui montent
    for(let i=B.liste.length-1;i>=0;i--){const n=B.liste[i],d=n.t-B.t;if(d>MONTEE||d<-.5||n.juge&&n.juge!=='rate')continue;const x=cx+n.cote*ec,y=yl+d/MONTEE*(H+r*1.3-yl);c.globalAlpha=n.juge==='rate'?.25:d<0?Math.max(.3,1+d*1.4):1;rond(x,y,r*1.08,'#fff');rond(x,y,r*.95,couleurs[n.type][0]);symbole(c,x,y,r*.95,n.type,n.cote<0?'G':'D');c.globalAlpha=1}
    for(const e of B.effets){const x=cx+e.cote*ec,k=e.t/.45;c.globalAlpha=1-k;etoile(x,yl,r*(1.1+k*1.3)*Math.min(1.4,.8+e.force*.08),e.coul);rond(x,yl,r*(.9-k*.5),'#fff');c.globalAlpha=1}
    c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
    for(const s of[-1,1]){const m=B.mots[s];if(!m)continue;const z=H*.052;c.globalAlpha=Math.min(1,m.r*3);c.font=`800 ${z}px 'Baloo 2',sans-serif`;c.lineWidth=z*.2;c.strokeStyle='#1B2A41';const y=yl-r*1.95;c.strokeText(m.t,cx+s*ec,y);c.fillStyle=m.coul;c.fillText(m.t,cx+s*ec,y);c.globalAlpha=1}
    if(B.serie>2){const z=H*(coach?.08:.12)*(1+.08*puls),ys=coach?yl:H*.56;c.font=`800 ${z}px 'Baloo 2',sans-serif`;c.lineWidth=z*.18;c.strokeStyle='#1B2A41';c.strokeText(`×${B.serie}`,cx,ys);c.fillStyle=JAUNE;c.fillText(`×${B.serie}`,cx,ys)}
    // il montre d'abord, puis c'est au joueur
    if(coach&&B.t<temps1*8){const m=B.t<temps1*7?'Regarde':'À toi !',z=H*.075;c.font=`800 ${z}px 'Baloo 2',sans-serif`;c.lineWidth=z*.2;c.strokeStyle='#1B2A41';c.strokeText(m,cx,yl);c.fillStyle=JAUNE;c.fillText(m,cx,yl)}
    // rappel des couleurs, pendant l'introduction
    if(B.t<temps1*8.5){const L=[['Direct','direct-tete'],['Crochet','crochet-tete'],['Uppercut','uppercut'],['Au corps','direct-corps']],z=Math.max(15,H*.034),pas=Math.min(W*.2,z*7.2),x0=cx-pas*1.5,y=H*.9;c.globalAlpha=Math.min(1,(temps1*8.5-B.t)*1.5);c.fillStyle='rgba(20,24,52,.85)';boite(x0-pas*.55,y-z*1.5,pas*4.1,z*3,z);c.fill();c.font=`700 ${z}px 'Baloo 2',sans-serif`;L.forEach(([t,k],i)=>{const x=x0+i*pas-pas*.32;rond(x,y,z*.85,i===3?'#C9D3E4':couleurs[k][0]);if(i>1){const s=couleurs[k][1];symbole(c,x,y,z*.85,k,'G')}c.fillStyle='#fff';c.textAlign='left';c.textBaseline='middle';c.fillText(t,x+z*1.15,y+z*.08)});c.globalAlpha=1}
    // avancée du morceau
    const k=Math.min(1,B.t/B.finT);c.fillStyle='rgba(255,255,255,.18)';c.fillRect(0,0,W,Math.max(4,H*.008));c.fillStyle=JAUNE;c.fillRect(0,0,W*k,Math.max(4,H*.008));c.textAlign='left';c.textBaseline='top';
  };
  reset();
  return{B,reset,coup,geste,impact,qualifier,maj,dessin,pause,arreter,decal,couleurAdversaire:()=>'#8E5CE6',temps1};
}
