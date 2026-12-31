// Personnage 3D qui copie le joueur en miroir : vue de face (à faire tourner au doigt ou à la souris) et vue de côté.
const URL3='https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';
import {chargerModele} from './modele.js?v=105';
import {ECHELLE,creerAppuis,creerCamera} from './ring.js?v=105';
import {creerCalme} from './calme.js?v=105';
import {GARDES,zonesDe,contact} from './zones.js?v=105';
const borne=(v,a,b)=>Math.max(a,Math.min(b,v));
export async function creerAvatar(cv){
  const T=await import(URL3),MOBILE=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent),r=new T.WebGLRenderer({canvas:cv,antialias:!MOBILE,powerPreference:'high-performance'});r.setPixelRatio(Math.min(MOBILE?1:1.25,devicePixelRatio||1));r.shadowMap.enabled=!MOBILE;// sur téléphone, la carte graphique sert d'abord à suivre le joueur
  r.shadowMap.type=T.PCFSoftShadowMap;r.shadowMap.autoUpdate=false;
  r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.12;
  const NUIT='#141a2e',sc=new T.Scene();sc.background=new T.Color(NUIT);sc.fog=new T.Fog(NUIT,11,24);
  const ciel=new T.HemisphereLight('#dfe8ff','#3b4668',1.15),cotes_=[];sc.add(ciel);
  const so=new T.DirectionalLight('#fff3dd',2.9);so.position.set(-3,6,5);so.castShadow=true;so.shadow.mapSize.set(2048,2048);so.shadow.bias=-.0006;so.shadow.normalBias=.03;Object.assign(so.shadow.camera,{left:-4,right:4,top:4,bottom:-4});sc.add(so);
  // Deux lumières de côté, chaude et froide, qui détachent le corps du fond
  for(const[c,p,f]of[['#ff5a72',[5,2,-4],2.2],['#4aa8ff',[-5,2.5,-4],2.6]]){const l=new T.DirectionalLight(c,f);l.position.set(...p);sc.add(l);cotes_.push({l,c,f})}
  const SOL=-3.43,COIN=4.2,salle=new T.Group(),decor=(g,m,x,y,z)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);salle.add(o);return o};
  sc.add(salle);
  // Le ring : tapis, coins et trois cordes par côté (pas devant la caméra)
  const tapis=decor(new T.BoxGeometry(COIN*2+1,.3,COIN*2+1),new T.MeshStandardMaterial({color:'#5f78a8',roughness:.95}),0,SOL-.15,0);tapis.receiveShadow=true;
  const rond=decor(new T.RingGeometry(2.1,2.2,64),new T.MeshBasicMaterial({color:'#c9d6f2',transparent:true,opacity:.5}),0,SOL+.012,0);rond.rotation.x=-Math.PI/2;
  const poteaux=[];for(const x of[-1,1])for(const z of[-1,1])poteaux[poteaux.length]=decor(new T.CylinderGeometry(.13,.13,3.1,16),new T.MeshStandardMaterial({color:x*z>0?'#d6334c':'#2e6fd0',roughness:.45}),x*COIN,SOL+1.5,z*COIN);
  const cotesRing={gauche:[],droite:[],arriere:[]};
  [['#e8edf8',2.75],['#d6334c',2.05],['#e8edf8',1.35]].forEach(([c,y])=>{const m=new T.MeshStandardMaterial({color:c,roughness:.5}),g=new T.CylinderGeometry(.045,.045,COIN*2,10);
    {const o=decor(g,m,0,SOL+y,-COIN);o.rotation.z=Math.PI/2;cotesRing.arriere.push(o)}for(const x of[-1,1]){const o=decor(g,m,x*COIN,SOL+y,0);o.rotation.x=Math.PI/2;(x<0?cotesRing.gauche:cotesRing.droite).push(o)}});
  // Cordes du fond et éclairage de face, seulement pour la vue à la 3e personne
  const cordes3=[['#e8edf8',2.75],['#d6334c',2.05],['#e8edf8',1.35]].map(([c,y])=>{const o=decor(new T.CylinderGeometry(.045,.045,COIN*2,10),new T.MeshStandardMaterial({color:c,roughness:.5}),0,SOL+y,COIN);o.rotation.z=Math.PI/2;o.visible=false;return o});
  const lampe3=new T.DirectionalLight('#ffffff',2.1);lampe3.position.set(2.5,5,-6);lampe3.visible=false;sc.add(lampe3);
  // Le public, tout autour du ring : des silhouettes qui sautillent, dessinées en une seule fois pour rester léger
  const public3=new T.Group();public3.visible=false;salle.add(public3);
  const gens=[],foule=(()=>{for(let c=0;c<4;c++)for(let k=0;k<4;k++)for(let i=-11;i<=11;i++){const x=i*1.08+(k%2)*.54+Math.sin(i*7+k*3+c)*.14,z=10.6+k*1.25,a=c*Math.PI/2;gens.push([x*Math.cos(a)+z*Math.sin(a),SOL-.1+k*.72+Math.sin(i*5+c)*.08,-x*Math.sin(a)+z*Math.cos(a),(i*1.7+k*2.3+c)%6.28,(i*13+k*7+c*5+400)%5])}
    const m=new T.MeshBasicMaterial({fog:false}),t=new T.InstancedMesh(new T.SphereGeometry(.27,10,8),m,gens.length),b=new T.InstancedMesh(new T.SphereGeometry(.5,10,8),m,gens.length),q=new T.Color();
    gens.forEach((g,n)=>{const d=1-(Math.hypot(g[0],g[2])-10)*.05;b.setColorAt(n,q.set(['#39406f','#2f355f','#444c82','#4a3a6b','#2c4568'][g[4]]).multiplyScalar(d));t.setColorAt(n,q.set(['#6a6488','#574f72','#7a6f8c','#4e4a6c','#6d6a94'][g[4]]).multiplyScalar(d))});
    for(const o of[t,b]){o.frustumCulled=false;public3.add(o)}return{t,b}})();
  const mFoule=new T.Matrix4(),animerPublic=(t,joie=0)=>{gens.forEach((g,n)=>{const y=g[1]+Math.abs(Math.sin(t*(2.2+joie*4)+g[3]))*(.05+joie*.4);foule.b.setMatrixAt(n,mFoule.makeScale(.85,1.15,.7).setPosition(g[0],y,g[2]));foule.t.setMatrixAt(n,mFoule.makeScale(1,1.1,1).setPosition(g[0],y+.78,g[2]))});foule.t.instanceMatrix.needsUpdate=foule.b.instanceMatrix.needsUpdate=true};
  // ---------- les décors ----------
  // Des photos à 360° servent de fond et d'éclairage : les vraies lampes se reflètent sur les gants et la peau. Les deux premières viennent de Poly Haven,
  // libres de droits (CC0) : « Basement Boxing Ring » de Sergej Majboroda, « Circus Arena » de Oliksiy Yakovlyev. « stade » est une image de l'auteur du jeu.
  // « nuit » : l'ancien décor, tout en 3D.
  const DECORS={
    salle:{fichier:'salle-boxe.jpg',rayon:11,fond:'#c9c4c0',gris:.35,ciel:.25,soleil:2.1,cotes:.7,face:.8,tapis:'#7f8ba3',expo:1},
    arene:{fichier:'arene.jpg',rayon:19,fond:'#8a8790',gris:.6,env:.55,ciel:.15,soleil:3,cotes:1.3,face:.9,tapis:'#5c6780',expo:1.02,public:'#6b5a64'},
    // le grand soir : image fournie par l'auteur du jeu
    stade:{fichier:'stade.jpg',rayon:17,fond:'#d2cfd2',gris:.6,env:1.1,ciel:.3,soleil:3.1,cotes:1.3,face:1.4,tapis:'#5c6780',expo:1.02},
    // l'image 360° du joueur : elle reste sur son appareil
    perso:{rayon:16,fond:'#bdbabc',gris:.45,env:.9,ciel:.2,soleil:2.5,cotes:.9,face:.9,tapis:'#6b7790',expo:1},
    nuit:{ciel:1.15,soleil:2.9,face:2.1,tapis:'#5f78a8',expo:1.12,public:'#ffffff'}
  };
  let decorVu='nuit',avecPublic=true;let imagePerso=null;const photos={},solArene=decor(new T.CircleGeometry(24,48),new T.MeshBasicMaterial({color:'#17111a',fog:false}),0,SOL-.45,0);solArene.rotation.x=-Math.PI/2;solArene.visible=false;
  // Fichier .hdr (Radiance) : on en tire une image normale, avec les parties très claires adoucies
  const lireHdr=async f=>{
    const u=new Uint8Array(await f.arrayBuffer());let p=0;const ligne=()=>{let s='';while(p<u.length&&u[p]!==10)s+=String.fromCharCode(u[p++]);p++;return s};
    let l,dim=null;while(p<u.length&&!dim){l=ligne();dim=/^-Y (\d+) \+X (\d+)/.exec(l)}if(!dim)throw new Error('fichier .hdr illisible');
    const H=+dim[1],W=+dim[2],k=Math.max(1,Math.ceil(W/4096)),w=W/k|0,h=H/k|0,c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d'),im=x.createImageData(w,h),L=new Uint8Array(W*4);
    for(let y=0;y<H;y++){
      if(u[p]!==2||u[p+1]!==2)throw new Error('ce .hdr n’est pas compressé comme prévu');p+=4;for(let n=0;n<4;n++){let i=0;while(i<W){let q=u[p++];if(q>128){q-=128;const v=u[p++];while(q--)L[n*W+i++]=v}else while(q--)L[n*W+i++]=u[p++]}}
      if(y%k)continue;const Y=y/k|0;if(Y>=h)continue;for(let i=0;i<w;i++){const j=i*k,e=2**(L[3*W+j]-136),o=(Y*w+i)*4;for(let n=0;n<3;n++){let v=L[n*W+j]*e*1.1;v=v<.6?v:.6+.4*(1-Math.exp(-(v-.6)/.4*.6));im.data[o+n]=255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055)}im.data[o+3]=255}
    }
    x.putImageData(im,0,0);return{image:c.toDataURL('image/jpeg',.92)};
  };
  const chargerPhoto=async nom=>{
    if(photos[nom])return photos[nom];const D=DECORS[nom];let url='./decor/'+D.fichier,hdr=null;if(nom==='perso'){hdr=/\.hdr$/i.test(imagePerso.name||'')?await lireHdr(imagePerso):null;url=hdr?hdr.image:URL.createObjectURL(imagePerso)}
    const t=await new T.TextureLoader().loadAsync(url);if(url.startsWith('blob:'))URL.revokeObjectURL(url);if(t.image.width/t.image.height<1.8||t.image.width/t.image.height>2.2)throw new Error('il faut une image à 360°, deux fois plus large que haute');t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
    const g=new T.SphereGeometry(D.rayon,64,40);g.scale(-1,ECHELLE,1);const mur=new T.Mesh(g,new T.MeshBasicMaterial({map:t,fog:false,color:D.fond}));mur.renderOrder=-1;mur.visible=false;salle.add(mur);

    // La photo est écrêtée : on rend aux lampes la puissance qu'elles ont en vrai, sinon elles n'éclairent rien
    const w=256,h=128,c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(t.image,0,0,w,h);const d=x.getImageData(0,0,w,h).data,f=new Float32Array(w*h*4),lin=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
    for(let i=0;i<w*h;i++){const j=(h-1-(i/w|0))*w+i%w,q=[0,1,2].map(k=>lin(d[i*4+k]/255)),l=q[0]*.21+q[1]*.72+q[2]*.07,k=1+15*Math.max(0,(l-.72)/.28)**2;for(let n=0;n<3;n++)f[j*4+n]=(q[n]*(1-D.gris)+l*D.gris)*k*(D.env||1);f[j*4+3]=1}
    const e=new T.DataTexture(f,w,h,T.RGBAFormat,T.FloatType);e.mapping=T.EquirectangularReflectionMapping;e.colorSpace=T.LinearSRGBColorSpace;e.minFilter=e.magFilter=T.LinearFilter;e.needsUpdate=true;
    const p=new T.PMREMGenerator(r),env=p.fromEquirectangular(e).texture;p.dispose();e.dispose();return photos[nom]={mur,env};
  };
  const mettreDecor=async nom=>{
    if(!DECORS[nom])nom='salle';let s=null;let souci=null;if(DECORS[nom].fichier||nom==='perso')try{if(nom==='perso'&&!imagePerso)throw new Error('aucune image');s=await chargerPhoto(nom)}catch(e){console.warn('[décor]',e);souci=e.message;nom='nuit'}
    const D=DECORS[nom];decorVu=nom;for(const n in photos)photos[n].mur.visible=n===nom;sc.environment=s?s.env:null;sc.fog=s?null:new T.Fog(NUIT,11,24);
    avecPublic=!!D.public;if(D.public)foule.b.material.color.set(D.public);solArene.visible=nom==='arene';
    ciel.intensity=D.ciel;so.intensity=D.soleil;so.color.set(s?'#fffaf2':'#fff3dd');lampe3.intensity=D.face;for(const o of cotes_){o.l.intensity=s?D.cotes:o.f;o.l.color.set(nom==='salle'?'#fff1e6':o.c)}
    tapis.material.color.set(D.tapis);r.toneMappingExposure=D.expo;return souci;
  };
  const mat=(c,o={})=>new T.MeshStandardMaterial({color:c,roughness:.55,...o}),PEAU=mat('#e2a77f'),TENUE=mat('#1f8f86'),SHORT=mat('#22324d'),BOTTE=mat('#f4f6fa');
  const simple=new T.Group();sc.add(simple);const ajoute=m=>{m.castShadow=true;simple.add(m);return m},boule=(R,m)=>ajoute(new T.Mesh(new T.SphereGeometry(R,28,20),m));
  const os=(R,R2,m)=>{const o=ajoute(new T.Mesh(new T.CylinderGeometry(R2,R,1,20),m));o.userData.a=boule(R,m);o.userData.b=boule(R2,m);return o};
  const Y=new T.Vector3(0,1,0),d=new T.Vector3(),place=(o,a,b)=>{d.subVectors(b,a);const l=d.length()||.001;o.position.addVectors(a,b).multiplyScalar(.5);o.scale.set(1,l,1);o.quaternion.setFromUnitVectors(Y,d.divideScalar(l));o.userData.a.position.copy(a);o.userData.b.position.copy(b)};
  const tronc=os(.36,.46,TENUE),bassin=boule(.38,SHORT),tete=boule(.38,PEAU),cou=os(.15,.15,PEAU),bandeau=ajoute(new T.Mesh(new T.TorusGeometry(.365,.055,12,36),mat('#ffd23f')));
  const yeux=[-1,1].map(()=>boule(.055,mat('#1b2a41',{roughness:.2}))),nez=boule(.06,PEAU);
  const B={};for(const c of['G','D'])B[c]={epaule:boule(.21,TENUE),haut:os(.16,.13,PEAU),avant:os(.13,.11,PEAU),gant:boule(.27,mat(c==='G'?'#2e9be6':'#ee4266')),pouce:boule(.12,mat(c==='G'?'#2e9be6':'#ee4266')),cuisse:os(.2,.16,SHORT),tibia:os(.15,.11,PEAU),pied:boule(.17,BOTTE)};
  const cam=new T.PerspectiveCamera(32,1,.1,50),cote=new T.PerspectiveCamera(32,1,.1,50),cam3=new T.PerspectiveCamera(40,1,.1,60);let adv=null,cine=null,appuisJ=null,appuisA=null,az=0,el=.08,drag=null,lisse=null,eclat={G:null,D:null};
  cv.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY];cv.setPointerCapture(e.pointerId)});
  cv.addEventListener('pointermove',e=>{if(!drag)return;az-=(e.clientX-drag[0])*.008;el=borne(el+(e.clientY-drag[1])*.006,-.2,1.2);drag=[e.clientX,e.clientY]});
  for(const n of['pointerup','pointercancel'])cv.addEventListener(n,()=>{drag=null});
  // Deux os de longueur connue entre a et b, le coude (ou genou) du côté indiqué.
  const plier=(a,b,L1,L2,cote_)=>{const v=b.clone().sub(a);let l=v.length();const max=(L1+L2)*.995;if(l>max){b.copy(a).addScaledVector(v,max/l);l=max}l=Math.max(l,Math.abs(L1-L2)+.05);v.normalize();const x=(L1*L1-L2*L2+l*l)/(2*l),h=Math.sqrt(Math.max(0,L1*L1-x*x)),n=cote_.clone().sub(a);n.addScaledVector(v,-n.dot(v));if(n.lengthSq()<1e-4)n.set(0,-1,0);return a.clone().addScaledVector(v,x).addScaledVector(n.normalize(),h)};
  const BRAS=.6,AVB=.58,GARDE=14,ANIM=11,FLEXION=.2,TRONC=1.2,HAUT=.66; // degrés ajoutés au buste : en jeu, et dans les animations
  const V=(x,y,z)=>new T.Vector3(x,y,z);let larg=null,angle=0,regard=[0,0],tourne=[0,0];
  // L'image arrive 30 fois par seconde, l'écran en affiche 60 : entre deux images, chaque point continue sur sa lancée.
  // Le filtre s'adapte : très stable quand le corps est calme, presque sans retard quand il va vite.
  let suivi=null,vus=null,modele=null,fixe=null,penche=GARDE,torse0=null,court=1,tete0=.29,incline=0,tailles=null,recule=0;
  // Posture de boxeur : le buste se penche, le bassin recule un peu. Les bras suivent les épaules sans changer de direction,
  // pour que les coups partent toujours vers la même cible.
  const pencher=(P,deg,L=0)=>{const y=P.c.y-P.bassin.y,z=P.c.z-P.bassin.z,a=(L?0:Math.atan2(z,y))+deg*Math.PI/180,h=L||Math.hypot(y,z),dz=h*Math.sin(a)-z,dy=h*Math.cos(a)-y,rec=dz*.35;
    for(const k in P)if(!/^[hgao][GD]$/.test(k)&&k!=='bassin')P[k].add(V(0,dy,dz-rec));
    for(const k of['cou','tete','crane'])if(P[k])P[k].add(V(0,-Math.abs(dz)*.05,dz*(k==='crane'?.32:.22)));
    P.bassin.z-=rec;for(const k of['hG','hD'])if(P[k])P[k].z-=rec;return P};
  // Petites boules claires : la position mesurée du poing, avant l'aimant.
  const brut={G:null,D:null},fant={};for(const c of['G','D']){const m=new T.Mesh(new T.SphereGeometry(.1,18,12),new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.75,depthTest:false}));m.renderOrder=9;m.visible=false;sc.add(m);fant[c]=m}
  // Personnage libre : bras filtrés autour de leur épaule, le reste avec le corps (calme.js)
  const calme=creerCalme(),apaiser=(J,dt,echange)=>{
    const S={},f=(k,v,q)=>v.set(...calme.filtrer(k,v.toArray(),dt,q));for(const k of['G','D'])for(const n of['p','c'])S[n+k]=J[n+k].clone().sub(J['s'+k]);
    for(const k in J)if(!/^[pc][GD]$/.test(k))f(k,J[k],'corps');
    for(const k of['G','D'])for(const n of['c','p'])J[n+k].copy(f(n+k,S[n+k],echange?k==='G'?'D':'G':k)).add(J['s'+k]);
  };
  const viser=(J,dt)=>{for(const k in J){const o=vus.s[k];if(!o){vus.s[k]={c:J[k].clone(),v:V(0,0,0),n:0};continue}const v=J[k].clone().sub(o.c).divideScalar(dt);if(v.length()>40)v.setLength(40);const n=v.length();o.v.lerp(v,.6);o.n+=(n-o.n)*(n>o.n?.8:.25);o.c.copy(J[k])}vus.t=performance.now()};
  // Un ressort sans rebond rejoint le point visé : la position et la vitesse changent en douceur, donc aucun à-coup entre deux images.
  // Lent, il efface les tremblements ; rapide, il colle au geste. Les mains suivent plus vite que le reste du corps.
  const avancer=dt=>{if(!vus)return;const age=Math.min(.05,(performance.now()-vus.t)/1000);for(const k in vus.s){const o=vus.s[k],main=/^[pc][GD]$/.test(k),e=borne((o.n-.8)/3,0,1),b=o.c.clone().addScaledVector(o.v,age*(main?1:.8)*e);if(!lisse[k]){lisse[k]=o.c.clone();o.d=V(0,0,0);continue}
    const d=o.d||(o.d=V(0,0,0)),vite=main?.021:.03,tau=vite+((main?.12:.13)-vite)*Math.exp(-o.n/(main?1.6:2.2)),w=2/tau,x=w*dt,f=1/(1+x+.48*x*x+.235*x*x*x),g=lisse[k].clone().sub(b),q=d.clone().addScaledVector(g,w).multiplyScalar(dt);d.addScaledVector(q,-w).multiplyScalar(f);lisse[k].copy(b).add(g.add(q).multiplyScalar(f))}
    const r=1-Math.exp(-dt/.055);for(const i of[0,1])tourne[i]+=(regard[i]-tourne[i])*r};
  return{
    // p : pose ; asp : largeur/hauteur ; av : avancée des poings (0 à 1, ou null) ; ref : position de départ
    // longueurs des bras mesurées bras en croix, en largeurs d'épaules
    mesures:null,mocap:null,calme:false,mains:null,vue3:false,vueCoach:false,fps:false,oeil1:null,acteur:null,coup3:null,zones:null,garde3:null,ring:null,finKo:0,pas:null,decale:0,elan:.75,
    // vrai : comme si on regardait quelqu'un d'autre (sa gauche est à droite de l'écran) ; faux : miroir
    inverse:false,
    orient:{G:null,D:null},poings:null,// poings : côté de l'index de chaque main (essai de « Moi en 3D »)
    poser(p,asp,av,ref,dt=.033){
      dt=borne(dt,.008,.1);
      const P=p.points,q=(i)=>[P[i].x*asp,P[i].y],[ax,ay]=q(11),[bx,by]=q(12),l=Math.hypot(ax-bx,ay-by);if(l<.02)return;
      const doux=this.calme&&larg!=null;if(doux)calme.image(dt,P,asp,larg,this.mains);else calme.remise();const lent=n=>doux?calme.lent(n):1;
      if(p.monde){const m=p.monde,a=Math.atan2(m[11].z-m[12].z,Math.max(.05,Math.abs(m[11].x-m[12].x)));angle+=(borne(a,-1.35,1.35)-angle)*(1-Math.exp(-dt/(.05*lent(6))))}
      // Buste : posture de garde, plus l'élan du coup (surtout au corps). L'inclinaison du joueur est mesurée plus bas.
      {let coup=0;for(const k of['G','D']){const o=this.mocap&&this.mocap[k];if(o&&o.h){const bas=borne(-(o.h[1]+o.a[1])/2-.25,0,.4)/.4;coup=Math.max(coup,borne(o.av,0,1)*(4+9*bas))}}
        const v=GARDE+coup*this.elan;penche+=(v-penche)*(1-Math.exp(-dt/(v>penche?.09:.22)))}
      const w=l/Math.max(.55,Math.cos(angle));if(larg==null)larg=w;else if(Math.abs(angle)<.75)larg+=(w-larg)*Math.min(1,dt*1.2); // de profil, la largeur des épaules ne dit plus rien de la taille
      const mx=(ax+bx)/2,my=(ay+by)/2,ox=ref?borne((mx-ref.ex*asp)/larg,-1.5,1.5):0,oy=ref?borne((ref.ey-my)/larg*HAUT,-1.4,.6):0,c=V(ox,oy,0),co=Math.cos(angle),si=Math.sin(angle);
      // Buste penché ou reculé. L'inclinaison que donne l'IA est peu sûre. Penché en avant : la tête descend vers les épaules et le torse
      // paraît plus court. Reculé : la tête bascule, le nez passe au-dessus des oreilles, ce qui n'arrive presque jamais autrement.
      let hx=0;{const u=P[23],v=P[24],g=P[7],d=P[8];let f=1,vise=0,rec=0,zv=0;
        if(u&&v&&u.v>.5&&v.v>.5){const h=((u.y+v.y)/2-my)/larg;hx=((u.x+v.x)/2*asp-mx)/larg;const h_=borne(h,1.3,2.5);if(torse0==null)torse0=Math.max(1.6,h_);else if(Math.abs(angle)<.6)torse0+=(h_-torse0)*(1-Math.exp(-dt/(h_>torse0?.8:15)));f=borne(h/torse0,.5,1)}
        court+=(f-court)*(1-Math.exp(-dt/(.07*lent(4))));
        if(torse0&&g&&d&&Math.min(g.v,d.v)>.3){
          const e=(my-(g.y+d.y)/2)/larg/torse0,bas=tete0-e,tc=Math.acos(borne(court/.95,.5,1))*57.3;
          if(court>.92&&Math.abs(bas)<.06)tete0+=(e-tete0)*Math.min(1,dt/4);
          const nez=(P[0].y-(g.y+d.y)/2)/larg/torse0,m=p.monde,pit=m?Math.atan2(-(m[11].z+m[12].z)/2,Math.max(.1,-(m[11].y+m[12].y)/2))*57.3:0;
          rec=borne((.008-nez)/.028,0,1);
          const t=[Math.hypot((u.x+v.x)/2*asp-mx,(u.y+v.y)/2-my),l/Math.max(.4,Math.cos(angle)),Math.hypot((g.x-d.x)*asp,g.y-d.y)];
          if(!tailles||tailles.some(x=>!(x>0)))tailles=t.slice();
          // penché en avant, la tête garde sa taille ou grossit ; si elle rapetisse, c'est qu'elle s'éloigne
          const loin=Math.abs(regard[0])<.45?borne((.95-t[2]/tailles[2])/.09,0,1):0,av=borne(bas/.045,0,1)*(1-loin);vise=av*(1-rec)*borne(.55*36*bas/.125+.45*tc,0,62)-rec*(15+15*borne((4-pit)/12,0,1));
          // Esquive rapide : tout le haut du corps s'éloigne, donc rapetisse à l'image. On compare à la taille des dernières secondes.
          const q=t.map((x,i)=>x/tailles[i]).sort((a,b)=>a-b)[1];
          for(let i=0;i<3;i++)tailles[i]+=(t[i]-tailles[i])*Math.min(1,dt/(t[i]>tailles[i]?.7:3));
          if(Math.abs(angle)<.95)zv=-borne((1/borne(q,.6,1.4)-1-.08)*8,0,1.15)*(1-av);
        }
        recule+=(zv-recule)*(1-Math.exp(-dt/(.06*lent(9))));this.mesureRecul=recule;
        this.mesureBuste=vise;incline+=(vise-incline)*(1-Math.exp(-dt/(.07*lent(8))))}
      const buste=(incline>0?penche+incline*(1-penche/60):penche+incline)+recule*9;
      const pt=(i,z)=>V((P[i].x*asp-mx)/larg+ox,(my-P[i].y)/larg+oy,z),E={};
      const J={c,nez:pt(0,.4),bassin:V(ox+borne(hx,-.7,.7)*.8,oy-TRONC*Math.cos(buste/57.3)/Math.cos(GARDE/57.3),-.06)},flex=v=>{for(const k in v)v[k].y-=FLEXION};
      for(const[k,s,e,g,h]of[['G',-1,11,13,15],['D',1,12,14,16]]){
        const M=this.mesures&&this.mesures[k],S=V(ox+s*.5*co,oy+(my-P[e].y)/larg,s*.5*si),L1=M?M.haut:.85,L2=M?M.avant:.9,a=av&&av[k];
        // Un os garde sa longueur : s'il paraît plus court à l'image, c'est qu'il pointe vers la caméra (ou s'en éloigne).
        const arriere=p.monde&&p.monde[g].z-p.monde[e].z>.06?-1:1,pe=pt(g,0),dc=Math.hypot(pe.x-S.x,pe.y-S.y),ze=S.z+arriere*Math.sqrt(Math.max(0,L1*L1-dc*dc))*(M?1:.8),pg=pt(g,ze),ph=pt(h,0),df=Math.hypot(ph.x-pg.x,ph.y-pg.y);
        const mo=this.mocap&&this.mocap[k];if(mo){if(mo.net){pg.x=S.x+L1*mo.h[0];pg.y=S.y+L1*mo.h[1];ph.x=pg.x+L2*mo.a[0];ph.y=pg.y+L2*mo.a[1]}pg.z=S.z+L1*mo.zh;ph.z=pg.z+L2*mo.za;if(mo.dir){ph.x+=(pg.x+L2*mo.dir[0]-ph.x)*mo.dw;ph.y+=(pg.y+L2*mo.dir[1]-ph.y)*mo.dw}if(mo.aim){const T=1.85,b=mo.aim;brut[k]=ph.clone();pg.add(V(b.coude[0]*T,b.coude[1]*T,b.coude[2]*T));ph.add(V(b.poing[0]*T,b.poing[1]*T,b.poing[2]*T))}else brut[k]=null}else ph.z=a!=null?S.z+.5+a*(L1+L2-.6):ze+Math.sqrt(Math.max(0,L2*L2-df*df))*(M?.95:.6);
        const re=(BRAS+AVB)/(L1+L2);for(const x of[pg,ph,brut[k]])if(x)x.sub(S).multiplyScalar(re).add(S);
        J['s'+k]=S;J['p'+k]=ph;J['c'+k]=pg;
      }
      // Jambes : suivies seulement si les genoux et les chevilles sont bien visibles.
      const jambes=[23,24,25,26,27,28].every(i=>P[i]&&P[i].v>.6&&P[i].y<1.02)&&Math.max(P[27].y,P[28].y)-(P[23].y+P[24].y)/2>larg*1.3;
      if(jambes)for(const[k,h,g,a]of[['G',23,25,27],['D',24,26,28]]){J['h'+k]=pt(h,-.05);J['g'+k]=pt(g,.25);J['a'+k]=pt(a,0)}
      if(!lisse){lisse={};vus={s:{},t:0}}if(this.inverse){for(const k in J)J[k].x*=-1;for(const b of[brut.G,brut.D])if(b)b.x*=-1;for(const n of['s','c','p','h','g','a'])if(J[n+'G'])[J[n+'G'],J[n+'D']]=[J[n+'D'],J[n+'G']];[brut.G,brut.D]=[brut.D,brut.G]}
      if(!jambes){flex(J);for(const b of[brut.G,brut.D])if(b)b.y-=FLEXION}
      const epAvant={G:J.sG.clone(),D:J.sD.clone()};pencher(J,buste,TRONC);if(recule<-.01)for(const k in J)if(!/^[ga][GD]$/.test(k))J[k].z+=recule*(k==='bassin'?.55:.8);for(const k of['G','D'])if(brut[k]){brut[k].add(J['s'+k].clone().sub(epAvant[k]))}
      if(doux)apaiser(J,dt,this.inverse);viser(J,dt);
      // Regard : position du nez entre les deux oreilles.
      const og=P[7],od=P[8];if(og&&od&&Math.abs(og.x-od.x)>.01){const e=Math.abs(og.x-od.x)*asp,m=(og.x+od.x)/2;const l=borne((P[0].x-m)*asp/e*1.5,-1.1,1.1),b=borne(((og.y+od.y)/2-P[0].y)/e+.18,-.7,.7);const r=doux?1-Math.exp(-dt/(.07*lent(9))):.35;regard[0]+=(l-regard[0])*r;regard[1]+=(b-regard[1])*r}
      suivi={jambes,oy};
    },
    // Personnage simple pour une animation, si le modèle 3D n'est pas là
    simplifier(P){
      place(tronc,P.bassin.clone().add(V(0,.25,0)),P.c.clone().add(V(0,-.28,0)));bassin.position.copy(P.bassin);const t=P.tete.clone().lerp(P.crane,.4);tete.position.copy(t);place(cou,P.c,t);bandeau.position.copy(t).add(V(0,.13,0));yeux.forEach((y,i)=>y.position.copy(t).add(V((i?1:-1)*.14,-.02,.35)));nez.position.copy(t).add(V(0,-.1,.38));
      for(const k of['G','D']){const b=B[k];b.epaule.position.copy(P['s'+k]);place(b.haut,P['s'+k],P['c'+k]);place(b.avant,P['c'+k],P['p'+k]);b.gant.position.copy(P['p'+k]);b.pouce.position.copy(P['p'+k]);place(b.cuisse,P['h'+k],P['g'+k]);place(b.tibia,P['g'+k],P['a'+k]);b.pied.position.copy(P['a'+k])}
    },
    placer(){
      const os3={};
      const{jambes,oy}=suivi;
      const s=lisse,avant=V(Math.sin(-angle)*.0,0,1);
      place(tronc,s.bassin.clone().add(V(0,.25,0)),s.c.clone().add(V(0,-.28,0)));bassin.position.copy(s.bassin);
      const t=V(s.c.x+(s.nez.x-s.c.x)*.75,s.c.y+borne((s.nez.y-s.c.y)*.9,.45,.85)+.02,s.c.z+.15);tete.position.copy(t);place(cou,s.c.clone().add(V(0,-.05,0)),t);
      const rg=new T.Euler(-tourne[1],tourne[0]*(this.inverse?-1:1),0,'YXZ'),face=(x,y,z)=>V(x,y,z).applyEuler(rg).add(t);bandeau.position.copy(face(0,.13,0));bandeau.rotation.set(Math.PI/2-.12-tourne[1],0,-tourne[0]);yeux.forEach((y,i)=>y.position.copy(face((i?1:-1)*.14,-.02,.35)));nez.position.copy(face(0,-.1,.38));
      const mt=performance.now(),pas=this.ring&&this.vue3?appuisJ.maj(this.dt||0,this.repos||{G:[-.38,.46],D:[.38,-.46]}):null,repos={};
      // les hanches suivent les épaules, en tournant moins
      const tz=borne((s.sD.z-s.sG.z)*.6,-.85,.85);
      for(const[k,g]of[['G',-1],['D',1]]){
        const b=B[k],S=s['s'+k],H=s['p'+k].clone();
        // Un gant ne peut pas entrer dans le corps ni dans la tête : il reste devant.
        for(const[x,y,r,z]of[[s.c.x,borne(H.y,s.bassin.y-.2,s.c.y),.76,-.04+(s.c.z-s.bassin.z)*borne((H.y-s.bassin.y)/1.2,0,1)+s.bassin.z],[t.x,t.y,.68,t.z]]){const e=r*r-(H.x-x)**2-(H.y-y)**2;if(e>0)H.z=Math.max(H.z,z+Math.sqrt(e))}
        const C=plier(S,H,BRAS,AVB,s['c'+k].clone().add(V(g*.05,-.15,0)));b.epaule.position.copy(S);place(b.haut,S,C);place(b.avant,C,H);os3['s'+k]=S;os3['c'+k]=C;os3['p'+k]=H;
        const dir=H.clone().sub(C).normalize();b.gant.position.copy(H).addScaledVector(dir,.12);const o=this.orient[k],pv=o?o([-g*.2,.08,.06]):[-g*.2,.08,.06];b.pouce.position.copy(b.gant.position).add(V(...pv));
        fant[k].visible=!!brut[k];if(brut[k])fant[k].position.lerp(brut[k],.5);
        const f=eclat[k];const on=f&&mt-f.t<700;b.gant.material.color.set(on?f.c:(k==='G'?'#2e9be6':'#ee4266'));b.pouce.material.color.copy(b.gant.material.color);b.gant.material.emissive.set(on?f.c:'#000');b.gant.material.emissiveIntensity=on?.5*(1-(mt-f.t)/700):0;b.gant.scale.setScalar(on?1.18:1);
        if(jambes&&s['h'+k]&&s['a'+k]){const ha=s['h'+k].clone(),pi=s['a'+k].clone();pi.y=Math.max(SOL+.2,pi.y);repos[k]=[pi.x,pi.z];if(pas)pi.add(V(...pas[k]));const ge=plier(ha,pi,1.02,1.08,s['g'+k].clone().add(V(0,0,1)));place(b.cuisse,ha,ge);place(b.tibia,ge,pi);b.pied.position.copy(pi).add(V(0,0,.1));b.pied.scale.set(1,.65,1.6);Object.assign(os3,{['h'+k]:ha,['g'+k]:ge,['a'+k]:pi,['o'+k]:pi.clone().add(V(g*.08,-.17,.33))});continue}
        const ha=s.bassin.clone().add(V(g*.22*Math.sqrt(1-tz*tz),-.1,g*.22*tz)),saut=Math.max(0,oy-.17),pi=V(ha.x+g*.16,SOL+.2+saut,(k==='G'?1:-1)*.46*(!!this.gaucher!==this.inverse?-1:1));repos[k]=[pi.x,pi.z];if(pas)pi.add(V(...pas[k]));const ge=plier(ha,pi,1.02,1.08,ha.clone().add(V(g*.3,-.9,1.2)));place(b.cuisse,ha,ge);place(b.tibia,ge,pi);b.pied.position.copy(pi).add(V(0,0,.1));b.pied.scale.set(1,.65,1.6);Object.assign(os3,{['h'+k]:ha,['g'+k]:ge,['a'+k]:pi,['o'+k]:pi.clone().add(V(g*.08,-.17,.33))});
      }
      this.repos=repos;
      if(modele){
        os3.c=s.c;os3.bassin=s.bassin;os3.tete=t;os3.rotTete=new T.Quaternion().setFromEuler(rg);if(this.poings&&!this.vue3)for(const k of['G','D']){const o=this.poings[this.inverse?k==='G'?'D':'G':k];if(o&&o.w>0)os3['t'+k]={v:V(o.v[0]*(this.inverse?-1:1),o.v[1],o.v[2]),w:o.w}}modele.poser(os3);
        for(const k of['G','D']){const f=eclat[k],on=f&&mt-f.t<700;modele.gant(k,on?f.c:(k==='G'?'#2e9be6':'#ee4266'),on?.5*(1-(mt-f.t)/700):0)}
      }
    },
    // Un coup est parti : le contact est calculé tout de suite, et l'acteur joue l'animation qui y mène
    frapper3(cote,type,vol,plein=true,al={}){this.coup3={cote,type,r:this.viserCoup(cote,type)};
      // le point visé reste accroché au corps de l'adversaire : s'il bouge pendant le coup, le poing le suit
      const r=this.coup3.r,Z=this.zones;// (sauf s'il a esquivé : le poing passe là où il était)
      if(r.gant&&Z&&r.quoi!=='loin'&&!al.vide){let i=-1;if(r.quoi==='garde'){let m=9;Z.Z.forEach((z,n)=>{const d=Math.hypot((z.a.x+z.b.x)/2-r.point.x,(z.a.y+z.b.y)/2-r.point.y,(z.a.z+z.b.z)/2-r.point.z);if(z.nom==='garde'&&d<m){m=d;i=n}})}
        const ancre=()=>{const N=this.zones;if(!N)return null;if(i>=0){const z=N.Z[i];return z&&z.nom==='garde'?z.a:null}return r.quoi==='corps'?N.corps:N.tete},a0=ancre();if(a0){const o={x:r.gant.x-a0.x,y:r.gant.y-a0.y,z:r.gant.z-a0.z};let der=r.gant;r.vivant=()=>{const a=ancre();if(a)der={x:a.x+o.x,y:a.y+o.y,z:a.z+o.z};return der}}}
      if(this.acteur)this.acteur.recevoir({quoi:'coup',cote,type,vol,r:this.coup3.r,plein,amp:al.amp,vit:al.vit},!!this.gaucher)},
    viserCoup(cote,type){const l=this.derniere,k=cote<0?'D':'G';return l&&this.zones&&l['s'+k]?contact(this.zones,type,l['s'+k],l['p'+k],cote):{quoi:type.endsWith('corps')?'corps':'tete',point:null,gant:null,fente:0}},
    contact3(cote,type){const x=this.coup3;return x&&x.cote===cote&&x.type===type&&x.r?x.r:this.viserCoup(cote,type)},
    outils:{plier,pencher:P=>pencher(P,ANIM)},
    // une image du joueur en combat : l'animation, puis les appuis au sol
    incarner(dt){
      if(suivi)avancer(dt);this.acteur.dist=this.ring?this.ring.dist:0;const P=this.acteur.jouer(dt,suivi?lisse:null,!!this.gaucher,this.fps,this.posture||'garde'),d=appuisJ.maj(dt,{G:[P.aG.x,P.aG.z+P.fente*.45],D:[P.aD.x,P.aD.z+P.fente*.45]});
      for(const c of['G','D']){const a=P['a'+c],L=P.longueurs[c],v=V(d[c][0],d[c][1],d[c][2]+P.fente*.45);a.add(v);P['o'+c].add(v);P['g'+c]=plier(P['h'+c],a,L[2],L[3],P['g'+c].clone().add(v).add(V(0,0,.4)))}
      this.subir(P,dt,this.koJ||0);P.sansTete=!!this.fps;this.derniere=P;fixe=P;
    },
    decor:mettreDecor,
    // une image du joueur, prise sur son appareil ; rien n'est envoyé
    imagePerso(f){imagePerso=f;const v=photos.perso;if(v){salle.remove(v.mur);v.mur.geometry.dispose();v.mur.material.map.dispose();v.env.dispose();delete photos.perso}},
    inverser(on){this.inverse=on;lisse=null;vus=null;suivi=null},
    frappe(c,couleur){eclat[this.inverse?(c==='G'?'D':'G'):c]={t:performance.now(),c:couleur}},
    dessiner(dt=.016){
      this.dt=dt;// combat fini : plus d'animation, le personnage suit librement les vrais mouvements du joueur
      const libre=this.libre&&this.vue3&&suivi;if(libre)fixe=null;else if(this.acteur&&this.vue3&&this.ring&&(dt>0||!fixe))this.incarner(dt);
      if(fixe){
        for(const c of['G','D'])fant[c].visible=false;
        const g=this.gantsCoach;if(modele&&this.enFeu&&this.vue3){modele.poser(fixe);for(const k of['G','D'])modele.gant(k,'#ff5a12',.55+.2*Math.sin(performance.now()*.02))}else if(modele){modele.poser(fixe);modele.gant('G',g?g.G:'#2e9be6',g&&g.vif==='G'?.35:0);modele.gant('D',g?g.D:'#ee4266',g&&g.vif==='D'?.35:0)}else this.simplifier(fixe);
      }else if(suivi){avancer(dt);this.placer()}
      const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;const n=r.getSize(new T.Vector2());if(n.x!==w||n.y!==h)r.setSize(w,h,false);
      const v3=this.vue3&&this.ring;for(const o of cordes3)o.visible=!!v3;for(const o of cotesRing.arriere)o.visible=true;for(const n of poteaux)n.visible=true;lampe3.visible=!!v3;public3.visible=!!v3&&avecPublic;public3.scale.setScalar(1);if(adv)adv.groupe.visible=!!v3&&!libre;
      if(!v3){salle.position.set(0,0,0);salle.rotation.y=0;salle.scale.set(1,1,1);so.position.set(-3,6,5);cam3.up.set(0,1,0)}
      if(v3){
        // Le joueur reste au centre du calcul : c'est la salle qui tourne et se déplace autour de lui.
        for(const k of['G','D'])fant[k].visible=false;const R=this.ring,[ox,oz]=R.local(0,0),sa=Math.sin(R.angle),ca=Math.cos(R.angle);
        salle.position.set(ox,0,oz);salle.rotation.y=-R.angle;salle.scale.set(ECHELLE,1,ECHELLE);so.position.set(-3*ca-5*sa,6,-3*sa+5*ca);animerPublic(performance.now()/1000,this.finKo>0?1:0);
        const v=this.fps&&this.derniere&&!libre?this.premierePersonne(dt,w/h):cine.maj(dt,{finKo:libre?0:this.finKo,large:w/h,face:libre,chute:this.koJ,cote:libre?1:this.cote||1}),bord=COIN*ECHELLE-.15;cam3.fov=v.champ;cam3.aspect=w/h;cam3.position.set(v.x,v.y,v.z);cam3.up.set(0,1,0);cam3.lookAt(v.vx,v.vy,v.vz);cam3.rotateZ(v.roulis);if(this.tremble>0){const s=this.tremble*(this.fps?.035:.07),q=performance.now();cam3.translateX(s*Math.sin(q*.11));cam3.translateY(s*Math.sin(q*.137+1));cam3.rotateZ(s*.18*Math.sin(q*.09))}cam3.updateProjectionMatrix();cam3.updateMatrixWorld();
        // les cordes entre la caméra et les boxeurs disparaissent
        for(const[l,dehors]of[[cotesRing.gauche,v.monde[0]<-bord],[cotesRing.droite,v.monde[0]>bord],[cotesRing.arriere,v.monde[1]<-bord],[cordes3,v.monde[1]>bord]])for(const o of l)o.visible=!dehors;
        for(const n of poteaux)n.visible=Math.hypot(n.position.x*ECHELLE-v.monde[0],n.position.z*ECHELLE-v.monde[1])>3.4;
        r.setScissorTest(false);r.shadowMap.needsUpdate=true;r.setViewport(0,0,w,h);r.render(sc,cam3);return;
      }
      // le coach, seul, de face : on le voit des pieds à la tête, avec le public derrière lui
      if(this.vueCoach){
        for(const o of cotesRing.gauche)o.visible=true;public3.visible=avecPublic;public3.scale.setScalar(.85);for(const o of cotesRing.droite)o.visible=true;animerPublic(performance.now()/1000);
        cam3.fov=40;cam3.aspect=w/h;cam3.position.set(-1.7,.25,8);cam3.lookAt(0,-.95,0);cam3.updateProjectionMatrix();r.setScissorTest(false);r.shadowMap.needsUpdate=true;r.setViewport(0,0,w,h);r.render(sc,cam3);return;
      }
      const R=8.8,m=w/2|0;cam.aspect=cote.aspect=m/h;cam.position.set(Math.sin(az)*Math.cos(el)*R,-1+Math.sin(el)*R,Math.cos(az)*Math.cos(el)*R);cam.lookAt(0,-1.2,.2);cote.position.set(-R,-.7,.5);cote.lookAt(0,-1.2,.5);
      if(this.decale)cam.setViewOffset(m,h,-this.decale,0,m,h);else cam.clearViewOffset();r.setScissorTest(true);r.shadowMap.needsUpdate=true;for(const[c,x]of[[cam,0],[cote,m]]){
        for(const o of cotesRing.gauche)o.visible=c===cam;c.updateProjectionMatrix();r.setViewport(x,0,m,h);r.setScissor(x,0,m,h);r.render(sc,c)}
    },
    // Modèle 3D : celui du jeu, ou un fichier .glb du joueur. S'il ne se charge pas, le personnage simple reste.
    async charger(source){const m=await chargerModele(T,source);if(modele)sc.remove(modele.groupe);modele=m;sc.add(m.groupe);simple.visible=false},
    get aModele(){return!!modele},
    // ---------- combat à la 3e personne ----------
    async preparerAdversaire(source){if(adv&&adv.source===source)return;const n=await chargerModele(T,source);if(adv)sc.remove(adv.groupe);adv=n;adv.source=source;sc.add(adv.groupe);adv.groupe.visible=false},
    get adversairePret(){return!!adv},
    secouer(f=1){this.elan1=Math.min(1.6,(this.elan1||0)+f);if(cine)cine.choc(f)},
    // Donne le ring au personnage : ses pieds se plantent au sol, et la caméra suit
    entrer(ring){this.ring=ring;this.finKo=0;cine=creerCamera(ring);appuisJ=creerAppuis(ring);appuisA=creerAppuis(ring);cine.debut()},
    sortir(){this.koJ=0;this.libre=false;for(const n in this.chocsJ)this.chocsJ[n].x=this.chocsJ[n].v=0;for(const n in this.chocs)this.chocs[n].x=this.chocs[n].v=0;this.oeil1=null;this.acteur=this.coup3=this.zones=this.garde3=this.derniere=null;this.ring=null;this.pas=null;this.finKo=0},
    nouvelAdversaire(){this.garde3=null;if(appuisA)appuisA.vider()},
    // Un coup reçu pousse la tête, le buste et les gants de l'adversaire ; des ressorts les ramènent, avec un petit rebond, comme un vrai corps
    encaisser(cote,type,force,quoi){
      const c=this.chocs,f=borne(.62+force*.085,.7,1.9),x=type.startsWith('crochet'),u=type==='uppercut',pousse=(n,d)=>{c[n].v+=d*c[n].w/.62};
      if(quoi==='garde'){pousse('gz',-.2*f);pousse('gx',-cote*(x?.16:.05)*f);pousse('bz',-.09*f);pousse('tz',-.07*f);pousse('tour',-cote*.1*f);return}
      if(quoi==='corps'){pousse('pli',.46*f);pousse('bx',-cote*(x?.17:.04)*f);pousse('tour',-cote*(x?.3:.12)*f);pousse('tz',.12*f);pousse('gy',-.22*f);return}
      pousse('tx',-cote*(x?.58:.14)*f);pousse('tz',-(u?.42:x?.2:.62)*f);pousse('ty',(u?.24:.05)*f);pousse('bx',-cote*(x?.2:.04)*f);pousse('bz',-(x?.12:.3)*f);pousse('tour',-cote*(x?.6:.28)*f);pousse('gy',-.12*f);
    },
    chocs:Object.fromEntries([['tx',17],['ty',17],['tz',17],['bx',10],['bz',10],['tour',11],['pli',9],['gx',15],['gy',9],['gz',15]].map(([n,w])=>[n,{x:0,v:0,w}])),
    // Le joueur encaisse : sa tête et son buste sont poussés, puis reviennent
    chocsJ:Object.fromEntries([['tx',16],['tz',16],['bz',10],['pli',9]].map(([n,w])=>[n,{x:0,v:0,w}])),
    recevoir(type,cote,quoi){
      const c=this.chocsJ,p=(n,d)=>{c[n].v+=d*c[n].w/.62},f=quoi==='bloque'?.28:1;
      if(type.endsWith('corps')){p('pli',.4*f);p('tz',.14*f);if(type.startsWith('crochet'))p('tx',.3*cote*f)}else{p('tz',-(type.startsWith('direct')?.5:.22)*f);p('tx',(type.startsWith('direct')?-.1:-.5)*cote*f);p('bz',-.24*f)}
      this.secouer(quoi==='bloque'?.35:1.15);
    },
    subir(P,dt,ko){
      const R={};for(const n in this.chocsJ){const r=this.chocsJ[n];for(let i=0,h=dt/2;i<2;i++){r.v+=(-r.w*r.w*r.x-1.05*r.w*r.v)*h;r.x+=r.v*h}R[n]=r.x}
      if(Math.abs(R.tx)+Math.abs(R.tz)+Math.abs(R.bz)+Math.abs(R.pli)>.003)for(const n in P){const p=P[n];if(!p.isVector3||/^[gao][GD]$/.test(n))continue;const te=/^(tete|crane)$/.test(n),ba=n==='bassin'||/^h[GD]$/.test(n);
        p.z+=(ba?.3:1)*R.bz+(ba?-.25:.5)*R.pli+(te?R.tz:0);p.y-=(ba?.2:.55)*Math.max(0,R.pli);if(te)p.x+=R.tx}
      if(ko>0){const pieds=P.aG.clone().add(P.aD).multiplyScalar(.5),a=ko*1.5;for(const n in P){const p=P[n];if(!p.isVector3)continue;const y=p.y-SOL,z=p.z-pieds.z;p.y=SOL+Math.max(/^[gao][GD]$/.test(n)?.1:.12+.26*Math.sin(a),y*Math.cos(a)+z*Math.sin(a)*.2);p.z=pieds.z+z*Math.cos(a)-y*Math.sin(a)*.82}}
    },
    // P : pose de l'animation, vue de face. touche : 1 au moment du coup, puis 0. ko : 0 debout, 1 au sol. couleur : sa tenue.
    placerAdversaire(P,{touche=0,cote=1,haut=true,force=3,ko=0,couleur='#2EC4B6',gants='#2a3558',dt=0,garde=null,frappe=null,saut=0}={}){
      if(!adv)return;pencher(P,ANIM);
      // sa garde du moment : les poignets vont là où elle le demande, les coudes suivent
      if(garde&&ko<=0){const g=GARDES[garde],q=1-Math.exp(-dt/.085);if(!this.garde3)this.garde3={G:null,D:null};
        const T=P.tete.clone().lerp(P.crane,.45),C=P.c.clone().lerp(P.bassin,.55);
        for(const[k,s]of[['G',Math.sign(P.sG.x-P.sD.x)||-1],['D',Math.sign(P.sD.x-P.sG.x)||1]]){const b=g.de==='tete'?T:C,vise=V(b.x+s*g.x,b.y+g.y,b.z+g.z).sub(P['p'+k]),v=this.garde3[k]=this.garde3[k]?this.garde3[k].lerp(vise,q):vise;
          const av=P['p'+k].clone(),l1=P['s'+k].distanceTo(P['c'+k]),l2=P['c'+k].distanceTo(P['p'+k]);P['p'+k].addScaledVector(v,frappe&&frappe.main===k?1-frappe.libre:1);P['c'+k]=plier(P['s'+k],P['p'+k],l1,l2,P['s'+k].clone().add(V(s*.35,-.8,.1)));if(P['m'+k])P['m'+k].add(P['p'+k]).sub(av)}}
      // il arme son coup : l'épaule et le gant partent en arrière, tout le corps se ramasse. C'est ce qui prévient le joueur.
      if(frappe&&ko<=0&&frappe.charge>.002){const k=frappe.main,e=frappe.charge,s=Math.sign(P['s'+k].x-P.c.x)||1,cr=frappe.type.startsWith('crochet'),co=frappe.type.endsWith('corps'),B=P.bassin.clone(),an=-s*(cr?.12:.36)*e,cs=Math.cos(an),sn=Math.sin(an);
        for(const n in P){const p=P[n];if(!p.isVector3||/^[gao][GD]$/.test(n))continue;const ba=n==='bassin'||/^h[GD]$/.test(n);p.y-=(co?.42:.1)*e*(ba?.7:1);if(co&&!ba)p.z+=.22*e;if(ba)continue;const x=p.x-B.x,z=p.z-B.z;p.x=B.x+x*cs+z*sn;p.z=B.z-x*sn+z*cs}
        const d=cr?V(s*.62,-.02,-.34):V(s*.2,co?-.05:-.12,-.5);d.multiplyScalar(e);for(const n of['p','m'])if(P[n+k])P[n+k].add(d);const o=P['s'+k].clone().add(V(s*(cr?.8:.5),cr?.1:-.5,-.5));P['c'+k]=plier(P['s'+k],P['p'+k],BRAS,AVB,o)}
      // il vit sur ses appuis : petit rebond, poids d'une jambe à l'autre
      this.vie=(this.vie||0)+dt;const vt=this.vie,mou=ko>0?0:garde==='ouverte'?.4:1,bond=mou*.045*Math.abs(Math.sin(vt*4.3)),bal=mou*.07*Math.sin(vt*2.15),rond_=mou*.06*Math.sin(vt*1.3+1);
      const R={};for(const n in this.chocs){const r=this.chocs[n];for(let i=0,h=dt/2;i<2;i++){r.v+=(-r.w*r.w*r.x-.95*r.w*r.v)*h;r.x+=r.v*h}R[n]=r.x}
      if(ko<=0){const cs=Math.cos(R.tour),sn=Math.sin(R.tour),B=P.bassin.clone(),haut=P.c.y-B.y;
        for(const n in P){const p=P[n];if(!p.isVector3||/^[gao][GD]$/.test(n))continue;if(n==='bassin'||/^h[GD]$/.test(n)){p.x+=bal*.8+R.bx*.35;p.y+=bond-.02-R.pli*.32;p.z+=R.bz*.4-R.pli*.35;continue}
          const x=p.x-B.x,z=p.z-B.z,e=borne((p.y-B.y)/haut,0,1.3),te=/^(tete|crane)$/.test(n),ga=/^[pm][GD]$/.test(n);
          p.x=B.x+x*cs+z*sn+bal*(.8+.3*e)+R.bx*e+(te?R.tx*(n==='crane'?1.6:1)+rond_:0)+(ga?R.gx:0);p.z=B.z-x*sn+z*cs+R.bz*e+R.pli*e*.95+(te?R.tz*(n==='crane'?1.75:1):0)+(ga?R.gz:0);p.y+=bond-R.pli*(.32+.5*e)+(te?R.ty-.25*(R.tx*R.tx+R.tz*R.tz):0)+(ga?R.gy:0)}
        for(const c of['G','D'])for(const[a,b,m]of[['s','p','c'],['h','a','g']]){const l1=a==='s'?BRAS:1.02,l2=a==='s'?AVB:1.08;P[m+c]=plier(P[a+c],P[b+c],l1,l2,P[m+c].clone().add(a==='h'?V(0,0,.3):V(0,-.05,0)))}}
      const ZA=this.ring?this.ring.dist:2.8,k=0,pieds=P.aG.clone().add(P.aD).multiplyScalar(.5);
      for(const n in P){
        const p=P[n],bas=/^[gao][GD]$/.test(n),bs=n==='bassin'||/^h[GD]$/.test(n),te=/^(tete|crane|cou)$/.test(n);
        if(!bas&&k>0){if(haut){p.x-=cote*k*(te?.34:bs?.02:.14);p.z-=k*(te?.42:bs?.05:.2);if(te)p.y-=k*.05}else{p.z+=k*(bs?-.3:.12);p.y-=k*(bs?.06:.26)}}
        // K.-O. : il bascule en arrière autour de ses pieds
        if(ko>0){const a=ko*1.5,y=p.y-SOL,z=p.z-pieds.z;p.y=SOL+Math.max(bas?.1:.12+.26*Math.sin(a),y*Math.cos(a)+z*Math.sin(a)*.2);p.z=pieds.z+z*Math.cos(a)-y*Math.sin(a)*.82;p.y+=saut}
        p.x=-p.x;p.z=ZA-p.z;
      }
      if(this.ring&&ko<=0){const d=appuisA.maj(dt,{G:[P.aG.x,P.aG.z],D:[P.aD.x,P.aD.z]});for(const c of['G','D']){const h=P['h'+c],g=P['g'+c],a=P['a'+c],l1=h.distanceTo(g),l2=g.distanceTo(a),v=V(...d[c]);a.add(v);P['o'+c].add(v);P['g'+c]=plier(h,a,l1,l2,g.add(V(0,0,-.4)))}}
      // l'impact : son corps avance et son gant file vers le point visé ; s'il est trop court, il tape dans le vide
      if(frappe&&ko<=0&&frappe.b>.002&&frappe.cible){const k=frappe.main,b=frappe.b,T=V(frappe.cible.x,frappe.cible.y,frappe.cible.z),S=P['s'+k],av=borne(S.distanceTo(T)-(BRAS+AVB)*(frappe.type.startsWith('crochet')?.74:.95),-.4,1.3)*b,dv=borne((T.y-S.y)*(frappe.type.endsWith('corps')?.45:.3),-.55,.2)*b;// son corps se place aussi : son bras garde l'extension du geste
        for(const n in P){const p=P[n];if(!p.isVector3||/^[gao][GD]$/.test(n))continue;p.z-=av*(n==='bassin'||/^h[GD]$/.test(n)?.8:1);p.y+=dv*(n==='bassin'||/^h[GD]$/.test(n)?.65:1)}
        const d=T.sub(P['p'+k]).multiplyScalar(b);P['p'+k].add(d);if(P['m'+k])P['m'+k].add(d);P['c'+k]=plier(P['s'+k],P['p'+k],BRAS,AVB,P['c'+k].clone().add(frappe.type.startsWith('crochet')?V(0,.35,0):V(0,-.1,0)));
        for(const c of['G','D'])P['g'+c]=plier(P['h'+c],P['a'+c],1.02,1.08,P['g'+c].clone().add(V(0,0,-.4)))}
      // en vue FPS, son gant s'arrête juste devant l'œil ; s'il passe à côté, il continue sa course
      if(this.fps&&!this.libre&&this.oeil1&&ko<=0)for(const k of['G','D']){const p=P['p'+k],e=this.oeil1.p,dx=p.x-e.x,dy=p.y-e.y,l=Math.hypot(dx,dy),h_=borne((l-.2)/.3,0,1),m=1.12-.55*h_*h_*(3-2*h_);if(l<m){const z=e.z+Math.sqrt(m*m-l*l);if(p.z<z){const d=z-p.z;p.z=z;if(P['m'+k])P['m'+k].z+=d;P['c'+k]=plier(P['s'+k],p,BRAS,AVB,P['c'+k])}}}
      P.face=-1;adv.poser(P);if(adv.tenue!==couleur+gants){adv.tenue=couleur+gants;adv.teindre('Short',couleur);adv.teindre(/^(Gant|Pouce)/,gants)}
      for(const k of['G','D'])adv.gant(k,'#ff4a3d',frappe&&frappe.main===k?frappe.lueur*.5:0);
      this.zones=ko<=0?zonesDe(P):null;if(this.zones&&garde==='ouverte')this.zones.Z=this.zones.Z.filter(z=>z.nom!=='garde');
    },
    // Vue FPS : l'œil est devant le visage du personnage, donc la tête du joueur la déplace. Des ressorts évitent le mal de mer.
    premierePersonne(dt,large){
      const P=this.derniere,o=this.oeil1||(this.oeil1={p:P.tete.clone(),v:null,champ:0}),T=this.zones?this.zones.tete:null,D=this.ring.dist,q=t=>1-Math.exp(-dt/t);
      // Le corps avance à chaque frappe, mais l'œil n'en suit qu'une petite partie : sinon l'image saute et l'adversaire remplit l'écran.
      const t=V(P.tete.x*.75,P.tete.y+.24,P.tete.z+.12-(P.fente||0));if(!o.r)o.r=t.clone();o.r.lerp(t,q(1.1));const e=t.sub(o.r);if(!(this.koJ>0)){e.x*=.85;e.y*=.9;e.z=e.z*.45+(P.fente||0)*.12}
      const vise=o.r.clone().add(e);if(T&&!(this.koJ>0))vise.z=Math.min(vise.z,T.z-1.7);o.p.lerp(vise,q(.08));// jamais plus bas ni plus en arrière que ses propres épaules
      if(!(this.koJ>0)){o.p.y=Math.max(o.p.y,P.c.y+.62);o.p.z=Math.max(o.p.z,P.c.z-(P.fente||0)*.6+.3)}
      // le regard suit l'adversaire, entre sa tête et son buste, et descend s'il tombe
      const but=this.finKo>0?V(0,-2.4,D+.9):T?V(T.x*.5,T.y-.42,T.z):V(0,-.3,D);if(!o.v)o.v=but.clone();o.v.lerp(but,q(this.finKo>0?.35:.14));
      this.elan1=(this.elan1||0)*Math.exp(-dt/.11);const base=large<1?82:66;
      return{x:o.p.x,y:o.p.y,z:o.p.z,vx:o.v.x,vy:o.v.y,vz:o.v.z,champ:base-this.elan1*3,roulis:-o.p.x*.05,monde:this.ring.monde(o.p.x,o.p.z)};
    },
    // machine trop lente : d'abord sans ombres portées et avec moins de détails, puis une image plus petite
    alleger(n){r.setPixelRatio(n>1?.7:Math.min(1,devicePixelRatio||1));so.castShadow=false},
    // un point de la scène, à l'écran
    ecran(p,w,h){const b=V(p.x,p.y,p.z).project(cam3);return{x:(b.x+1)/2*w,y:(1-b.y)/2*h}},
    V,
    // Animation : articulations déjà prêtes, sans passer par la caméra
    montrer(P){fixe=pencher(P,ANIM)},
    remise(){fixe=null;penche=GARDE;torse0=null;court=1;tete0=.29;incline=0;tailles=null;recule=0;lisse=null;suivi=null;vus=null;larg=null;angle=0;regard=[0,0];tourne=[0,0];az=0;el=.08}
  };
}
