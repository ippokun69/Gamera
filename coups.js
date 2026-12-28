// Reconnaissance des coups. À chaque pic de vitesse d'une main, on regarde tout le mouvement autour (0,4 s avant,
// 0,13 s après) : élan, frappe et position des deux mains. Le modèle compare ce mouvement aux exemples appris.
// Repère : milieu des épaules, unité = largeur d'épaules, x > 0 vers l'intérieur, y > 0 vers le bas.
export const TYPES=['direct-tete','direct-corps','crochet-tete','crochet-corps','uppercut'];
export const NOMS={'direct-tete':'Direct à la tête','direct-corps':'Direct au corps','crochet-tete':'Crochet à la tête','crochet-corps':'Crochet au corps',uppercut:'Uppercut',rien:'Aucun coup'};
// Une couleur par famille, la même dans tout le jeu : directs rouges, crochets orange, uppercuts jaunes. Au corps : le haut du cercle
// passe au bleu, pour dire « baisse-toi ». Le bleu seul est réservé aux futures esquives. [fond, texte]
export const BLEU_BAS='#1E7FE0';
export const COULEURS={'direct-tete':['#E5343B','#fff'],'direct-corps':['#E5343B','#fff'],'crochet-tete':['#FF8A1F','#1B2A41'],'crochet-corps':['#FF8A1F','#1B2A41'],uppercut:['#FFCB1F','#1B2A41']};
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
// apres : combien de temps on attend après le pic de vitesse avant de juger. En combat on juge presque tout de suite.
const COURT=v=>[...v.slice(0,42),...v.slice(54)];
const suivre=(surPic,apres=R.apres)=>{
  let h=[],larg=null;
  return{remise(){h=[];larg=null},image(t,P,asp){
    const A=P[11],B=P[12],l=lon((A.x-B.x)*asp,A.y-B.y);if(l<.02)return;const p=h[h.length-1];if(p&&t-p.t>450){h=[]}
    larg=larg==null?l:larg+(l-larg)*(1-Math.exp(-(p?t-p.t:33)/1000));const mx=(A.x+B.x)*asp/2,my=(A.y+B.y)/2,q=[];
    for(const[w,c]of[[15,13],[16,14]])q.push((P[w].x*asp-mx)/larg,(P[w].y-my)/larg,(P[c].x*asp-mx)/larg,(P[c].y-my)/larg);
    h.push({t,q,v:null,vu:[0,0]});if(h.length>120)h.shift();const n=h.length;if(n<4)return;
    // vitesse sur 12 ms de chaque côté au moins, quelle que soit la cadence de la caméra
    // cadence réelle : un téléphone analyse parfois moins de 10 images par seconde. Tout ce qui suit s'y adapte.
    const pasMs=(h[n-1].t-h[Math.max(0,n-6)].t)/Math.min(5,n-1),lent=pasMs>55;
    for(let i=n-2;i>0&&!h[i].v;i--){let a=i-1,b=i+1;while(a>0&&h[i].t-h[a].t<12)a--;while(b<n-1&&h[b].t-h[i].t<12)b++;if(h[b].t-h[i].t<12)continue;const A=h[a],B_=h[b],dt=(B_.t-A.t)/1000;h[i].v=[0,1].map(k=>{const d=(X,Y)=>lon(Y.q[k*4]-X.q[k*4],Y.q[k*4+1]-X.q[k*4+1])/((Y.t-X.t)/1000);let v=lon(B_.q[k*4]-A.q[k*4],B_.q[k*4+1]-A.q[k*4+1])/dt;return lent?Math.max(v,d(h[i-1],h[i]),d(h[i],h[i+1])):v})}
    // un pic est confirmé quand la suite nécessaire est arrivée
    for(let i=lent?n-2:n-3;i>(lent?0:1)&&t-h[i].t<apres*1000+Math.max(90,pasMs*2.2);i--){if(t-h[i].t<apres*1000||!h[i].v)continue;
      for(const k of[0,1]){if(h[i].vu[k])continue;h[i].vu[k]=1;const v=h[i].v[k];if(v<R.vitesse)continue;let ok=true;for(let j=i-1;j>=0&&h[i].t-h[j].t<R.ecart*1000;j--)if(h[j].v&&h[j].v[k]>v)ok=false;for(let j=i+1;j<n-1;j++)if(h[j].v&&h[j].v[k]>=v)ok=false;if(ok)surPic(h,i,k?'D':'G',v)}}
  }};
};

