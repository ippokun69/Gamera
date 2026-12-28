// Deux essais pour « Moi en 3D », décochés au départ. Le combat et la reconnaissance des coups ne s'en servent pas.
// 1. Le poing : plus il est gros à l'image, plus il est près de la caméra. Repères : poings aux joues, puis bras tendus.
//    La taille brute trompe : en garde, un poing tourné paraît déjà 25 % plus gros. On la compare donc à la main en 3D donnée par l'outil,
//    vue sous le même angle. Mesuré sur deux vidéos : 1 aux joues, 1,1 à 1,6 en garde, 2,2 à 2,9 bras tendu. Perdu dans les coups rapides.
// 2. Le coup reconnu : un direct reconnu est un bras allé au bout, même si l'image ne l'a pas vu.
const borne=(v,a,b)=>Math.max(a,Math.min(b,v)),lon=Math.hypot,med=l=>{l=l.slice().sort((a,b)=>a-b);return l.length?l[l.length>>1]:null},doux=x=>{x=borne(x,0,1);return x*x*(3-2*x)};
const POINTS=[0,1,5,6,9,10,13,14,17,18],AGRANDI=2.3,JOUES=.5,TENDU=.95;

// étendue des points de la main, vue de face
const etale=Q=>{const n=POINTS.length;let x=0,y=0,s=0;for(const i of POINTS){x+=Q[i][0]/n;y+=Q[i][1]/n}for(const i of POINTS)s+=(Q[i][0]-x)**2+(Q[i][1]-y)**2;return Math.sqrt(s/n)};

// Amène le poing à cette avancée (en part de la longueur du bras) sans changer sa place à l'image ; les os gardent leur longueur.
export function avancer(o,L1,L2,part){
  const T=[0,1,2].map(i=>L1*o.h[i]+L2*o.a[i]),L=(L1+L2)*.99,xy=lon(T[0],T[1]);if(xy>L*.98){T[0]*=L*.98/xy;T[1]*=L*.98/xy}
  const reste=Math.sqrt(L*L-T[0]**2-T[1]**2);T[2]=borne(part*(L1+L2),-reste,reste);let n=lon(...T);const min=Math.abs(L1-L2)+.12;if(n<min){T[2]=Math.sqrt(Math.max(0,min*min-T[0]**2-T[1]**2));n=lon(...T)}
  const u=T.map(x=>x/n),c=o.h.map(x=>x*L1),s=c[0]*u[0]+c[1]*u[1]+c[2]*u[2];let p=c.map((x,i)=>x-u[i]*s),l=lon(...p);if(l<.03){p=[0,1,2].map(i=>(i===1?-1:0)+u[1]*u[i]);l=lon(...p)||1}
  const k=(L1*L1-L2*L2+n*n)/(2*n),h=Math.sqrt(Math.max(0,L1*L1-k*k)),E=u.map((x,i)=>x*k+p[i]/l*h);
  o.h=E.map(x=>x/L1);o.a=T.map((x,i)=>(x-E[i])/L2);o.zh=o.h[2];o.za=o.a[2];return(L1*o.zh+L2*o.za)/(L1+L2);
}

