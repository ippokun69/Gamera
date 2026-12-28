// « Autotune » du personnage : chaque bras est comparé à des poses de boxe et attiré vers les plus proches.
// Deux bibliothèques : les poses nettes des animations (ce qu'on veut voir) et des poses de vraies personnes (pour tout le reste).
// force 0 = le geste mesuré, 1 = très attiré. Un geste qui ne ressemble à rien de connu n'est pas touché.
import {POSES,NOMBRE,NETTES,NOMBRE_NET,TYPES_NET} from './poses-boxe.js?v=100';
const lon=Math.hypot,unite=v=>{const l=lon(...v)||1;return v.map(x=>x/l)},borne=(v,a,b)=>Math.max(a,Math.min(b,v));
const lire=(b,n)=>{const s=atob(b),t=new Float32Array(n*12);for(let i=0;i<t.length;i++)t[i]=((s.charCodeAt(i)<<24)>>24)/127;return{t,n}},GENS=lire(POSES,NOMBRE),NET=lire(NETTES,NOMBRE_NET);
// poids : la profondeur mesurée compte moins que l'image, l'élan (0,1 s plus tôt) compte pour 40 %
const Z=.3,E=.4,W=[1,1,Z,1,1,Z,E,E,E*Z,E,E,E*Z].map(x=>x*x);
const dk=new Float32Array(16),ik=new Int32Array(16);
// Vu de face, l'image place mal le coude d'un bras qui vient vers la caméra ; le poing est bien plus sûr. Pour les poses nettes, on
// compare donc la direction épaule → poing (bras + avant-bras). Le pli du coude compte moins, surtout sa hauteur : le coude semble
// toujours tomber, même bras tendu.
const COUDE=[.45,.12,.2],change=(t,n)=>{const r=new Float32Array(t.length),k=Math.SQRT1_2;for(let i=0;i<n;i++)for(const o of[0,6])for(let j=0;j<3;j++){const a=t[i*12+o+j],b=t[i*12+o+3+j];r[i*12+o+j]=(a+b)*k;r[i*12+o+3+j]=(a-b)*k*COUDE[j]}return r};
NET.c=change(NET.t,NET.n);
// moyenne des K poses les plus proches, et distance à la meilleure
const proches=({t:P,n:N,c:M},q,K,S0,type)=>{
  if(M)q=change(q,1);const D=M||P;
  let n=0,pire=0;const pireDe=()=>{pire=0;for(let k=1;k<K;k++)if(dk[k]>dk[pire])pire=k};
  for(let i=0;i<N;i++){let d=type&&TYPES_NET[i]!==type&&TYPES_NET[i]!=='.'?.12:0;const o=i*12;for(let j=0;j<12;j++){const e=D[o+j]-q[j];d+=e*e*W[j];if(n===K&&d>=dk[pire])break}
    if(n<K){dk[n]=d;ik[n]=i;if(++n===K)pireDe()}else if(d<dk[pire]){dk[pire]=d;ik[pire]=i;pireDe()}}
  const e=[0,0,0,0,0,0];let w=0,m=1e9;for(let k=0;k<n;k++)m=Math.min(m,dk[k]);for(let k=0;k<n;k++){const p=Math.exp(-(dk[k]-m)/(2*S0*S0));w+=p;for(let j=0;j<6;j++)e[j]+=p*P[ik[k]*12+j]}
  return{h:unite(e.slice(0,3).map(v=>v/w)),a:unite(e.slice(3).map(v=>v/w)),d:Math.sqrt(m)};
};
const LETTRE={'direct-tete':'d','direct-corps':'D','crochet-tete':'c','crochet-corps':'C',uppercut:'u'};
export function creerAimant(){
  const annonce={G:null,D:null},passe={G:[],D:[]},etat={G:null,D:null},doux={G:null,D:null};
  return{
    force:.75,etat,renfort:{G:0,D:0},// renfort : essai du coup reconnu, dans « Moi en 3D » seulement
    // avance : 0 en garde, 1 bras tendu, d'après la calibration du joueur
    // Le moteur vient de reconnaître un coup : pendant une demi-seconde, on préfère les poses de ce coup.
    annoncer(c,type,t){annonce[c]={l:LETTRE[type],t}},
    // h, a : directions du bras et de l'avant-bras [droite, haut, vers l'adversaire] ; renvoie les deux directions corrigées
    corriger(c,t,h,a,avance=0){
      const m=c==='G'?-1:1,H=unite(h),A=unite(a),x=[m*H[0],H[1],H[2],m*A[0],A[1],A[2]],l=passe[c],cote=Math.abs(x[0]-x[3]),dit=annonce[c]&&t-annonce[c].t<520&&t>=annonce[c].t-50?annonce[c].l:null,droit=dit==='c'||dit==='C'||dit==='u'?0:borne((avance-(dit?.35:.6))/.3,0,1)*(dit?1:borne((.6-cote)/.25,0,1));
      // Poing aussi loin que bras tendu, sans coude écarté sur le côté : c'est un direct, le bras est droit.
      if(droit){const u=unite([0,1,2].map(i=>x[i]+x[3+i]));for(let i=0;i<3;i++){x[i]+=(u[i]-x[i])*droit;x[3+i]+=(u[i]-x[3+i])*droit}}
      const x0=[m*H[0],H[1],H[2],m*A[0],A[1],A[2]];
      if(l.length&&t-l[l.length-1].t>400)l.length=0;l.push({t,x});while(l.length>2&&t-l[1].t>=100)l.shift();
      const q=[...x,...l[0].x],net=proches(NET,q,6,.12,dit),gens=proches(GENS,q,16,.2);
      // Bras tendu, les poses de vraies personnes raccourcissent le bras : on les relâche. Les poses nettes tirent jusqu'au bout.
      const portee=(x[2]+x[5])/2,fg=Math.exp(-((gens.d/.5)**2))*(1-borne((portee-.55)/.3,0,1)*.85),fn=Math.exp(-((net.d/.75)**4)),pn=dit?1:1/(1+Math.exp((net.d-gens.d-.22)/.05));
      const f=(this.force+(1-this.force)*this.renfort[c])*(pn*fn+(1-pn)*fg),part=pn*fn/(pn*fn+(1-pn)*fg+1e-9),mel=(u,v)=>unite(u.map((z,i)=>z*part+v[i]*(1-part))),vh=mel(net.h,gens.h),va=mel(net.a,gens.a);
      const tire=(b,v)=>unite(b.map((z,i)=>z+(v[i]-z)*f)),r=tire(x0.slice(0,3),vh),s=tire(x0.slice(3),va);
      etat[c]={part:f,distance:Math.min(net.d,gens.d),net:part};
      // La correction change en douceur (55 ms) : l'aimant ne doit pas ajouter de tremblement.
      const cor=[...r.map((v,i)=>v-x0[i]),...s.map((v,i)=>v-x0[3+i])],o=doux[c],k=o&&t-o.t<300?1-Math.exp(-(t-o.t)/55):1,dc=cor.map((v,i)=>o&&k<1?o.v[i]+(v-o.v[i])*k:v);doux[c]={t,v:dc};
      const R=[0,1,2].map(i=>x0[i]+dc[i]),S=[3,4,5].map(i=>x0[i]+dc[i]);
      return{h:[m*R[0],R[1],R[2]],a:[m*S[0],S[1],S[2]]};
    }
  };
}
