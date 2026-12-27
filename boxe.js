// Mode boxe : l'adversaire montre une cible (gauche ou droite, tête ou corps), il faut la frapper à temps.
const BLEU='#2E9BE6',ROUGE='#EE4266',ENCRE='#1B2A41',JAUNE='#FFD23F';
const COULEURS=['#2EC4B6','#F6A03C','#8E5CE6','#7BC950','#E86FA8'];
const DUREE=60;
const TYPES=['direct-tete','direct-corps','crochet-tete','crochet-corps','uppercut'];
const LIEUX={'direct-tete':[.1,.35],'direct-corps':[.12,.64],'crochet-tete':[.19,.37],'crochet-corps':[.21,.62],uppercut:[.06,.475]};
const TITRES={'direct-tete':'DIRECT TÊTE','direct-corps':'DIRECT CORPS','crochet-tete':'CROCHET TÊTE','crochet-corps':'CROCHET CORPS',uppercut:'UPPERCUT'};

export function creerBoxe({c,couleurs,symbole,taille,beep,fin}){
  const B={};
  const nouveau=()=>{B.pvMax=6+B.niveau*2;B.pv=B.pvMax;B.ko=0};
  const reset=()=>{Object.assign(B,{t:0,temps:DUREE,score:0,attente:null,serie:0,meilleure:0,reussis:0,rates:0,kos:0,notes:{parfait:0,bien:0,presque:0,touche:0},niveau:1,forceMax:0,cible:null,histoire:[],pauseCible:.6,poing:null,touche:0,toucheCote:0,texte:null,effets:[],loin:false});nouveau()};
  reset();
  const delai=()=>Math.max(1.3,2.6-B.niveau*.2);
  const dire=(t,coul)=>{B.texte={t,coul,r:.7}};
  const nouvelleCible=()=>{
    let cote,type;do{cote=Math.random()<.5?-1:1;type=TYPES[Math.floor(Math.random()*TYPES.length)]}while(B.avant&&B.avant.cote===cote&&B.avant.type===type);
    B.cible={cote,type,t:0,dur:delai()};B.avant=B.cible;
  };
  // cote : -1 gauche, 1 droite
  // Mémoire du combat : quel coup était demandé, quand, et s'il a touché. Le jeu apprend le joueur avec ça.
  const retenir=(k,ok)=>{const t=performance.now();B.histoire.push({type:k.type,cote:k.cote,debut:t-k.t*1000,t,ok})};
  const NOTES={parfait:['Parfait !',20,JAUNE],bien:['Bien !',15,'#9BE870'],presque:['Presque',10,'#8FD3FF'],touche:['Touché',5,'#fff']};
  // La bonne main au bon moment suffit pour toucher ; la qualité du geste est notée ensuite.
  const noter=(voulu,x)=>{
    if(x.capteur)return{n:'touche',mot:''};
    const s=x.scores,vu=x.proche;
    if(vu===voulu){let o=0;for(const t in s)if(t!==voulu)o=Math.max(o,s[t]);return{n:s[voulu]-o>.45?'parfait':'bien',mot:''}}
    if(vu.split('-')[0]===voulu.split('-')[0])return{n:'presque',mot:voulu.endsWith('tete')?', plus haut':', plus bas'};
    return{n:'touche',mot:`, vu : ${TITRES[vu].toLowerCase()}`};
  };
  // cote : -1 gauche, 1 droite. Renvoie la note si le geste a touché la cible, sinon null.
  // Un petit mouvement ne compte pas : il faut une main rapide qui va loin. Si la Joy-Con sent aussi une vraie frappe, on demande un peu moins.
  const franc=(x,m)=>x.capteur||(x.force>=2.2?x.pic>=5*m&&x.etendue>=.7*m:x.pic>=7*m&&x.etendue>=.9*m);
  // La Joy-Con sent la frappe bien avant que l'image soit jugée : l'impact part tout de suite, la note du geste arrive après.
  // Il faut la bonne main et une vraie frappe. Plus elle est forte, plus l'adversaire perd d'énergie.
  const impact=(cote,force,seuil=3.2)=>{
    const k=B.cible;if(B.loin&&B.ko<=0&&force>=seuil)dire('Trop loin','#8FD3FF');
    if(!k||B.loin||B.ko>0||k.cote!==cote||k.t<=.12||force<seuil)return false;
    const haut=!k.type.endsWith('corps'),pts=NOTES.touche[1]+Math.min(10,Math.floor((B.serie+1)/3)*2);
    B.poing={cote,type:k.type,t:0};B.serie++;B.meilleure=Math.max(B.meilleure,B.serie);B.reussis++;B.notes.touche++;B.score+=pts;B.pv-=force>=7?2:force>=5?1.5:1;B.forceMax=Math.max(B.forceMax,force);
    B.touche=.3;B.toucheCote=cote;B.toucheHaut=haut;B.toucheType=k.type;B.force=force;dire('Touché !','#fff');B.texte.r=.95;B.texte.pts=`${force.toFixed(1)} g`;
    beep(haut?260:180,.09,'square',.05+Math.min(.09,force*.012));B.attente={cote,type:k.type,t:.65};retenir(k,true);B.cible=null;B.pauseCible=.45;
    if(B.pv<=0)gagne();return true;
  };
  // L'image a jugé le geste que la manette avait déjà compté : on ajoute la note, sans compter deux fois.
  const qualifier=(cote,x)=>{
    const a=B.attente;if(!a||a.cote!==cote)return null;const r=noter(a.type,x);if(x.net<-.35||r.n==='touche'&&!x.type)return'';
    B.attente=null;if(r.n==='touche')return'Touché';const N=NOTES[r.n];B.notes.touche--;B.notes[r.n]++;B.score+=N[1]-NOTES.touche[1];
    if(B.ko<=0){const p=B.texte&&B.texte.pts;dire(`${N[0]}${r.mot}`,N[2]);B.texte.r=.95;if(p)B.texte.pts=p}beep(r.n==='parfait'?784:520,.09,'square',.05);return N[0]+r.mot;
  };
  const gagne=()=>{B.ko=1.8;B.kos++;B.score+=50;dire('K.-O. !',JAUNE);B.texte.r=1.6;[523,659,784].forEach((f,i)=>setTimeout(()=>beep(f,.15,'triangle',.08),i*120))};
  const geste=(cote,x,seuil=-.35,m=1)=>{
    const k=B.cible;
    if(B.loin&&B.ko<=0){if(franc(x,m)&&(x.type||x.net>=seuil)){dire('Trop loin','#8FD3FF');B.poing={cote,type:x.type||x.proche,t:0}}return null}
    if(k&&B.ko<=0&&k.cote===cote&&k.t>.12&&franc(x,m)&&(x.type||x.net>=seuil)){
      const r=noter(k.type,x),N=NOTES[r.n],haut=!k.type.endsWith('corps');
      B.poing={cote,type:k.type,t:0};B.serie++;B.meilleure=Math.max(B.meilleure,B.serie);B.reussis++;B.notes[r.n]++;
      const pts=N[1]+Math.min(10,Math.floor(B.serie/3)*2);B.score+=pts;B.pv--;
      B.touche=.3;B.toucheCote=cote;B.toucheHaut=haut;B.toucheType=k.type;B.force=x.force||3;dire(`${N[0]}${r.mot}`,N[2]);B.texte.r=.95;B.texte.pts=`+${pts}`;
      beep(haut?260:180,.09,'square',.09);setTimeout(()=>beep(r.n==='parfait'?784:haut?520:360,.09,'square',.05),50);
      retenir(k,true);B.cible=null;B.pauseCible=.45;
      if(B.pv<=0)gagne();
      return N[0]+r.mot;
    }
    if(!x.type)return null;
    B.poing={cote,type:x.type,t:0};
    if(k&&B.ko<=0&&k.cote!==cote)dire(k.cote<0?'Main gauche !':'Main droite !','#fff');
    beep(300,.04,'triangle',.03);return null;
  };
  // Clavier et écran tactile : geste parfaitement net.
  const coup=(cote,type)=>geste(cote,{type,proche:type,scores:{[type]:1},net:1,pic:9,ampleur:1,etendue:2});
  const maj=dt=>{
    B.t+=dt;B.touche=Math.max(0,B.touche-dt);if(B.attente&&(B.attente.t-=dt)<=0)B.attente=null;
    if(B.poing&&(B.poing.t+=dt)>.28)B.poing=null;
    if(B.texte&&(B.texte.r-=dt)<=0)B.texte=null;
    if(B.ko>0){B.ko-=dt;if(B.ko<=0){B.niveau++;nouveau();B.pauseCible=.5}return}
    B.temps-=dt;if(B.temps<=0){B.temps=0;fin();return}
    // hors de portée, la cible attend que les deux boxeurs se rapprochent
    if(B.loin){B.pauseCible=Math.max(B.pauseCible,.2);return}
    if(B.cible){B.cible.t+=dt;if(B.cible.t>B.cible.dur+.25){retenir(B.cible,false);B.cible=null;B.pauseCible=.45;B.serie=0;B.rates++;dire('Raté','#fff');beep(130,.18,'sawtooth',.05)}}
    else if((B.pauseCible-=dt)<=0)nouvelleCible();
  };

  const rond=(x,y,r,f)=>{c.fillStyle=f;c.beginPath();c.arc(x,y,r,0,7);c.fill()};
  const boite=(x,y,w,h,r)=>{c.beginPath();c.roundRect(x,y,w,h,r)};
  const gant=(x,y,r,f,sens)=>{rond(x,y,r,f);rond(x-sens*r*.75,y+r*.15,r*.42,f);c.strokeStyle='rgba(0,0,0,.25)';c.lineWidth=r*.1;c.beginPath();c.arc(x-sens*r*.75,y+r*.15,r*.42,sens>0?-1.2:2,sens>0?1.4:4.4);c.stroke();rond(x+sens*r*.3,y-r*.4,r*.18,'rgba(255,255,255,.35)')};
  const lieu=(cote,type,W,H)=>({x:W/2+cote*H*LIEUX[type][0],y:H*LIEUX[type][1]});
  // flèche : montre le chemin du poing
  const fleche=(x,y,r,type,s,f)=>{for(const [coul,l] of [['#fff',r*.62],[f,r*.34]]){c.strokeStyle=coul;c.lineWidth=l;c.lineCap='round';c.lineJoin='round';c.beginPath();if(type==='uppercut'){c.moveTo(x,y+r*3.6);c.lineTo(x,y+r*1.5);c.moveTo(x-r*.6,y+r*2.1);c.lineTo(x,y+r*1.5);c.lineTo(x+r*.6,y+r*2.1)}else{c.moveTo(x+s*r*2.1,y+r*2.3);c.quadraticCurveTo(x+s*r*3.4,y,x+s*r*1.5,y);c.moveTo(x+s*r*2.1,y-r*.6);c.lineTo(x+s*r*1.5,y);c.lineTo(x+s*r*2.1,y+r*.6)}c.stroke()}};

  const etoile=(x,y,r,f,n=9)=>{c.fillStyle=f;c.beginPath();for(let i=0;i<n*2;i++){const a=i*Math.PI/n,q=i%2?r*.5:r;c.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q)}c.closePath();c.fill()};
  // viser3 : donné par la vue à la 3e personne ; on ne dessine alors que les cibles et l'affichage, par-dessus la scène 3D
  const dessin=(affichage=true,viser3=null)=>{
    const [W,H]=taille(),cx=W/2;
    if(viser3)c.clearRect(0,0,W,H);else{
    // salle, public, ring
    c.fillStyle='#2B2D5B';c.fillRect(0,0,W,H);
    c.fillStyle='rgba(255,255,255,.07)';for(const x of[.2,.5,.8]){c.beginPath();c.moveTo(W*x-H*.04,0);c.lineTo(W*x+H*.04,0);c.lineTo(W*x+H*.35,H*.7);c.lineTo(W*x-H*.35,H*.7);c.fill()}
    const pas=H*.085;for(let r=0;r<3;r++)for(let i=-1;i<W/pas+1;i++){const b=Math.sin(B.t*5+i*1.7+r*2)*H*(B.ko>0?.012:.004);rond(i*pas+(r%2)*pas/2,H*(.3+r*.075)+b,H*.032,['#3B3E78','#454A8C','#5258A0'][r])}
    c.fillStyle='#E9EDF5';c.beginPath();c.moveTo(0,H*.8);c.lineTo(W,H*.8);c.lineTo(W,H);c.lineTo(0,H);c.fill();
    c.fillStyle='#C9D3E4';c.fillRect(0,H*.8,W,H*.015);
    c.lineCap='round';[[.5,ROUGE],[.6,'#fff'],[.7,BLEU]].forEach(([y,f])=>{c.strokeStyle=f;c.lineWidth=H*.014;c.beginPath();c.moveTo(0,H*y);c.quadraticCurveTo(cx,H*(y+.02),W,H*y);c.stroke()});
    // adversaire
    const coul=COULEURS[(B.niveau-1)%COULEURS.length],k=B.touche/.3,chute=B.ko>0?Math.min(1,(1.8-B.ko)*2.5):0;
    c.save();
    c.fillStyle='rgba(0,0,0,.18)';c.beginPath();c.ellipse(cx,H*.87,H*.24,H*.035,0,0,7);c.fill();
    c.translate(cx-B.toucheCote*k*H*.03,H*.86);c.rotate(chute*1.35-B.toucheCote*k*.08);c.translate(0,-H*.86);
    const b=B.ko>0?0:Math.sin(B.t*4)*H*.008,hy=H*.35+b,by=H*.64+b*.5;
    c.fillStyle=ENCRE;boite(-H*.12,H*.76,H*.09,H*.1,H*.03);c.fill();boite(H*.03,H*.76,H*.09,H*.1,H*.03);c.fill();
    c.fillStyle=coul;c.beginPath();c.ellipse(0,by,H*.2,H*.18,0,0,7);c.fill();
    c.fillStyle='rgba(255,255,255,.3)';c.beginPath();c.ellipse(0,by+H*.02,H*.12,H*.11,0,0,7);c.fill();
    c.fillStyle=ENCRE;boite(-H*.18,by+H*.1,H*.36,H*.05,H*.02);c.fill();
    const tx=-B.toucheCote*(B.toucheHaut?k:0)*H*.03;
    rond(tx-H*.15,hy-H*.03,H*.04,coul);rond(tx+H*.15,hy-H*.03,H*.04,coul);
    c.fillStyle=coul;c.beginPath();c.ellipse(tx,hy,H*.16,H*.145,0,0,7);c.fill();
    c.fillStyle=JAUNE;boite(tx-H*.15,hy-H*.105,H*.3,H*.035,H*.015);c.fill();
    if(B.ko>0||k>.1){c.strokeStyle=ENCRE;c.lineWidth=H*.012;for(const s of[-1,1]){const x=tx+s*H*.06,y=hy-H*.01,r=H*.022;c.beginPath();c.moveTo(x-r,y-r);c.lineTo(x+r,y+r);c.moveTo(x+r,y-r);c.lineTo(x-r,y+r);c.stroke()}rond(tx,hy+H*.07,H*.024,ENCRE)}
    else{for(const s of[-1,1]){rond(tx+s*H*.06,hy-H*.01,H*.034,'#fff');rond(tx+s*H*.055,hy-H*.005,H*.016,ENCRE)}c.strokeStyle=ENCRE;c.lineWidth=H*.012;c.beginPath();c.moveTo(tx-H*.05,hy+H*.075);c.quadraticCurveTo(tx,hy+H*.055,tx+H*.05,hy+H*.075);c.stroke()}
    for(const s of[-1,1])gant(s*H*.25,H*.5+b*2+(s>0?Math.sin(B.t*4+1)*H*.01:0),H*.058,ENCRE,s);
    c.restore();
    }
    if(viser3&&B.touche>0&&B.toucheType){const p=viser3(B.toucheCote,B.toucheType,W,H),k=1-B.touche/.3;if(p){c.globalAlpha=1-k*k;etoile(p.x,p.y,H*(.05+.09*k)*Math.min(1.6,.7+(B.force||3)*.1),JAUNE);etoile(p.x,p.y,H*(.03+.05*k),'#fff');c.globalAlpha=1}}
    // cible : bleue pour la main gauche, rouge pour la droite ; l'anneau se referme avec le temps
    if(affichage&&B.cible&&B.ko<=0&&!B.loin){
      const q=B.cible,p=viser3?viser3(q.cote,q.type,W,H)||lieu(q.cote,q.type,W,H):lieu(q.cote,q.type,W,H),[f,ft]=couleurs[q.type],r=H*(viser3?.046:.066),reste=1-q.t/q.dur;
      rond(p.x,p.y,r*1.14,'#fff');rond(p.x,p.y,r,f);symbole(c,p.x,p.y,r,q.type,q.cote<0?'G':'D');c.textAlign='left';
      c.strokeStyle='#fff';c.lineWidth=H*.012;c.beginPath();c.arc(p.x,p.y,r*(1.25+reste*1.1),0,7);c.stroke();
      if(!q.type.startsWith('direct'))fleche(p.x,p.y,r,q.type,q.cote,f);
      const s=H*.042,t=TITRES[q.type];
      c.font=`800 ${s}px 'Baloo 2',sans-serif`;c.textBaseline='middle';const w=c.measureText(t).width+s*1.4,x=Math.max(6,Math.min(W-w-6,cx+q.cote*H*(viser3?.45:.58)-w/2)),yt=H*(viser3?.9:.79);
      c.fillStyle=f;boite(x,yt-s*.8,w,s*1.6,s*.8);c.fill();c.fillStyle=ft;c.textAlign='center';c.fillText(t,x+w/2,yt+s*.05);c.textAlign='left';
    }
    // gants du joueur
    if(!viser3)for(const s of[-1,1]){
      let x=cx+s*H*.4,y=H*.93+Math.sin(B.t*3+s)*H*.008,r=H*.1;
      if(B.poing&&B.poing.cote===s){const m=Math.sin(Math.PI*Math.min(1,B.poing.t/.28)),p=lieu(s,B.poing.type,W,H);x+=(p.x-x)*m;y+=(p.y-y)*m;r*=1-m*.35;if(B.poing.type.startsWith('crochet'))x+=s*H*.22*Math.sin(Math.PI*2*Math.min(.5,B.poing.t/.28));if(B.poing.type==='uppercut')y+=H*.12*Math.sin(Math.PI*2*Math.min(.5,B.poing.t/.28))}
      // le gant à utiliser prend la couleur du coup demandé
      const actif=(B.poing&&B.poing.cote===s&&B.poing.type)||(B.cible&&B.ko<=0&&B.cible.cote===s&&B.cible.type);
      gant(x,y,r,actif?couleurs[actif][0]:'#F4F6FA',s);c.fillStyle=actif?couleurs[actif][1]:ENCRE;c.font=`800 ${r*.9}px 'Baloo 2',sans-serif`;c.textAlign='center';c.textBaseline='middle';c.fillText(s<0?'G':'D',x+s*r*.12,y+r*.12);c.textAlign='left';
    }
    if(!affichage)return;
    // points, temps, énergie de l'adversaire
    const s=Math.max(20,Math.min(W,H)*.055);c.font=`800 ${s}px 'Baloo 2',sans-serif`;c.textBaseline='top';
    const pastille=(t,droite)=>{const w=c.measureText(t).width+s*1.2,x=droite?W-12-w:12;c.fillStyle='rgba(27,42,65,.85)';boite(x,12,w,s*1.4,s*.5);c.fill();c.fillStyle='#fff';c.fillText(t,x+s*.6,12+s*.22)};
    pastille(`${B.score} pts${B.serie>2?`  ×${B.serie}`:''}`,false);pastille(`${Math.ceil(B.temps)} s`,true);
    const lw=H*.5,ly=Math.max(H*.115,78);c.fillStyle='rgba(27,42,65,.85)';boite(cx-lw/2,ly,lw,H*.03,H*.015);c.fill();
    if(B.pv>0){c.fillStyle='#7BC950';boite(cx-lw/2+3,ly+3,Math.max(H*.024,(lw-6)*B.pv/B.pvMax),H*.03-6,H*.012);c.fill()}
    if(B.texte){const z=H*(B.ko>0?.13:.075);c.font=`800 ${z}px 'Baloo 2',sans-serif`;c.textAlign='center';c.textBaseline='middle';c.lineWidth=z*.18;c.lineJoin='round';c.strokeStyle=ENCRE;const y=H*.5-(.7-Math.min(.7,B.texte.r))*H*.08;c.strokeText(B.texte.t,cx,y);c.fillStyle=B.texte.coul;c.fillText(B.texte.t,cx,y);if(B.texte.pts){c.font=`800 ${z*.8}px 'Baloo 2',sans-serif`;c.strokeText(B.texte.pts,cx,y+z*1.1);c.fillText(B.texte.pts,cx,y+z*1.1)}c.textAlign='left'}
    c.textBaseline='top';
  };
  return{B,couleurAdversaire:()=>COULEURS[(B.niveau-1)%COULEURS.length],reset,coup,geste,impact,qualifier,maj,dessin};
}
