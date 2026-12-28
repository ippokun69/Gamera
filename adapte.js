// Le moteur s'améliore en jouant. Il part des réglages valables pour tout le monde (FORME, dans coups.js) et les ajuste au joueur
// avec les coups dont on connaît le nom : ceux demandés par le mode Rythme ou une séance, et ceux placés dans une ouverture.
// Rien ne sort de l'appareil. Garde-fou : une version ajustée ne sert que si elle fait nettement mieux que celle d'origine
// sur des coups du joueur qu'elle n'a pas appris.
import {FORME,FAMILLES,traitsForme,famille} from './coups.js?v=87';
const CLE='c3c-adapte',MAX=70,D=14,L=.02;
const notes=(W,z)=>W.map(w=>{let s=w[D];for(let i=0;i<D;i++)s+=w[i]*z[i];return s}),premier=o=>o.indexOf(Math.max(...o));
export const ajuster=(W0,ex,tours=220)=>{
  const W=W0.map(w=>[...w]),nb=[0,0,0];for(const e of ex)nb[e.y]+=e.p;const c=nb.filter(x=>x).length||1;
  for(let it=0;it<tours;it++){const g=W.map(()=>new Float64Array(D+1));
    for(const e of ex){const o=notes(W,e.z),m=Math.max(...o),q=o.map(x=>Math.exp(x-m)),t=q[0]+q[1]+q[2],k=e.p/nb[e.y]/c;for(let j=0;j<3;j++){const a=k*(q[j]/t-(j===e.y?1:0));for(let i=0;i<D;i++)g[j][i]+=a*e.z[i];g[j][D]+=a}}
    for(let j=0;j<3;j++)for(let i=0;i<=D;i++)W[j][i]-=.4*(g[j][i]+L*(W[j][i]-W0[j][i]))}
  return W;
};
const justes=(W,l)=>l.filter(e=>premier(notes(W,e.z))===e.y).length;
// réglages du joueur, et preuve : part de coups bien nommés avant et après, sur des coups mis de côté
export const etudier=(ex,W0=FORME.w)=>{
  // les coups sûrs servent de juge ; s'il n'y en a pas assez, ceux des ouvertures, dont certains noms sont faux : on exige alors plus
  if(ex.length<9)return null;const surs=ex.filter(e=>e.p>=1),ok=surs.length>=9,juges=ok?surs:ex,autres=ok?ex.filter(e=>e.p<1):[];
  if(!ok&&ex.length<20)return{W:null,n:ex.length,avant:null,apres:null};
  const avant=justes(W0,juges)/juges.length;let k=0;const T=3;for(let t=0;t<T;t++)k+=justes(ajuster(W0,[...juges.filter((_,i)=>i%T!==t),...autres],140),juges.filter((_,i)=>i%T===t));
  // un vrai progrès, pas un coup de chance : sinon on garde les réglages d'origine
  const apres=k/juges.length,gain=apres-avant,mieux=gain>=Math.max(ok?.08:.12,3/juges.length);
  // petit progrès, petit pas ; grand progrès, on adopte tout
  const part=Math.max(.25,Math.min(1,gain/.25)),W=mieux?ajuster(W0,ex).map((w,j)=>w.map((x,i)=>W0[j][i]+part*(x-W0[j][i]))):null;return{W,n:ex.length,avant,apres};
};
export function creerAdaptation(){
  let ex=[],r=null,neufs=0;
  const poser=()=>{FORME.perso=r&&r.W||null};
  const lire=()=>{try{const d=JSON.parse(localStorage.getItem(CLE));if(d&&Array.isArray(d.ex)&&d.ex.every(e=>e.z&&e.z.length===D&&e.y>=0&&e.y<3)){ex=d.ex;r=d.r||null}}catch(e){}poser()};lire();
  return{
    get total(){return ex.length},get bilan(){return r},
    // v : le mouvement ; type : le coup demandé ; p : 1 si on est sûr, moins si le joueur a pu faire autre chose
    ajouter(v,type,p=1){const y=FAMILLES.indexOf(famille(type));if(y<0||!v)return;ex.push({y,p,z:traitsForme(v).map((x,i)=>+((x-FORME.m[i])/FORME.s[i]).toFixed(2))});neufs++;const l=ex.filter(e=>e.y===y);if(l.length>MAX)ex.splice(ex.indexOf(l.find(e=>e.p<1)||l[0]),1)},
    // à la fin d'une partie : on refait le point. Renvoie le nombre de coups appris cette fois.
    apprendre(){const n=neufs;neufs=0;if(!n)return 0;r=etudier(ex)||r;poser();try{localStorage.setItem(CLE,JSON.stringify({ex,r}))}catch(e){}return n},
    oublier(){ex=[];r=null;neufs=0;poser();try{localStorage.removeItem(CLE)}catch(e){}}
  };
}
