// Reconnaissance des coups : on découpe le mouvement de chaque bras en gestes, puis on classe la trajectoire complète.
// Repère : par rapport à l'épaule, en hauteurs de torse. x > 0 = vers l'intérieur, y > 0 = vers le bas, z < 0 = vers la caméra.
export const TYPES=['direct-tete','direct-corps','crochet','uppercut'];
export const NOMS={'direct-tete':'Direct à la tête','direct-corps':'Direct au corps',crochet:'Crochet',uppercut:'Uppercut',rien:'Aucun coup'};
const N=6;
const h2=(a,b,c=0)=>Math.sqrt(a*a+b*b+c*c);
const ecart=(a,b)=>h2(a.wx-b.wx,a.wy-b.wy,(a.wz-b.wz)*.6)+.5*h2(a.ex-b.ex,a.ey-b.ey);

// Mesures d'un bras à partir des points du corps (image) et des points 3D.
export function mesurer(points,monde,torse,cote){
  const [e,c,w]=cote<0?[11,13,15]:[12,14,16],E=points[e],C=points[c],W=points[w],s=cote<0?1:-1;
  if(W.v<.3||E.v<.4)return null;
  const o={wx:s*(W.x-E.x)/torse,wy:(W.y-E.y)/torse,ex:s*(C.x-E.x)/torse,ey:(C.y-E.y)/torse,wz:0,ext:.6};
  if(monde){const d=(a,b)=>h2(monde[a].x-monde[b].x,monde[a].y-monde[b].y,monde[a].z-monde[b].z),L=Math.max(.05,d(e,c)+d(c,w));o.ext=d(e,w)/L;o.wz=(monde[w].z-monde[e].z)/L}
  return o;
}

// Résumé d'un geste en quelques nombres comparables.
const vecteur=g=>{
  const v=[],a=g[0],t0=a.t,T=Math.max(1,g[g.length-1].t-t0),k=1/Math.sqrt(N);
  for(let i=1;i<=N;i++){
    const t=t0+T*i/N;let j=1;while(j<g.length-1&&g[j].t<t)j++;
    const p=g[j-1]||a,q=g[j],r=Math.max(0,Math.min(1,(t-p.t)/Math.max(1,q.t-p.t))),m=n=>p[n]+(q[n]-p[n])*r;
    v.push((m('wx')-a.wx)*k,(m('wy')-a.wy)*k,(m('wz')-a.wz)*.6*k,(m('ex')-a.ex)*k,(m('ey')-a.ey)*k);
  }
  const f=g[g.length-1];v.push(f.wx*.6,f.wy*.8,f.ext*.8,(f.ey-f.wy)*.7);
  return v;
};
const distance=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=(a[i]-b[i])**2;return Math.sqrt(s)};

// Règles générales, utilisées tant que le joueur n'a pas appris ses coups au jeu.
export function regles(g){
  const a=g[0],f=g[g.length-1];
  const xmin=Math.min(...g.map(p=>p.wx)),ymax=Math.max(...g.map(p=>p.wy)),emin=Math.min(...g.map(p=>p.ext));
  const inter=f.wx-xmin,monte=ymax-f.wy,tend=f.ext-emin,avance=a.wz-f.wz,avantBras=f.ey-f.wy,coudeMonte=a.ey-f.ey;
  const plie=Math.max(0,f.ext-.84)*4,replie=Math.max(0,a.ext-f.ext-.08)*3;
  const direct=2*tend+Math.max(-.4,(f.ext-.72)*2)+.8*avance+.4*Math.max(0,coudeMonte)-Math.max(0,avantBras-.22)*2.2-Math.max(0,f.wy-.85)*4-Math.max(0,-.6-f.wy)*3;
  const crochet=1.6*inter+Math.max(-.3,.5-f.ey)*.9-plie-.7*monte-Math.max(0,a.wy>f.wy?0:f.wy-a.wy)*1.2-replie*.3;
  const uppercut=1.5*monte+1.3*Math.max(-.2,avantBras-.05)-plie-.5*Math.abs(inter)-Math.max(0,-.75-f.wy)*4;
  return{direct,crochet,uppercut,tete:f.wy<.3};
}
const noteDe=(r,type)=>type.startsWith('direct')?r.direct:r[type];

