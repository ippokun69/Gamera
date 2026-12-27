// Compare un coup du joueur à la même animation. Les deux gestes sont d'abord calés dans le temps (aller plus vite ou plus
// lentement ne change pas la note), puis on regarde où ils diffèrent : trajet du poing, coude, épaules, autre main.
// Les mesures du joueur sont prises avant l'aimant : la note juge le vrai geste.
const lon=Math.hypot,borne=(v,a,b)=>Math.max(a,Math.min(b,v)),pli=(h,a)=>Math.acos(borne(h[0]*a[0]+h[1]*a[1]+h[2]*a[2],-1,1))*180/Math.PI;
const unite=v=>{const l=lon(...v)||1;return v.map(x=>x/l)},dif=(a,b)=>unite([a.x-b.x,a.y-b.y,a.z-b.z]),PAS=1000/30,med=l=>l.slice().sort((a,b)=>a-b)[l.length>>1];
export const COUPS=[
  {id:'direct-g',main:'G',type:'direct-tete',nom:'Direct gauche'},{id:'direct-d',main:'D',type:'direct-tete',nom:'Direct droit'},
  {id:'crochet-g',main:'G',type:'crochet-tete',nom:'Crochet gauche'},{id:'crochet-d',main:'D',type:'crochet-tete',nom:'Crochet droit'},
  {id:'uppercut-g',main:'G',type:'uppercut',nom:'Uppercut gauche'},{id:'uppercut-d',main:'D',type:'uppercut',nom:'Uppercut droit'}];
