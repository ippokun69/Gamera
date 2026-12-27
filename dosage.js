// Amplitude et vitesse de chaque coup. Le réglage du joueur (1 = normal) s'ajoute à ce que donne son vrai geste.
export const LIMITES={a:[.6,1.3],v:[.5,1.6]};
const borne=(v,a,b)=>Math.max(a,Math.min(b,v));let R={};try{const x=JSON.parse(localStorage.getItem('c3c-dosage'));if(x&&typeof x==='object')R=x}catch(e){}
export const cle=id=>id.replace(/^(moi|ancien)-/,'');
export const estCoup=id=>/^(moi-|ancien-)?(direct|crochet|uppercut)-[gd](-corps)?$/.test(id);
export const lire=id=>{const r=R[cle(id)]||[1,1];return{a:borne(+r[0]||1,...LIMITES.a),v:borne(+r[1]||1,...LIMITES.v)}};
export const regler=(id,a,v)=>{const k=cle(id);if(Math.abs(a-1)<.005&&Math.abs(v-1)<.005)delete R[k];else R[k]=[+a.toFixed(2),+v.toFixed(2)];try{localStorage.setItem('c3c-dosage',JSON.stringify(R))}catch(e){}};
// vif : 1 = la vivacité habituelle du joueur pour ce coup. Lent dans la vraie vie, lent dans le jeu ; vif, vif. Avec des limites :
// jamais moins de la moitié, jamais plus d'une fois et demie. avance : extension réelle du bras vers l'avant, pour les directs.
// Vitesse naturelle de chaque coup, main avant (g) et main arrière (d) : le direct de la main avant est le plus rapide, puis celui de
// la main arrière, puis les crochets, puis les uppercuts. Un gaucher a les mêmes règles, mains échangées : c'est l'animation qui compte.
const NATUREL={'direct-g':1.22,'direct-d':1,'crochet-g':.94,'crochet-d':.86,'uppercut-g':.92,'uppercut-d':.84};
export const naturel=id=>{const k=cle(id);return(NATUREL[k.replace('-corps','')]||1)*(k.endsWith('corps')?.95:1)};
// Part des gestes filmés du joueur mêlée à ceux du boxeur, de 0 à 1
let part=.35;try{const x=localStorage.getItem('c3c-mix');if(x!=null&&+x>=0&&+x<=1)part=+x}catch(e){}
export const lireMix=()=>part,reglerMix=v=>{part=borne(v,0,1);try{localStorage.setItem('c3c-mix',part)}catch(e){}};
export const allure=(id,vif=1,avance=null)=>{
  const r=lire(id),v=borne(Math.pow(borne(vif,.1,3),.85),.5,1.5),e=avance!=null&&/direct/.test(id)?borne(.55+.52*avance,.78,1.05):borne(.88+.12*vif,.88,1.08);
  // reel : l'amplitude du vrai geste, sans le réglage. Elle seule compte pour les dégâts.
  return{amp:borne(e*r.a,.5,1.3),vit:borne(v*r.v,.4,1.8),nat:naturel(id),reel:Math.min(1,e)};
};
// Écarte ou rapproche une pose de la garde. Les épaules gardent leur largeur ; les bras et les jambes sont recalculés ensuite.
export const doser=(P,g,k)=>{
  if(Math.abs(k-1)<.004)return P;const l=P.sG.distanceTo(P.sD);for(const n in P)if(g[n]&&P[n].lerpVectors)P[n].lerpVectors(g[n],P[n],k);
  const m=P.sG.clone().add(P.sD).multiplyScalar(.5),d=P.sG.clone().sub(P.sD).setLength(l/2);P.sG.copy(m).add(d);P.sD.copy(m).sub(d);return P;
};
