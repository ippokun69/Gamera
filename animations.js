// Lecteur des vraies animations de boxe : image par image, au ralenti, en miroir.
import {IMPACT} from './mouvements.js?v=105.92';
import {IPS,POINTS,CLIPS,DONNEES} from './animations-boxe.js?v=105.92';
const D=(()=>{const s=atob(DONNEES),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return new Int16Array(u.buffer)})(),N=POINTS.length;
const autre=n=>n.length===2&&/[GD]$/.test(n)?n[0]+(n[1]==='G'?'D':'G'):n;
export{CLIPS};
// ---------- mélange : la base propre du boxeur, plus une part des gestes filmés du joueur ----------
// On n'ajoute que des écarts à la garde : le départ et la fin restent donc exactement sur la garde. Le buste et la tête prennent
// toute la part demandée, le bras qui frappe la moitié, les pieds rien. Les membres gardent ensuite leur longueur.
const FILM={'crochet-g':'ancien-','crochet-d':'ancien-','uppercut-d':'ancien-'};// la meilleure des deux prises de chaque coup
const RANG=Object.fromEntries(POINTS.map((n,i)=>[n,i])),clipDe=id=>CLIPS.find(c=>c.id===id);
export const partenaire=id=>/^(direct|crochet|uppercut)-/.test(id)?clipDe((FILM[id]||'moi-')+id)||null:null;
const lireA=(c,t,n,k)=>{const f=Math.max(0,Math.min(c.images-1.001,t*IPS)),i=f|0,a=((c.debut+i)*N+RANG[n])*3+k;return(D[a]+(D[a+N*3]-D[a])*(f-i))/4000};
const PART={bassin:.5,hG:.5,hD:.5,gG:.25,gD:.25,aG:0,aD:0,oG:0,oD:0};
const melanger=(clip,t,part)=>{
  const M=partenaire(clip.id);const im=IMPACT[clip.id],fin=clip.images/IPS,u=t<im?t*.5/im:.5+(t-im)*(M.images/IPS-.5)/(fin-im),frappe=clip.id.includes('-d')?'D':'G',Q={};
  for(const n of POINTS){const k=part*(PART[n]??(n[1]===frappe&&'cpm'.includes(n[0])&&n.length===2?.5:1));Q[n]=[0,1,2].map(c=>{const b=lireA(clip,t,n,c);return k?b+k*(lireA(M,u,n,c)-lireA(M,0,n,c)-b+lireA(clip,0,n,c)):b})}
  const ec=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),g=n=>[0,1,2].map(c=>lireA(clip,0,n,c)),lo=(a,b)=>ec(g(a),g(b));
  // les épaules et les hanches gardent leur largeur
  for(const[a,b]of[['sG','sD'],['hG','hD']]){const m=Q[a].map((v,i)=>(v+Q[b][i])/2),r=lo(a,b)/(ec(Q[a],Q[b])||1);Q[a]=Q[a].map((v,i)=>m[i]+(v-m[i])*r);Q[b]=Q[b].map((v,i)=>m[i]+(v-m[i])*r)}
  for(const c of['G','D'])for(const[a,b,e,x]of[['s','c','p','m'],['h','g','a','o']]){
    const A=Q[a+c],B=Q[b+c],l1=lo(a+c,b+c),l2=lo(b+c,e+c),v0=Q[e+c].slice();let v=v0.map((q,i)=>q-A[i]),l=Math.hypot(...v)||1e-6;const mx=(l1+l2)*.985,d=Math.min(mx,Math.max(Math.abs(l1-l2)+.001,l));v=v.map(q=>q/l);
    const E=A.map((q,i)=>q+v[i]*d),y=(l1*l1-l2*l2+d*d)/(2*d),r=Math.sqrt(Math.max(0,l1*l1-y*y));let h=B.map((q,i)=>q-A[i]);const s=h[0]*v[0]+h[1]*v[1]+h[2]*v[2];h=h.map((q,i)=>q-v[i]*s);const lh=Math.hypot(...h)||1;
    Q[b+c]=A.map((q,i)=>q+v[i]*y+h[i]/lh*r);Q[x+c]=Q[x+c].map((q,i)=>q+E[i]-v0[i]);Q[e+c]=E;
  }
  return Q;
};
export function creerLecteur(V){
  let clip=CLIPS[0];
  return{
    t:0,vitesse:1,joue:true,miroir:false,mix:0,// part des gestes du joueur, de 0 à 1
    get clip(){return clip},get duree(){return clip.images/IPS},
    choisir(id){clip=CLIPS.find(c=>c.id===id)||CLIPS[0];this.t=0},
    avancer(dt){if(this.joue)this.t=(this.t+dt*this.vitesse)%this.duree},
    // articulations à l'instant t, entre deux images
    pose(){
      const f=this.t*IPS,i=Math.floor(f)%clip.images,j=(i+1)%clip.images,u=f-Math.floor(f),P={};if(this.mix>.01&&partenaire(clip.id)){const Q=melanger(clip,Math.min(this.t,this.duree-.02),this.mix);for(const n of POINTS){const v=Q[n];P[this.miroir?autre(n):n]=V(this.miroir?-v[0]:v[0],v[1],v[2])}return P}
      POINTS.forEach((n,k)=>{const a=((clip.debut+i)*N+k)*3,b=((clip.debut+j)*N+k)*3,v=[0,1,2].map(c=>(D[a+c]+(D[b+c]-D[a+c])*u)/4000);P[this.miroir?autre(n):n]=V(this.miroir?-v[0]:v[0],v[1],v[2])});return P;
    }
  };
}