let base=[],modeleBase=null;
export const definirBase=b=>{base=b;modeleBase=null};
const modeles=new WeakMap();
// Avec les Joy-Con, les mesures des capteurs (w) s'ajoutent à celles de la caméra (v), avec le poids qui marchait le mieux.
const joindre=(e,k)=>k&&e.w?[...e.v,...e.w.map(x=>x*k)]:e.v;
const modele=(p,avecCapteur,vite=false)=>{
  if(vite){const ex=p&&p.ex&&p.ex.length?p.ex:base,k=p&&p.ex&&p.ex.length?p:base;if(!ex.length)return()=>({});let m=modeles.get(k);if(!m)modeles.set(k,m={});if(!m.court)m.court=entrainer(ex.map(e=>({type:e.type,v:COURT(e.v)})));return x=>m.court(COURT(x.v))}
  if(p&&p.ex&&p.ex.length){
    let m=modeles.get(p);if(!m)modeles.set(p,m={});const c=avecCapteur&&p.poids?'w':'v';
    if(!m[c])m[c]=entrainer(c==='v'?p.ex:p.ex.filter(e=>e.w).map(e=>({type:e.type,v:joindre(e,p.poids)})));
    return x=>m[c](c==='v'?x.v:joindre(x,p.poids));
  }
  if(!modeleBase)modeleBase=base.length?entrainer(base):()=>({});return x=>modeleBase(x.v);
};
// Vitesse de la main (droite, haut, avant) mesurée par la Joy-Con pendant le coup ; « avant » est ce que la caméra ne voit pas.
const RETARD=60;
const vecteurCapteur=(f,t0,bras)=>{if(!f||!f.pret)return null;const s=bras==='G'?1:-1,w=[];for(let n=0;n<R.points;n++){const v=f.vitesse(t0-RETARD+(-R.avant+(R.avant+R.apres)*n/(R.points-1))*1000);if(!v)return null;w.push(s*v[0],v[1],v[2])}return w};
// Distance parcourue par la main pendant le mouvement.
const ampleurDe=v=>{let m=0;for(let i=6;i<R.points*6;i+=6)m=Math.max(m,lon(v[i]-v[0],v[i+1]-v[1]));return m};

// Étendue : la plus grande distance entre deux positions de la main pendant le geste, en largeurs d'épaules.
const etendueDe=v=>{let m=0;for(let i=0;i<R.points*6;i+=6)for(let j=i+6;j<R.points*6;j+=6)m=Math.max(m,lon(v[i]-v[j],v[i+1]-v[j+1]));return m};

// La même chose pour l'autre main : quand les deux bougent autant, c'est la garde qui change, pas un coup.
const etendueAutre=v=>{let m=0;for(let i=4;i<R.points*6;i+=6)for(let j=i+6;j<R.points*6;j+=6)m=Math.max(m,lon(v[i]-v[j],v[i+1]-v[j+1])/.35);return m};

// Joueur inconnu (aucun coup appris) : la famille du coup se lit dans la forme du geste, et la hauteur du poing dit tête ou corps.
// Quelques réglages seulement, trouvés sur des coups étiquetés de deux personnes. Aucun mouvement enregistré n'est dans le jeu.
export const FORME={m:[-0.112,-0.103,-0.38,1.069,1.192,0.965,0.302,0.256,0.187,0.302,-0.179,-0.296,-0.239,-0.351],s:[0.61,0.784,0.494,0.673,0.57,0.685,0.869,0.517,0.558,0.577,0.73,0.687,0.999,0.901],w:[[-0.377,0.144,-0.08,-1.294,-0.585,-0.222,-0.276,-0.186,0.312,-0.123,0.172,0.013,0.393,0.302,0.207],[0.378,-0.071,0.095,1.578,-0.564,-0.042,0.136,-0.326,0.089,-0.133,0.13,-0.331,-0.07,0.186,0.173],[-0.001,-0.074,-0.016,-0.283,1.149,0.264,0.14,0.512,-0.401,0.256,-0.302,0.318,-0.323,-0.488,-0.38]],seuil:0.8},FAMILLES=['direct','crochet','uppercut'];
export const traitsForme=v=>{
  const X=[],Y=[],CX=[],CY=[];for(let i=0;i<8;i++){X.push(v[i*6]);Y.push(v[i*6+1]);CX.push(v[i*6+2]/.7);CY.push(v[i*6+3]/.7)}
  const mx=Math.min(...X),my=Math.min(...Y),My=Math.max(...Y);return[X[6]-X[0],Y[6]-Y[0],mx,Math.max(...X)-mx,My-my,My,Y[6],CY[6]-Y[6],CX[6]-X[6],Math.min(...CY),X[6]-X[4],Y[6]-Y[4],X[7]-X[5],Y[7]-Y[5]];
};
// FORME.perso : les réglages ajustés au joueur par adapte.js, quand ils font mieux que ceux d'origine
const deviner=v=>{
  const f=traitsForme(v),o=(FORME.perso||FORME.w).map(w=>f.reduce((s,x,i)=>s+w[i]*(x-FORME.m[i])/FORME.s[i],w[14])),n=FAMILLES[o.indexOf(Math.max(...o))];
  return n==='uppercut'?n:n+(Math.max(v[37],v[43])>FORME.seuil?'-corps':'-tete');
};

