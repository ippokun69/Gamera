// Reconnaissance des coups. À chaque pic de vitesse d'une main, on regarde tout le mouvement autour (0,4 s avant,
// 0,13 s après) : élan, frappe et position des deux mains. Le modèle compare ce mouvement aux exemples appris.
// Repère : milieu des épaules, unité = largeur d'épaules, x > 0 vers l'intérieur, y > 0 vers le bas.
export const TYPES=['direct-tete','direct-corps','crochet-tete','crochet-corps','uppercut'];
export const NOMS={'direct-tete':'Direct à la tête','direct-corps':'Direct au corps','crochet-tete':'Crochet à la tête','crochet-corps':'Crochet au corps',uppercut:'Uppercut',rien:'Aucun coup'};
// Une couleur par type de coup, la même dans tout le jeu : [fond, texte].
export const COULEURS={'direct-tete':['#FFC928','#1B2A41'],'direct-corps':['#F0641E','#fff'],'crochet-tete':['#1E7FE0','#fff'],'crochet-corps':['#8A3FD1','#fff'],uppercut:['#E0317F','#fff']};
export const famille=t=>t.split('-')[0];
const R={vitesse:3,avant:.4,apres:.133,ecart:.2,delai:450,lambda:.1,gamma:1.2,marge:.1,points:9};
const lon=Math.hypot;
export const extraireVecteur=(h,ip,bras,meneur)=>{
  const s=bras==='G'?1:-1,m=bras==='G'?0:1,t0=h[ip].t/1000,v=[];let j=0;
  for(let n=0;n<R.points;n++){
    const t=(t0-R.avant+(R.avant+R.apres)*n/(R.points-1))*1000;while(j<h.length-2&&h[j+1].t<t)j++;
    const a=h[j],b=h[Math.min(j+1,h.length-1)],u=Math.max(0,Math.min(1,(t-a.t)/Math.max(1,b.t-a.t))),g=k=>a.q[k]+(b.q[k]-a.q[k])*u,o=m*4,p=(1-m)*4;
    v.push(s*g(o),g(o+1),.7*s*g(o+2),.7*g(o+3),.35*-s*g(p),.35*g(p+1));
  }
  v.push(Math.log(h[ip].v[m])*1.5,(bras===meneur?.5:-.5));return v;
};
const entrainer=(ex,o=R)=>{
  // Régression à noyau : une note par type de coup. Les types rares comptent autant que les fréquents.
  const n=ex.length,types=[...new Set(ex.map(e=>e.type))],d=ex[0].v.length,nb={};for(const e of ex)nb[e.type]=(nb[e.type]||0)+1;
  let va=0;for(let k=0;k<d;k++){let m=0,q=0;for(const e of ex){m+=e.v[k];q+=e.v[k]**2}va+=q/n-(m/n)**2}
  const g=o.gamma/va,K=Array.from({length:n},()=>new Float64Array(n));
  const no=(a,b)=>{let s=0;for(let i=0;i<d;i++)s+=(a[i]-b[i])**2;return Math.exp(-g*s)};
  for(let i=0;i<n;i++){for(let j=0;j<=i;j++)K[i][j]=no(ex[i].v,ex[j].v);K[i][i]+=o.lambda*nb[ex[i].type]*types.length/n}
  for(let i=0;i<n;i++)for(let j=0;j<=i;j++){let s=K[i][j];for(let k=0;k<j;k++)s-=K[i][k]*K[j][k];K[i][j]=i===j?Math.sqrt(Math.max(1e-9,s)):s/K[j][j]}
  const al=types.map(t=>{const y=new Float64Array(n);for(let i=0;i<n;i++){let s=ex[i].type===t?1:0;for(let k=0;k<i;k++)s-=K[i][k]*y[k];y[i]=s/K[i][i]}for(let i=n-1;i>=0;i--){let s=y[i];for(let k=i+1;k<n;k++)s-=K[k][i]*y[k];y[i]=s/K[i][i]}return y});
  return v=>{const r={};types.forEach(t=>r[t]=0);for(let i=0;i<n;i++){const k=no(v,ex[i].v);if(k>1e-6)types.forEach((t,c)=>r[t]+=al[c][i]*k)}return r};
};
const suivre=surPic=>{
  let h=[],larg=null;
  return{remise(){h=[];larg=null},image(t,P,asp){
    const A=P[11],B=P[12],l=lon((A.x-B.x)*asp,A.y-B.y);if(l<.02)return;const p=h[h.length-1];if(p&&t-p.t>300){h=[]}
    larg=larg==null?l:larg+(l-larg)*(1-Math.exp(-(p?t-p.t:33)/1000));const mx=(A.x+B.x)*asp/2,my=(A.y+B.y)/2,q=[];
    for(const[w,c]of[[15,13],[16,14]])q.push((P[w].x*asp-mx)/larg,(P[w].y-my)/larg,(P[c].x*asp-mx)/larg,(P[c].y-my)/larg);
    h.push({t,q,v:[0,0],vu:[0,0]});if(h.length>90)h.shift();const n=h.length;if(n<4)return;
    const a=h[n-3],m=h[n-2],b=h[n-1],dt=(b.t-a.t)/1000;for(const k of[0,1])m.v[k]=lon(b.q[k*4]-a.q[k*4],b.q[k*4+1]-a.q[k*4+1])/dt;
    // un pic est confirmé quand la suite nécessaire est arrivée
    for(let i=n-3;i>1&&t-h[i].t<R.apres*1000+90;i--){if(t-h[i].t<R.apres*1000)continue;
      for(const k of[0,1]){if(h[i].vu[k])continue;h[i].vu[k]=1;const v=h[i].v[k];if(v<R.vitesse)continue;let ok=true;for(let j=i-1;j>=0&&h[i].t-h[j].t<R.ecart*1000;j--)if(h[j].v[k]>v)ok=false;for(let j=i+1;j<n-1;j++)if(h[j].v[k]>=v)ok=false;if(ok)surPic(h,i,k?'D':'G',v)}}
  }};
};