// Un instant : h et a = directions du bras et de l'avant-bras [droite, haut, avant], ep = angle des épaules en degrés
const instant=(t,main,b,ep)=>{
  const m=main==='G'?-1:1,o=main==='G'?'D':'G',f=(c,s)=>{const{h,a}=b[c];return[s*(h[0]*.52+a[0]*.48),h[1]*.52+a[1]*.48,h[2]*.52+a[2]*.48]};
  return{t,p:f(main,m),autre:f(o,-m),coude:b[main].h[1],pli:pli(unite(b[main].h),unite(b[main].a)),ep:main==='G'?ep:-ep};
};
// Animation : poses toutes les 33 ms
export function modeleDe(lecteur,coup){
  lecteur.choisir(coup.id);lecteur.miroir=false;const l=[];
  for(let t=0;t<lecteur.duree-.02;t+=PAS/1000){lecteur.t=t;const P=lecteur.pose(),b={};for(const c of['G','D'])b[c]={h:dif(P['c'+c],P['s'+c]),a:dif(P['p'+c],P['c'+c])};l.push(instant(t*1000,coup.main,b,Math.atan2(P.sG.z-P.sD.z,P.sD.x-P.sG.x)*180/Math.PI))}
  // on coupe la garde immobile à la fin
  const g=l[0].p;let fin=l.length-1;while(fin>8&&lon(...l[fin].p.map((v,i)=>v-g[i]))<.06)fin--;return l.slice(0,fin+2);
}
export const mesure=(t,main,res,ep)=>instant(t,main,{G:{h:unite(res.G.h),a:unite(res.G.a)},D:{h:unite(res.D.h),a:unite(res.D.a)}},ep);
// Le moment où le poing est le plus loin de la garde
const sommet=(l,type)=>{const g=l[0].p;let k=0,b=-1;l.forEach((x,i)=>{const d=type==='uppercut'?x.p[1]-g[1]:type==='crochet-tete'?g[0]-x.p[0]+x.coude*.5:x.p[2]-x.pli/200;if(d>b||!i){b=d;k=i}});return k};
const ecart=(a,b,ga,gb)=>{let s=0;for(let i=0;i<3;i++){const z=i===2?.45:1,abs=a.p[i]-b.p[i],rel=abs-(ga.p[i]-gb.p[i]);s+=z*(REL*rel*rel+(1-REL)*abs*abs)}return s+.12*(a.coude-b.coude)**2};
const REL=.4;
// Calage dans le temps ; début et fin du joueur libres, car il ne part pas exactement au signal
const caler=(J,M)=>{
  const n=J.length,m=M.length,D=new Float32Array(n*m).fill(1e9),de=new Int32Array(n*m).fill(-1),gj={p:[0,1,2].map(i=>med(J.slice(0,5).map(x=>x.p[i])))},gm=M[0];
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    const e=ecart(J[i],M[j],gj,gm),k=i*m+j;if(!j){D[k]=e;continue}if(!i)continue;
    // le geste peut aller jusqu'à deux fois plus vite ou plus lentement
    let b=D[k-m-1]+e,p=k-m-1;if(j>1&&i>0&&D[k-m-2]+e*2<b){b=D[k-m-2]+e*2;p=k-m-2}if(i>1&&D[k-2*m-1]+(e+ecart(J[i-1],M[j],gj,gm))*.5<b){b=D[k-2*m-1]+(e+ecart(J[i-1],M[j],gj,gm))*.5;p=k-2*m-1}
    D[k]=b;de[k]=p;
  }
  let f=-1,b=1e9;for(let i=0;i<n;i++)if(D[i*m+m-1]<b){b=D[i*m+m-1];f=i*m+m-1}
  if(f<0)return null;const ch=[];for(let k=f;k>=0;k=de[k])ch.push([k/m|0,k%m]);ch.reverse();return{d:Math.sqrt(b/m),ch};
};
// Images régulières toutes les 33 ms, même si l'IA ralentit. Au-dessous de 10 images par seconde, on ne juge pas.
const regulier=J=>{
  if(J.length<8)return null;const a=J[0].t,b=J[J.length-1].t;if((b-a)/(J.length-1)>100)return null;
  const l=[];let k=0;for(let t=a;t<=b;t+=PAS){while(k<J.length-2&&J[k+1].t<t)k++;const x=J[k],y=J[k+1],u=borne((t-x.t)/Math.max(1,y.t-x.t),0,1),m=(p,q)=>p+(q-p)*u;l.push({t,p:x.p.map((v,i)=>m(v,y.p[i])),autre:x.autre.map((v,i)=>m(v,y.autre[i])),coude:m(x.coude,y.coude),pli:m(x.pli,y.pli),ep:m(x.ep,y.ep)})}
  return l;
};
// Le joueur doit d'abord bouger : note de 0 à 100 et, si besoin, le défaut principal
export function comparer(J,M,coup){
  J=regulier(J);if(!J||J.length<M.length*.6)return null;
  const r=caler(J,M);if(!r)return null;
  const g=J.slice(0,5),g0=[0,1,2].map(i=>med(g.map(x=>x.p[i]))),part=Math.max(...J.map(x=>lon(x.p[0]-g0[0],x.p[1]-g0[1],(x.p[2]-g0[2])*.6)));
  const m0=M[0].p,partM=Math.max(...M.map(x=>lon(x.p[0]-m0[0],x.p[1]-m0[1],(x.p[2]-m0[2])*.6))); // amplitude du modèle
  const kM=sommet(M,coup.type),jj=r.ch.filter(c=>Math.abs(c[1]-kM)<=2).map(c=>J[c[0]]),a=n=>med(jj.map(n)),m=M[kM];
  const ep0=med(g.map(x=>x.ep)),autre=Math.min(...jj.map(x=>x.autre[1])),ga=med(g.map(x=>x.autre[1]));
  const v={poing:[a(x=>x.p[0]),a(x=>x.p[1]),a(x=>x.p[2])].map((x,i)=>x-m.p[i]),pli:a(x=>x.pli)-m.pli,coude:a(x=>x.coude)-m.coude,autre:autre-ga};
  // épaules : part de la rotation du modèle, au plus fort du geste (la caméra la mesure en gros seulement)
  const tm=Math.max(...M.map(x=>x.ep))-M[0].ep,tour=(Math.max(...J.map(x=>x.ep))-ep0)/Math.max(20,tm),t=coup.type,F=[];
  if(t==='direct-tete')F.push([(-v.poing[2]-.2)/.25,'Tends le bras jusqu’au bout']);
  if(t==='crochet-tete')F.push([(-v.coude-.25)/.4,'Lève le coude à hauteur d’épaule'],[(-v.pli-35)/40,'Garde le bras plié']);
  if(t==='uppercut')F.push([(-v.pli-35)/40,'Garde le bras plié']);
  F.push([(-v.poing[1]-.2)/.35,t==='uppercut'?'Monte le poing plus haut':'Frappe plus haut'],[(v.poing[1]-.3)/.35,'Frappe un peu plus bas'],[(.45-tour)/.5,'Tourne plus les épaules'],[(-v.autre-.22)/.3,'Garde l’autre main au menton']);
  F.sort((x,y)=>y[0]-x[0]);
  const duree=(J[r.ch[r.ch.length-1][0]].t-J[r.ch[0][0]].t)/(M[M.length-1].t-M[0].t);
  // 100 = le modèle, à la précision de la mesure près ; un geste trop petit fait baisser la note, l'immobilité donne 0
  const note=Math.round(100*borne(1-(r.d-.12)/.63,0,1)*borne((part-.2)/borne((partM-.2)*.9,.08,.18),0,1));
  return{note,ecart:+r.d.toFixed(3),conseil:part<.22?'Geste pas vu':F[0][0]>0?F[0][1]:'Très proche du modèle',lenteur:+duree.toFixed(2),details:{ampleur:+part.toFixed(2),poing:v.poing.map(x=>+x.toFixed(2)),pli:Math.round(v.pli),coude:+v.coude.toFixed(2),epaules:+tour.toFixed(2),autre:+v.autre.toFixed(2)}};
}