export function creerCoups({profil=()=>null,sensibilite=()=>1,meneur=()=>'G',capteur=()=>null,vite=false,surCoup,surRejet=()=>{},surGeste=()=>{}}){
  let libre=null,der={G:-1e9,D:-1e9};
  const s=suivre((h,i,bras,pic)=>{
    const v=extraireVecteur(h,i,bras,meneur()),x={bras,g:[{t:h[i].t}],pic,v,w:vecteurCapteur(capteur(bras),h[i].t,bras),ampleur:ampleurDe(v),etendue:etendueDe(v),accompagne:etendueAutre(v)};
    if(libre){libre(x);return}
    const p=profil(),r=modele(p,!!x.w,vite)(x),l=Object.entries(r).filter(e=>e[0]!=='rien').sort((a,b)=>b[1]-a[1])[0];
    if(!l)return;if(!(p&&p.ex&&p.ex.length))l[0]=deviner(v);
    const net=l[1]-(r.rien||0);Object.assign(x,{scores:r,proche:l[0],net});surGeste(x);
    const marge=R.marge+(sensibilite()-1)*.5;
    if(net<marge){x.raison=net>marge-.3?`pas assez net (${NOMS[l[0]].toLowerCase()} ?)`:'mouvement ordinaire';if(pic>6)surRejet(x);return}
    if(h[i].t-der[bras]<R.delai){x.raison='trop rapproché';surRejet(x);return}
    der[bras]=h[i].t;x.type=l[0];x.sur=Math.round(Math.min(99,50+50*net));surCoup(x);
  },vite?.03:R.apres);
  return{ecouter:f=>{libre=f},remise(){s.remise();der={G:-1e9,D:-1e9}},image:(t,points,aspect=4/3)=>s.image(t,points,aspect)};
}

// Un exemple = un mouvement résumé en nombres, prêt à être enregistré.
export const exemple=(s,type)=>({type,pic:+s.pic.toFixed(1),v:s.v.map(n=>+n.toFixed(2)),...(s.w?{w:s.w.map(n=>+n.toFixed(2))}:{})});

// Chaque coup est jugé par un moteur qui ne l'a pas appris, avec trois partages différents. Un petit écart peut venir du
// hasard : les capteurs ne servent que s'ils font gagner au moins 3 coups et 6 % des coups.
const mesurerApport=ex=>{
  const n=ex.filter(e=>e.type!=='rien').length,juste=poids=>{
    let bons=0,trop=0;const T=3;
    for(let tour=0;tour<T;tour++){const lot=i=>(i*[1,7,13][tour]+(i/5|0)*tour)%5;
      for(let k=0;k<5;k++){const m=entrainer(ex.filter((_,i)=>lot(i)!==k).map(e=>({type:e.type,v:joindre(e,poids)})));ex.forEach((e,i)=>{if(lot(i)!==k)return;const r=m(joindre(e,poids)),t=Object.entries(r).sort((a,b)=>b[1]-a[1])[0][0];if(e.type==='rien')trop+=t!=='rien';else bons+=t===e.type})}}
    return{bons:Math.round(bons/T),trop:Math.round(trop/T),note:(bons-trop*.5)/T}};
  const sans=juste(0);let poids=0,avec=sans;for(const k of[.15,.3,.6]){const j=juste(k);if(j.note>avec.note){avec=j;poids=k}}
  if(avec.note<sans.note+Math.max(3,n*.06)){poids=0;avec=sans}
  return{poids,n,sans:[sans.bons,sans.trop],avec:[avec.bons,avec.trop]};
};
export function fabriquer(ex){
  const vrais=ex.filter(e=>e.type!=='rien'),autres=ex.filter(e=>e.type==='rien').sort((a,b)=>b.pic-a.pic).slice(0,600),confus={};let bons=0;
  vrais.forEach((a,i)=>{let d=1e9,t=null;vrais.forEach((b,j)=>{if(i===j)return;let s=0;for(let k=0;k<a.v.length;k++)s+=(a.v[k]-b.v[k])**2;if(s<d){d=s;t=b.type}});if(t===a.type)bons++;else if(t)confus[a.type]=t});
  const tous=[...vrais,...autres],profil={ex:tous};
  // Les Joy-Con aident-elles vraiment ? On le mesure : chaque coup est jugé par un moteur qui ne l'a pas appris.
  const comp=vrais.filter(e=>e.w).length>=vrais.length*.8&&vrais.length>=15?mesurerApport(tous.filter(e=>e.w)):null;
  if(comp){profil.poids=comp.poids;profil.apport=comp}
  return{profil,bons,total:vrais.length,confus,apport:profil.apport};
}