let base=[],modeleBase=null;
export const definirBase=b=>{base=b;modeleBase=null};
const modeles=new WeakMap();
const modele=p=>{
  if(p&&p.ex&&p.ex.length){if(!modeles.has(p))modeles.set(p,entrainer(p.ex));return modeles.get(p)}
  return modeleBase||(modeleBase=base.length?entrainer(base):()=>({}));
};
// Distance parcourue par la main pendant le mouvement.
const ampleurDe=v=>{let m=0;for(let i=6;i<R.points*6;i+=6)m=Math.max(m,lon(v[i]-v[0],v[i+1]-v[1]));return m};

export function creerCoups({profil=()=>null,sensibilite=()=>1,meneur=()=>'G',surCoup,surRejet=()=>{},surGeste=()=>{}}){
  let libre=null,der={G:-1e9,D:-1e9};
  const s=suivre((h,i,bras,pic)=>{
    const v=extraireVecteur(h,i,bras,meneur()),x={bras,g:[{t:h[i].t}],pic,v,ampleur:ampleurDe(v)};
    if(libre){libre(x);return}
    const p=profil(),r=modele(p)(v),l=Object.entries(r).filter(e=>e[0]!=='rien').sort((a,b)=>b[1]-a[1])[0];
    if(!l)return;
    const net=l[1]-(r.rien||0);Object.assign(x,{scores:r,proche:l[0],net});surGeste(x);
    const marge=R.marge+(sensibilite()-1)*.5;
    if(net<marge){x.raison=net>marge-.3?`pas assez net (${NOMS[l[0]].toLowerCase()} ?)`:'mouvement ordinaire';if(pic>6)surRejet(x);return}
    if(h[i].t-der[bras]<R.delai){x.raison='trop rapproché';surRejet(x);return}
    der[bras]=h[i].t;x.type=l[0];x.sur=Math.round(Math.min(99,50+50*net));surCoup(x);
  });
  return{ecouter:f=>{libre=f},remise(){s.remise();der={G:-1e9,D:-1e9}},image:(t,points,aspect=4/3)=>s.image(t,points,aspect)};
}

// Un exemple = un mouvement résumé en nombres, prêt à être enregistré.
export const exemple=(s,type)=>({type,pic:+s.pic.toFixed(1),v:s.v.map(n=>+n.toFixed(2))});
// Quand un coup est demandé, le vrai coup est le geste le plus vif.
export const noter=s=>s.pic;