export function creerPoing(BASE){
  let ouvrier=null,libre=true,envoi=0,actif=false,duree=0,rep=null,taille=null,angle=0,tCorps=0,pas=33,note=null;const corps=[],attente=[],noms={};
  const neuf=()=>({t:-1e9,tourne:0,tc:-1e9,suite:[],gros:0,cote:null,ecart:0,w:0,tp:0,l:null,vues:[]});let M={G:neuf(),D:neuf()};
  const ranger=(m,p)=>{
    const pris={};for(const h of m.mains){
      const Q=h.l.map(q=>[(1-q[0])*p.asp,q[1]]),d=c=>{const w=p.P[c==='G'?15:16];return lon(Q[0][0]-w.x*p.asp,Q[0][1]-w.y)/p.ep},g=d('G'),r=d('D'),c=g<r?'G':'D',e=Math.min(g,r);
      if(e>.4||pris[c]&&pris[c].e<e||Math.abs(g-r)<.1)continue;
      if(h.w.length!==21)continue;const gros=etale(Q)/Math.max(.02,etale(h.w))/p.taille;
      // côté de l'index, dans le repère du personnage : droite de l'écran (miroir), haut, vers la caméra
      const W=h.w,v=[0,1,2].map(i=>W[17][i]-W[5][i]),l=lon(...v);pris[c]={e,gros,nom:h.c,l:h.l,cote:l>.005?v.map(x=>x/l):null};
    }
    for(const c of['G','D']){const o=M[c],x=pris[c];o.vues.push(x?1:0);if(o.vues.length>60)o.vues.shift();if(!x)continue;
      if(m.t-o.t>250)o.suite.length=0;o.suite.push(x.gros);if(o.suite.length>3)o.suite.shift();o.t=m.t;o.gros=med(o.suite);o.l=x.l;o.tourne=(c==='G'?-1:1)*p.tourne;if(note)note[c].push(x.gros);
      // une main prise pour l'autre a son pouce du mauvais côté : on garde sa grosseur, pas son orientation
      const n=noms[c]||(noms[c]={});n[x.nom]=(n[x.nom]||0)+1;if(x.cote&&n[x.nom]*2>=Object.values(n).reduce((s,v)=>s+v,0)){const a=o.cote&&m.t-o.tc<300?o.cote:x.cote,v=a.map((y,i)=>y+(x.cote[i]-y)*.45),l=lon(...v)||1;o.cote=v.map(y=>y/l);o.tc=m.t}
    }
  };
  const associer=()=>{while(attente.length&&corps.length){const m=attente[0],p=corps.reduce((a,b)=>Math.abs(b.t-m.t)<Math.abs(a.t-m.t)?b:a);if(Math.abs(p.t-m.t)<50){attente.shift();ranger(m,p)}else if(corps[corps.length-1].t>m.t)attente.shift();else break}};
  // une mesure sert pendant trois images environ : le délai suit la cadence de l'appareil
  const frais=()=>borne(pas*3.2,110,700);
  return{
    get pret(){return actif},get duree(){return duree},
    get reperes(){return rep},set reperes(r){rep=r&&['G','D'].every(c=>r[c]&&r[c].joues>.4&&r[c].joues<6&&r[c].tendu>=1.4&&r[c].tendu<=3.2)?r:null},
    async charger(){
      if(actif)return true;ouvrier?.terminate();
      try{ouvrier=new Worker(new URL('./mains.js?v=100',import.meta.url));const e=await new Promise(ok=>{const z=setTimeout(()=>ok('délai dépassé'),30000);ouvrier.onerror=()=>{clearTimeout(z);ok('worker')};ouvrier.onmessage=m=>{clearTimeout(z);ok(m.data.erreur)};ouvrier.postMessage({type:'creer',bibli:BASE.bibli,wasm:BASE.wasm,modele:BASE.mains||'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'})});if(e)throw new Error(e)}
      catch(e){console.warn('[Poings]',e);ouvrier?.terminate();ouvrier=null;return false}
      ouvrier.onmessage=e=>{libre=true;duree=e.data.ms;this.recevoir(e.data)};ouvrier.onerror=()=>{libre=true};libre=true;actif=true;M={G:neuf(),D:neuf()};corps.length=attente.length=0;return true;
    },
    fermer(){ouvrier?.terminate();ouvrier=null;actif=false},
    envoyer(video,t){if(!actif||!libre&&performance.now()-envoi<3000||!video.videoWidth)return;libre=false;envoi=performance.now();const o=ouvrier;createImageBitmap(video).then(image=>o.postMessage({type:'image',image,t},[image])).catch(()=>{libre=true})},
    recevoir(m){attente.push(m);if(attente.length>6)attente.shift();associer()},
    // le corps de la même image : dit à qui est chaque main, et la taille du joueur
    corps(t,P,asp,torse,monde){
      const dt=borne((t-tCorps)/1000,.005,.5);if(t-tCorps>2000)taille=null;else pas+=(borne(t-tCorps,10,500)-pas)*.1;tCorps=t;
      // penché, le torse paraît plus court : on garde donc sa taille des dernières secondes
      torse=torse||.3;taille=taille==null?torse:taille+(torse-taille)*(1-Math.exp(-dt/(torse>taille?.3:1.2)));
      // buste tourné : l'épaule avance ou recule avec lui, comme sur le personnage. En part de la longueur du bras.
      if(monde){const a=Math.atan2(monde[11].z-monde[12].z,Math.max(.05,Math.abs(monde[11].x-monde[12].x)));angle+=(borne(a,-1.35,1.35)-angle)*(1-Math.exp(-dt/.05))}
      corps.push({t,P,asp,taille,tourne:Math.sin(angle)*.24,ep:Math.max(.05,lon((P[11].x-P[12].x)*asp,P[11].y-P[12].y))});if(corps.length>12)corps.shift();associer();
    },
    noter(){note={G:[],D:[]}},lireNotes(){const n=note;note=null;return n?{G:n.G.length>5?med(n.G):null,D:n.D.length>5?med(n.D):null}:null},
    // j, t : grosseurs lues pendant les deux poses. Une main pas vue prend la mesure de l'autre : elles ont la même taille.
    regler(j,t){const a=j&&(j.G??j.D);if(!a)return false;const r={};for(const c of['G','D']){const u=j[c]??j.G??j.D,v=t&&t[c]!=null?t[c]/u:null,w=t&&t[c==='G'?'D':'G'];r[c]={joues:+u.toFixed(4),tendu:+borne(v??(w!=null?w/a:AGRANDI),1.4,3.2).toFixed(3)}}this.reperes=r;return!!rep},
    // avancée du poing, 0 aux joues, 1 bras tendu.
    avance(c){const r=rep&&rep[c],o=M[c];if(!r||!o.gros)return null;return(o.gros/r.joues-1)/(r.tendu-1)},
    // combien de fois plus grosse que pendant la première pose
    rapport(c,j){const u=j[c]??j.G??j.D;return u&&M[c].gros?M[c].gros/u:0},
    part(c){const v=M[c].vues;return v.length?v.reduce((a,b)=>a+b,0)/v.length:0},
    main(c,t){return t-M[c].t<frais()+30?M[c].l:null},
    // orientation du poing : direction du côté de l'index, et confiance
    cote(c,t){const o=M[c];return o.cote&&rep?{v:o.cote,w:borne((500-(t-o.tc))/300,0,1)}:null},
    // corrige l'avancée du bras. Main perdue : la correction s'efface en 0,3 s, sans saut.
    corriger(c,t,o,L1,L2,brut){
      const m=M[c],dt=borne((t-m.tp)/1000,.005,.3);if(t-m.tp>500)m.w=0;m.tp=t;const a=this.avance(c),bon=a!=null&&t-m.t<frais();
      if(bon){const v=borne(JOUES+(TENDU-JOUES)*borne(a,-.6,1.08)-m.tourne,.05,.98)-brut;m.ecart=m.w<.05?v:m.ecart+(v-m.ecart)*(1-Math.exp(-dt/.05))}
      m.w=bon?Math.min(1,m.w+dt/.12):Math.max(0,m.w-dt/.25);if(m.w<.02)return brut;return avancer(o,L1,L2,brut+m.ecart*doux(m.w));
    }
  };
}