// Exemples d'une séance : autour de chaque signal, le geste le plus vif de la bonne main ; tout le reste est ordinaire.
export function exemplesDeSeance(gestes,essais){
  const pris=new Map();
  for(const e of essais){const l=gestes.filter(x=>x.bras===e.bras&&!pris.has(x)&&x.g[0].t>e.t-320&&x.g[0].t<e.t+750&&x.pic>4).sort((a,b)=>b.pic-a.pic)[0];if(l)pris.set(l,e.type)}
  return gestes.map(x=>exemple(x,pris.get(x)||'rien'));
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

// Pastille complète d'un coup, fond compris. Direct : une flèche en perspective qui part vers l'avant. Crochet : une flèche qui vient
// du côté et tourne vers l'intérieur. Uppercut : une flèche qui part du bas, du côté de la main, et monte. bras : G ou D.
export const symbole=(x,X,Y,r,type,bras)=>{
  const[f]=COULEURS[type],s=bras==='D'?-1:1,P=(a,b)=>[X+s*a*r,Y+b*r],fam=famille(type);
  x.save();
  if(type.endsWith('corps')){const g=x.createLinearGradient(X,Y-r,X,Y+r);g.addColorStop(0,BLEU_BAS);g.addColorStop(.3,BLEU_BAS);g.addColorStop(.62,f);g.addColorStop(1,f);x.fillStyle=g}else x.fillStyle=f;
  x.beginPath();x.arc(X,Y,r,0,7);x.fill();
  x.lineJoin=x.lineCap='round';const trait=(l,c)=>{x.lineWidth=r*l;x.strokeStyle=c},poly=l=>{x.beginPath();l.forEach((p,i)=>x[i?'lineTo':'moveTo'](...P(...p)));x.closePath()},OMBRE='rgba(27,42,65,.55)';
  if(fam==='direct'){
    // couchée au sol : large près de nous, étroite au loin, avec une épaisseur
    const F=[[-.34,.64],[.34,.64],[.13,.02],[.54,.02],[0,-.6],[-.54,.02],[-.13,.02]];
    x.fillStyle=OMBRE;poly(F.map(([a,b])=>[a,b+.12]));x.fill();
    const g=x.createLinearGradient(X,Y+r*.66,X,Y-r*.6);g.addColorStop(0,'#fff');g.addColorStop(1,'#FFE3E0');x.fillStyle=g;trait(.05,'#fff');poly(F);x.fill();x.stroke();
  }else{
    const chemin=fam==='uppercut'?()=>{x.beginPath();x.moveTo(...P(-.52,.42));x.quadraticCurveTo(...P(.12,.62),...P(.12,-.08))}:()=>{x.beginPath();x.moveTo(...P(-.42,.56));x.bezierCurveTo(...P(-.74,.02),...P(-.42,-.3),...P(.12,-.2))};
    const tete=fam==='uppercut'?[[.12,-.7],[-.3,-.1],[.54,-.1]]:[[.72,-.12],[.1,-.6],[.04,.24]];
    const SOMBRE='#4A3A2A';x.lineCap='butt';trait(.42,SOMBRE);chemin();x.stroke();trait(.17,SOMBRE);poly(tete);x.stroke();trait(.28,'#fff');chemin();x.stroke();x.fillStyle='#fff';trait(.05,'#fff');poly(tete);x.fill();x.stroke();
  }
  x.restore();
};