export function fabriquer(ex){
  const vrais=ex.filter(e=>e.type!=='rien'),autres=ex.filter(e=>e.type==='rien').sort((a,b)=>b.pic-a.pic).slice(0,600),confus={};let bons=0;
  vrais.forEach((a,i)=>{let d=1e9,t=null;vrais.forEach((b,j)=>{if(i===j)return;let s=0;for(let k=0;k<a.v.length;k++)s+=(a.v[k]-b.v[k])**2;if(s<d){d=s;t=b.type}});if(t===a.type)bons++;else if(t)confus[a.type]=t});
  return{profil:{ex:[...vrais,...autres]},bons,total:vrais.length,confus};
}

// Exemples d'une séance : autour de chaque signal, le geste le plus vif de la bonne main ; tout le reste est ordinaire.
export function exemplesDeSeance(gestes,essais){
  const pris=new Map();
  for(const e of essais){const l=gestes.filter(x=>x.bras===e.bras&&!pris.has(x)&&x.g[0].t>e.t-320&&x.g[0].t<e.t+750&&x.pic>4).sort((a,b)=>b.pic-a.pic)[0];if(l)pris.set(l,e.type)}
  return gestes.map(x=>exemple(x,pris.get(x)||'rien'));
}

// Trie les gestes d'une vidéo où un seul type de coup est répété.
export function trier(segments,type){
  if(type==='rien')return segments.map(s=>exemple(s,'rien'));
  const out=[];
  for(const b of ['G','D']){
    let l=segments.filter(s=>s.bras===b);const forts=l.map(s=>s.pic).sort((x,y)=>y-x),seuil=Math.max(6,(forts[2]||0)*.55);
    for(const s of l)out.push(exemple(s,s.pic>=seuil&&!l.some(o=>o!==s&&Math.abs(o.g[0].t-s.g[0].t)<700&&o.pic>s.pic)?type:'rien'));
  }
  return out;
}

// Positions types d'un bras pour la démonstration animée (k de 0 à 1), par rapport à l'épaule.
export function demo(type,k){
  const l=(a,b,q)=>a+(b-a)*q,s=q=>q*q*(3-2*q);
  const G={wx:.12,wy:-.05,ex:-.12,ey:.5,wz:-.35,ext:.5};
  const mix=(a,b,q)=>Object.fromEntries(Object.keys(a).map(n=>[n,l(a[n],b[n],s(q))]));
  const V={
    'direct-tete':[{wx:.22,wy:-.08,ex:.08,ey:.02,wz:-.95,ext:.97}],
    'direct-corps':[{wx:.2,wy:.45,ex:.05,ey:.28,wz:-.86,ext:.96}],
    'crochet-corps':[{wx:-.38,wy:.45,ex:-.45,ey:.42,wz:-.3,ext:.6},{wx:.48,wy:.48,ex:-.1,ey:.4,wz:-.5,ext:.66}],
    'crochet-tete':[{wx:-.4,wy:.02,ex:-.5,ey:.12,wz:-.35,ext:.62},{wx:.5,wy:-.05,ex:-.12,ey:.05,wz:-.55,ext:.66}],
    uppercut:[{wx:.05,wy:.5,ex:-.12,ey:.55,wz:-.3,ext:.55},{wx:.25,wy:-.3,ex:.02,ey:.3,wz:-.5,ext:.64}],
  }[type];
  if(V.length===1)return mix(G,V[0],k);
  return k<.4?mix(G,V[0],k/.4):mix(V[0],V[1],(k-.4)/.6);
}

// Signe dessiné dans la pastille d'un coup : flèche vers le bas = au corps, vers le haut = uppercut, sinon la main (G ou D).
export const symbole=(x,X,Y,r,type,bras)=>{
  x.fillStyle=x.strokeStyle=COULEURS[type][1];
  if(type.endsWith('corps')||type==='uppercut'){
    const s=type==='uppercut'?-1:1;x.lineWidth=r*.24;x.lineCap=x.lineJoin='round';x.beginPath();x.moveTo(X,Y-s*r*.52);x.lineTo(X,Y+s*r*.5);x.moveTo(X-r*.42,Y+s*r*.08);x.lineTo(X,Y+s*r*.5);x.lineTo(X+r*.42,Y+s*r*.08);x.stroke();
  }else{x.textAlign='center';x.textBaseline='middle';x.font=`800 ${r*1.15}px 'Baloo 2',sans-serif`;x.fillText(bras,X,Y+r*.07)}
};