// Le coup reconnu. Le bras monte en 0,06 s, tient, puis revient ; un petit crochet lent est moins marqué.
export function creerElan(){
  const E={G:null,D:null},force=(c,t)=>{const e=E[c];if(!e)return 0;const u=t-e.t;if(u<0)return 0;if(u>=e.fin){E[c]=null;return 0}return Math.min(doux((u+20)/70),doux((e.fin-u)/190))};
  return{
    // tPic : l'instant où la main allait le plus vite. Un coup reconnu tard est donc tenu moins longtemps.
    // Un direct vers la caméra bouge peu à l'image : sa vitesse vue ne dit presque rien de son allonge, il va donc toujours loin.
    annoncer(c,type,t,pic,etendue,tPic=t){const e=E[c];if(e&&t-e.t<260&&e.type===type)return;E[c]={type,t,fin:borne(400-(t-tPic),230,400),ampl:type.startsWith('direct')?borne(.94+.06*(pic-3.5)/4.5,.94,1):borne(.6+.4*Math.min((pic-3.5)/6,(etendue-.5)/1.2),.6,1)}},
    remise(){E.G=E.D=null},
    // direct : le bras se tend. Les autres coups gardent le coude plié : l'aimant les tire plus fort vers la pose de ce coup.
    corriger(c,t,o,L1,L2,brut){const e=E[c],f=force(c,t);if(!f||!e.type.startsWith('direct'))return brut;const v=TENDU*e.ampl;return v>brut?avancer(o,L1,L2,brut+(v-brut)*f):brut},
    renfort(c,t){const e=E[c],f=force(c,t);return e&&f&&!e.type.startsWith('direct')?f*e.ampl:0}
  };
}
