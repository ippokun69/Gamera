// Avancée des poings, d'après leur taille à l'image. Deux repères pris au départ : bras tendus, puis en garde.
// La couleur de chaque gant (ou de la main) est lue toute seule pendant l'étape « bras tendus ».
const L=320,H=240,lon=Math.hypot;
export function creerPoings(){
  const k=document.createElement('canvas');k.width=L;k.height=H;const x=k.getContext('2d',{willReadFrequently:true});
  let px=null;const etat={G:{},D:{}},pile=new Int32Array(L*H),vu=new Uint8Array(L*H);
  const teinte=i=>{const r=px[i*4],g=px[i*4+1],b=px[i*4+2];return[-.169*r-.331*g+.5*b,.5*r-.419*g-.081*b,.299*r+.587*g+.114*b]};
  const image=v=>{x.drawImage(v,0,0,L,H);px=x.getImageData(0,0,L,H).data};
  // Centre du poing : un peu au-delà du poignet, dans le prolongement de l'avant-bras. Les points sont en miroir.
  const centre=(P,c)=>{const w=P[c==='G'?15:16],e=P[c==='G'?13:14];return w.v<.4?null:[(1-(w.x+.3*(w.x-e.x)))*L,(w.y+.3*(w.y-e.y))*H]};
  const epaules=P=>Math.max(12,lon((P[11].x-P[12].x)*L,(P[11].y-P[12].y)*H));
  const moyenne=(cx,cy,r)=>{const a=[],b=[];for(let j=Math.max(0,cy-r|0);j<=Math.min(H-1,cy+r);j++)for(let i=Math.max(0,cx-r|0);i<=Math.min(L-1,cx+r);i++){const t=teinte(j*L+i);a.push(t[0]);b.push(t[1])}if(!a.length)return null;const m=l=>l.sort((p,q)=>p-q)[l.length>>1];return[m(a),m(b)]};
  // Taille : racine de la surface de la tache de couleur qui touche le centre du poing.
  const taille=(P,c)=>{
    const e=etat[c],o=centre(P,c);if(!e.coul||!o||!px)return null;
    const sw=epaules(P),R=sw*.75,ok=n=>{const t=teinte(n);return lon(t[0]-e.coul[0],t[1]-e.coul[1])<e.tol&&t[2]>25},cx=o[0]|0,cy=o[1]|0;
    let d=-1,best=1e9;const r=sw*.35;
    for(let j=Math.max(0,cy-r|0);j<=Math.min(H-1,cy+r);j+=2)for(let i=Math.max(0,cx-r|0);i<=Math.min(L-1,cx+r);i+=2){const q=lon(i-cx,j-cy);if(q<best&&ok(j*L+i)){best=q;d=j*L+i}}
    if(d<0)return null;
    vu.fill(0);let n=0,p=0;pile[p++]=d;vu[d]=1;let bord=false;
    while(p){const a=pile[--p],i=a%L,j=a/L|0;n++;if(i<1||j<1||i>L-2||j>H-2){bord=true;continue}for(const b of[a-1,a+1,a-L,a+L])if(!vu[b]&&lon(b%L-cx,(b/L|0)-cy)<R&&ok(b)){vu[b]=1;pile[p++]=b}}
    return bord||n<20?null:Math.sqrt(n);
  };
  const med=l=>{l=l.filter(v=>v!=null).sort((a,b)=>a-b);return l.length?l[l.length>>1]:null};
  return{
    etat,image,
    lireCouleurs(P){
      const sw=epaules(P),nez=moyenne((1-P[0].x)*L,P[0].y*H,sw*.07);
      for(const c of['G','D']){const o=centre(P,c),m=o&&moyenne(o[0],o[1],sw*.07);if(!m)continue;const e=etat[c];(e.ech=e.ech||[]).push(m);(e.nez=e.nez||[]).push(nez)}
    },
    fixerCouleurs(){
      for(const c of['G','D']){
        const e=etat[c],q=(l,i)=>med((l||[]).filter(Boolean).map(v=>v[i]));if(!e.ech||!e.ech.length){e.coul=null;continue}
        e.coul=[q(e.ech,0),q(e.ech,1)];const vif=lon(...e.coul),peau=e.nez&&q(e.nez,0)!=null?lon(e.coul[0]-q(e.nez,0),e.coul[1]-q(e.nez,1)):99;
        e.gant=vif>28&&peau>22;e.tol=e.gant?Math.max(14,Math.min(30,vif*.45)):11;e.ech=e.nez=null;
      }
    },
    taille,
    reference(nom,liste){for(const c of['G','D'])etat[c][nom]=med(liste[c])},
    pret:c=>{const e=etat[c];return!!(e.tendu&&e.garde&&e.tendu>e.garde*1.08)},
    // 0 = en garde, 1 = bras tendu. La distance varie comme l'inverse de la taille.
    avance(c,s){const e=etat[c];if(s==null||!this.pret(c))return null;const a=(1/e.garde-1/s)/(1/e.garde-1/e.tendu);return a>1.6||a<-1?null:Math.max(0,Math.min(1.2,a))},
    remise(){etat.G={};etat.D={}}
  };
}
