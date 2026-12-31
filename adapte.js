// Le moteur s'améliore en jouant. Il part des réglages valables pour tout le monde (reseau.js) et les ajuste au joueur
// avec les coups dont on connaît le nom : ceux demandés par le mode Rythme ou une séance, et ceux placés dans une ouverture.
// Rien ne sort de l'appareil. Garde-fou : une version ajustée ne sert que si elle fait nettement mieux que celle d'origine
// sur des coups du joueur qu'elle n'a pas appris.
import {FAMILLES,PERSO,lireGeste,corriger,famille} from './coups.js?v=105.92';
const CLE='c3c-adapte-105-6',MAX=70,L=.01,PAS=.25;
const premier=o=>o.indexOf(Math.max(...o)),nul=ex=>[0,1,2].map(()=>new Array(ex[0].h.length).fill(0));
export const ajuster=(ex,tours=220)=>{
  const W=nul(ex),D=W[0].length,nb=[0,0,0];for(const e of ex)nb[e.y]+=e.p;const c=nb.filter(x=>x).length||1;
  for(let it=0;it<tours;it++){const g=W.map(()=>new Float64Array(D));
    for(const e of ex){const o=corriger(W,e),m=Math.max(...o),q=o.map(x=>Math.exp(x-m)),t=q[0]+q[1]+q[2],k=e.p/nb[e.y]/c;for(let j=0;j<3;j++){const a=k*(q[j]/t-(j===e.y?1:0));for(let i=0;i<D;i++)g[j][i]+=a*e.h[i]}}
    for(let j=0;j<3;j++)for(let i=0;i<D;i++)W[j][i]-=PAS*(g[j][i]+L*W[j][i])}
  return W;
};
const justes=(W,l)=>l.filter(e=>premier(W?corriger(W,e):e.o)===e.y).length;
// réglages du joueur, et preuve : part de coups bien nommés avant et après, sur des coups mis de côté
const doute=(W,l)=>{let s=0,p=0;for(const e of l){const o=W?corriger(W,e):e.o,m=Math.max(...o),t=o.reduce((q,x)=>q+Math.exp(x-m),0);s-=e.p*(o[e.y]-m-Math.log(t));p+=e.p}return s/p};
export const etudier=ex=>{
  // les coups sûrs servent de juge ; s'il n'y en a pas assez, ceux des ouvertures, dont certains noms sont faux : on exige alors plus
  if(ex.length<9)return null;const compte=l=>Math.min(...[0,1,2].map(y=>l.filter(e=>e.y===y).length)),surs=ex.filter(e=>e.p>=1),ok=surs.length>=18&&compte(surs)>=4,juges=ok?surs:ex,autres=ok?ex.filter(e=>e.p<1):[];
  // il faut avoir vu les trois familles de coups : sinon on apprendrait à tout appeler pareil
  if(!ok&&(ex.length<30||compte(ex)<6))return{W:null,n:ex.length,avant:null,apres:null};
  // chaque coup est jugé par des réglages qui ne l'ont pas appris. On regarde les bons noms, mais aussi l'hésitation, plus régulière.
  const T=4,n=juges.length,avant=justes(null,juges)/n,d0=doute(null,juges);let k=0,d=0,P=0;
  for(let t=0;t<T;t++){const l=juges.filter((_,i)=>i%T===t),W=ajuster([...juges.filter((_,i)=>i%T!==t),...autres],140),p=l.reduce((s,e)=>s+e.p,0);k+=justes(W,l);d+=doute(W,l)*p;P+=p}
  const apres=k/n,recul=1-d/P/Math.max(.05,d0),mieux=recul>(ok?.1:.18)&&apres>=avant+Math.max(2,n*.05)/n;
  // petit progrès, petit pas ; grand progrès, on adopte tout
  const part=Math.max(.4,Math.min(1,recul/.3)),W=mieux?ajuster(ex).map(w=>w.map(x=>+(part*x).toFixed(3))):null;return{W,n:ex.length,avant,apres};
};
export function creerAdaptation(){
  let ex=[],r=null,neufs=0;
  const poser=()=>{PERSO.W=r&&r.W||null};
  const lire=()=>{try{const d=JSON.parse(localStorage.getItem(CLE));if(d&&Array.isArray(d.ex)&&d.ex.every(e=>e.h&&e.h.length===33&&e.o&&e.o.length===3&&e.y>=0&&e.y<3)){ex=d.ex;r=d.r||null}}catch(e){}poser()};lire();
  return{
    get total(){return ex.length},get bilan(){return r},
    // v : le mouvement ; type : le coup demandé ; p : 1 si on est sûr, moins si le joueur a pu faire autre chose
    ajouter(v,type,p=1){const y=FAMILLES.indexOf(famille(type));if(y<0||!v)return;const g=lireGeste(v);ex.push({y,p,h:g.h.map(x=>+x.toFixed(2)),o:g.o.map(x=>+x.toFixed(2))});neufs++;const l=ex.filter(e=>e.y===y);if(l.length>MAX)ex.splice(ex.indexOf(l.find(e=>e.p<1)||l[0]),1)},
    // à la fin d'une partie : on refait le point. Renvoie le nombre de coups appris cette fois.
    apprendre(){const n=neufs;neufs=0;if(!n)return 0;r=etudier(ex)||r;poser();try{localStorage.setItem(CLE,JSON.stringify({ex,r}))}catch(e){}return n},
    oublier(){ex=[];r=null;neufs=0;poser();try{localStorage.removeItem(CLE)}catch(e){}}
  };
}