export function classer(g,profil){
  const r=regles(g);
  if(profil&&profil.ex.length){
    const v=vecteur(g),par={};
    for(const x of profil.ex)(par[x.type]=par[x.type]||[]).push(distance(v,x.v));
    let best=null,second=null,rien=9;
    for(const [type,ds] of Object.entries(par)){
      ds.sort((a,b)=>a-b);
      if(type==='rien'){rien=ds[0];continue}
      const d=ds.length>1?(ds[0]*2+ds[1])/3:ds[0];
      if(!best||d<best.d){second=best;best={type,d}}else if(!second||d<second.d)second={type,d};
    }
    // Un contre-exemple ne l'emporte que s'il ressemble nettement plus au geste que le meilleur coup.
    if(rien<best.d*.7)return{type:null,raison:'mouvement ordinaire'};
    if(best.d>profil.rayon)return{type:null,raison:'ne ressemble à aucun coup appris'};
    return{type:best.type,sur:Math.round(100*(1-best.d/(best.d+(second?second.d:1)+1e-6)))};
  }
  const n=[['direct',r.direct],['crochet',r.crochet],['uppercut',r.uppercut]].sort((a,b)=>b[1]-a[1]);
  if(n[0][1]<.5)return{type:null,raison:'geste pas assez net'};
  return{type:n[0][0]==='direct'?(r.tete?'direct-tete':'direct-corps'):n[0][0],sur:Math.round(Math.min(99,50+60*(n[0][1]-Math.max(0,n[1][1]))))};
}

export function creerCoups({profil=()=>null,surCoup,surRejet=()=>{}}){
  const neuf=()=>({fin:0,h:[],etat:'repos',g:null,pic:0,max:0,ref:null,t0:0,calme:0,v:0});
  const bras={G:neuf(),D:neuf()};let libre=null; // libre : pendant l'apprentissage, reçoit tous les gestes bruts
  const finir=(b,nom,t)=>{
    // le geste s'arrête à son point le plus loin
    let im=0,md=0;b.g.forEach((p,i)=>{const d=ecart(p,b.g[0]);if(d>md){md=d;im=i}});
    const g=b.g.slice(0,Math.max(2,im+1)),info={bras:nom,g,pic:b.pic,ampleur:md};
    const pr=profil(),vMin=pr?pr.vMin:2.9,aMin=pr?pr.aMin:.42;
    if(libre){libre(info);relancer(b);return}
    if(b.pic<vMin||md<aMin||g.length<2){if(md>.2)surRejet({...info,raison:b.pic<vMin?'trop lent':'trop petit'});relancer(b);return}
    // La fin d'un retour en garde est bien plus lente que le coup qui la précède.
    if(b.fin&&g[0].t-b.fin<200&&b.pic<b.picCoup*.55){surRejet({...info,raison:'retour en garde'});relancer(b);return}
    const c=classer(g,pr);
    if(!c.type){surRejet({...info,raison:c.raison});relancer(b);return}
    b.etat='retour';b.picCoup=b.pic;b.ref=g[0];b.bout=g[g.length-1];b.max=md;b.t0=t;b.calme=0;
    surCoup({...info,type:c.type,sur:c.sur});
  };
  // Un geste refusé (prise d'élan par exemple) peut être suivi aussitôt du vrai coup.
  const relancer=b=>{const h=b.h;b.g=h.slice(-2);b.etat=b.v>1.8?'geste':'repos';b.pic=b.etat==='geste'?b.v:0;b.t0=h[h.length-1].t};
  return{
    ecouter:f=>{libre=f},
    remise:()=>{bras.G=neuf();bras.D=neuf()},
    image(t,mesures){
      for(const nom of ['G','D']){
        const m=mesures[nom],b=bras[nom];
        const p=b.h[b.h.length-1];
        if(!m){if(p&&t-p.t>200)bras[nom]=neuf();continue}
        if(p&&t-p.t>250){bras[nom]=neuf();bras[nom].h.push({...m,t});continue}
        const q={...m,t};b.h.push(q);if(b.h.length>40)b.h.shift();
        if(!p)continue;
        const v=ecart(q,p)/Math.max(.012,(t-p.t)/1000);b.v=v;
        if(b.etat==='repos'){if(v>1.8){b.g=b.h.slice(-3).filter(z=>z.t>=(b.fin||0));b.etat='geste';b.pic=v;b.t0=t}}
        else if(b.etat==='geste'){
          b.g.push(q);b.pic=Math.max(b.pic,v);
          const d=ecart(q,b.g[0]),dm=Math.max(...b.g.map(x=>ecart(x,b.g[0])));
          if(v<Math.max(.9,b.pic*.35)||d<dm-.1||t-b.t0>480)finir(b,nom,t);
        }else{
          // retour en garde : on ne compte rien tant que le bras n'est pas revenu ou calme
          const d=ecart(q,b.ref),parti=ecart(q,b.bout);b.calme=v<1.4?b.calme+(t-p.t):0;
          if((d<b.max*.45&&v<1.8)||d<b.max*.15||(parti>b.max*.45&&v<1.8)||b.calme>90||t-b.t0>650){b.etat='repos';b.g=null;b.fin=t}
        }
      }
    }
  };
}

