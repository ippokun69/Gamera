// Lecteur des vraies animations de boxe : image par image, au ralenti, en miroir.
import {IPS,POINTS,CLIPS,DONNEES} from './animations-boxe.js?v=69';
const D=(()=>{const s=atob(DONNEES),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return new Int16Array(u.buffer)})(),N=POINTS.length;
const autre=n=>n.length===2&&/[GD]$/.test(n)?n[0]+(n[1]==='G'?'D':'G'):n;
export{CLIPS};
export function creerLecteur(V){
  let clip=CLIPS[0];
  return{
    t:0,vitesse:1,joue:true,miroir:false,
    get clip(){return clip},get duree(){return clip.images/IPS},
    choisir(id){clip=CLIPS.find(c=>c.id===id)||CLIPS[0];this.t=0},
    avancer(dt){if(this.joue)this.t=(this.t+dt*this.vitesse)%this.duree},
    // articulations à l'instant t, entre deux images
    pose(){
      const f=this.t*IPS,i=Math.floor(f)%clip.images,j=(i+1)%clip.images,u=f-Math.floor(f),P={};
      POINTS.forEach((n,k)=>{const a=((clip.debut+i)*N+k)*3,b=((clip.debut+j)*N+k)*3,v=[0,1,2].map(c=>(D[a+c]+(D[b+c]-D[a+c])*u)/4000);P[this.miroir?autre(n):n]=V(this.miroir?-v[0]:v[0],v[1],v[2])});return P;
    }
  };
}
