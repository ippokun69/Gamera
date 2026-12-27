// « Autotune » du personnage : chaque bras est comparé à de vraies poses de boxeurs et attiré vers les plus proches.
// force 0 = le geste mesuré, 1 = très attiré. Un geste qui ne ressemble à rien de connu n'est pas touché.
import {POSES,NOMBRE} from './poses-boxe.js?v=35';
const lon=Math.hypot,unite=v=>{const l=lon(...v)||1;return v.map(x=>x/l)};
const P=(()=>{const s=atob(POSES),t=new Float32Array(NOMBRE*12);for(let i=0;i<t.length;i++)t[i]=((s.charCodeAt(i)<<24)>>24)/127;return t})();
// poids : la profondeur mesurée compte moins que l'image, l'élan (0,1 s plus tôt) compte pour 40 %
const Z=.3,E=.4,W=[1,1,Z,1,1,Z,E,E,E*Z,E,E,E*Z].map(x=>x*x),K=16,S0=.2,LOIN=.5;
export function creerAimant(){
  const passe={G:[],D:[]},etat={G:null,D:null},doux={G:null,D:null},dk=new Float32Array(K),ik=new Int32Array(K);
  return{
    force:.5,etat,
    // h, a : directions du bras et de l'avant-bras [droite, haut, vers l'adversaire] ; renvoie les deux directions corrigées
    corriger(c,t,h,a){
      const m=c==='G'?-1:1,H=unite(h),A=unite(a),x=[m*H[0],H[1],H[2],m*A[0],A[1],A[2]],l=passe[c];
      if(l.length&&t-l[l.length-1].t>400)l.length=0;l.push({t,x});while(l.length>2&&t-l[1].t>=100)l.shift();
      const q=[...x,...l[0].x];let n=0,pire=0;
      for(let i=0;i<NOMBRE;i++){let d=0;const o=i*12;for(let j=0;j<12;j++){const e=P[o+j]-q[j];d+=e*e*W[j];if(n===K&&d>=dk[pire])break}
        if(n<K){dk[n]=d;ik[n]=i;n++;if(n===K){pire=0;for(let k=1;k<K;k++)if(dk[k]>dk[pire])pire=k}}
        else if(d<dk[pire]){dk[pire]=d;ik[pire]=i;pire=0;for(let k=1;k<K;k++)if(dk[k]>dk[pire])pire=k}}
      const e=[0,0,0,0,0,0];let w=0,pres=1e9;for(let k=0;k<n;k++){const p=Math.exp(-dk[k]/(2*S0*S0))+1e-9;w+=p;pres=Math.min(pres,dk[k]);for(let j=0;j<6;j++)e[j]+=p*P[ik[k]*12+j]}
      const portee=(x[2]+x[5])/2,relache=1-Math.max(0,Math.min(1,(portee-.55)/.3))*.85,f=this.force*relache*Math.exp(-pres/(LOIN*LOIN));
      const vh=unite(e.slice(0,3).map(v=>v/w)),va=unite(e.slice(3).map(v=>v/w)),mix=(b,v)=>unite(b.map((z,i)=>z+(v[i]-z)*f)),r=mix(x.slice(0,3),vh),s=mix(x.slice(3),va);
      etat[c]={part:f,distance:Math.sqrt(pres)};
      // La correction change en douceur (70 ms) : l'aimant ne doit pas ajouter de tremblement.
      const cor=[...r.map((v,i)=>v-x[i]),...s.map((v,i)=>v-x[3+i])],o=doux[c],k2=o&&t-o.t<300?1-Math.exp(-(t-o.t)/70):1,dc=cor.map((v,i)=>o&&k2<1?o.v[i]+(v-o.v[i])*k2:v);doux[c]={t,v:dc};
      const R=[0,1,2].map(i=>x[i]+dc[i]),S=[3,4,5].map(i=>x[i]+dc[i]);
      return{h:[m*R[0],R[1],R[2]],a:[m*S[0],S[1],S[2]]};
    }
  };
}