// Fabrique le profil du joueur à partir des exemples enregistrés, et vérifie s'ils se distinguent bien.
export function fabriquer(exemples){
  let ex=exemples.map(e=>({type:e.type,bras:e.bras,v:vecteur(e.g).map(n=>+n.toFixed(3))}));
  const vrais=exemples.filter(e=>e.type!=='rien');
  const proches=[];let bons=0;const confus={};
  ex.forEach((x,i)=>{
    if(x.type==='rien')return;
    let m=9,b=9,bt=null;ex.forEach((y,j)=>{if(i===j||y.type==='rien')return;const d=distance(x.v,y.v);if(y.type===x.type&&d<m)m=d;if(d<b){b=d;bt=y.type}});
    if(m<9)proches.push(m);if(bt===x.type)bons++;else confus[x.type]=bt;
  });
  proches.sort((a,b)=>a-b);
  const q=proches[Math.floor(proches.length*.8)]||.3;
  const min=a=>Math.min(...a);
  // Un contre-exemple presque identique à un vrai coup ferait rater ce coup : on l'écarte.
  ex=ex.filter(x=>x.type!=='rien'||!ex.some(y=>y.type!=='rien'&&distance(x.v,y.v)<q*1.3));
  return{profil:{ex,rayon:Math.max(.45,Math.min(1.1,q*2.2)),vMin:Math.max(1.8,Math.min(5,min(vrais.map(e=>e.pic))*.6)),aMin:Math.max(.22,min(vrais.map(e=>e.ampleur))*.6)},bons,total:vrais.length,confus};
}
export const noter=(g,type)=>noteDe(regles(g),type);

// Positions types d'un bras pour la démonstration animée (k de 0 à 1).
export function demo(type,k){
  const l=(a,b,q)=>a+(b-a)*q,s=q=>q*q*(3-2*q);
  const G={wx:.12,wy:-.05,ex:-.12,ey:.5,wz:-.35,ext:.5};
  const mix=(a,b,q)=>Object.fromEntries(Object.keys(a).map(n=>[n,l(a[n],b[n],s(q))]));
  const V={
    'direct-tete':[{wx:.22,wy:-.08,ex:.08,ey:.02,wz:-.95,ext:.97}],
    'direct-corps':[{wx:.2,wy:.45,ex:.05,ey:.28,wz:-.86,ext:.96}],
    crochet:[{wx:-.4,wy:.02,ex:-.5,ey:.12,wz:-.35,ext:.62},{wx:.5,wy:-.05,ex:-.12,ey:.05,wz:-.55,ext:.66}],
    uppercut:[{wx:.05,wy:.5,ex:-.12,ey:.55,wz:-.3,ext:.55},{wx:.25,wy:-.3,ex:.02,ey:.3,wz:-.5,ext:.64}],
  }[type];
  if(V.length===1)return mix(G,V[0],k);
  return k<.4?mix(G,V[0],k/.4):mix(V[0],V[1],(k-.4)/.6);
}
