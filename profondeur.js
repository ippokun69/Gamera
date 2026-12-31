// Notre petite IA à nous : elle devine la profondeur des bras, ce que la caméra ne voit pas.
// Elle regarde les épaules, coudes, poignets et hanches sur les 0,3 dernière seconde, et donne la direction en 3D de chaque bras
// et avant-bras. Entraînée sur des millions de positions de boxe fabriquées et filmées par une caméra virtuelle : aucune image
// de personne n'a servi. Elle tourne en moins d'une milliseconde, sur l'appareil.
import {FORMES,ECHELLES,POIDS} from './poids-profondeur.js?v=105.92';
const lon=Math.hypot,RECUL=[0,-67,-133,-200,-300],POINTS=[11,12,13,14,15,16,23,24];
let C=null,mu,sd;
const charger=()=>{
  const s=atob(POIDS),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);const q=new Int16Array(u.buffer);let p=0,k=0;
  const lire=n=>{const e=ECHELLES[k++],r=new Float32Array(n);for(let i=0;i<n;i++)r[i]=q[p++]*e;return r};
  mu=lire(FORMES[0][0]);sd=lire(FORMES[0][0]);C=FORMES.map(([a,b])=>({a,b,w:lire(a*b),c:lire(b)}));
};
export const reseau=x=>{
  if(!C)charger();let v=new Float32Array(x.length);for(let i=0;i<v.length;i++)v[i]=(x[i]-mu[i])/sd[i];
  C.forEach(({a,b,w,c},k)=>{const r=new Float32Array(b);for(let i=0;i<b;i++){let s=c[i];const o=i*a;for(let j=0;j<a;j++)s+=w[o+j]*v[j];r[i]=k<C.length-1?s/(1+Math.exp(-s)):s}v=r});return v;
};
export function creerProfondeur(){
  let F=[];
  return{
    remise(){F=[]},
    // t en ms ; P : points de l'image ; asp : largeur/hauteur ; taille : hauteur du torse à l'image, lissée
    // Renvoie {G:{h,a}, D:{h,a}} : directions du bras et de l'avant-bras [droite, haut, vers la caméra], ou null
    image(t,P,asp,taille,longs){
      if(F.length&&(t<=F[F.length-1].t||t-F[F.length-1].t>250))F=[];
      if(POINTS.some(i=>!P[i])||Math.min(P[23].v,P[24].v)<.5||!(taille>0)){F=[];return null}
      F.push({t,q:POINTS.map(i=>[P[i].x*asp,-P[i].y])});if(F.length>30)F.shift();if(t-F[0].t<200)return null;
      const a=F[F.length-1].q,ox=(a[0][0]+a[1][0])/2,oy=(a[0][1]+a[1][1])/2,x=[];
      for(const d of RECUL){const T=t+d;let j=F.length-1;while(j>0&&F[j-1].t>=T)j--;const B=F[j],A=F[Math.max(0,j-1)],u=B.t>A.t?Math.max(0,Math.min(1,(T-A.t)/(B.t-A.t))):1;
        for(let i=0;i<8;i++)x.push((A.q[i][0]+(B.q[i][0]-A.q[i][0])*u-ox)/taille,(A.q[i][1]+(B.q[i][1]-A.q[i][1])*u-oy)/taille)}
      // longueurs mesurées du bras et de l'avant-bras, en hauteurs de torse
      x.push((longs.G[0]+longs.D[0])/2,(longs.G[1]+longs.D[1])/2);
      const y=reseau(x),v=i=>{const r=[y[i*3],y[i*3+1],y[i*3+2]],l=lon(...r)||1;return r.map(n=>n/l)};
      return{G:{h:v(0),a:v(2)},D:{h:v(1),a:v(3)}};
    }
  };
}
