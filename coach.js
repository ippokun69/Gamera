// Le coach du mode rythme : il est en face, comme dans un miroir, et joue les vraies animations pour que son poing arrive
// au moment exact où le cercle touche la ligne. Il suit la musique, jamais le joueur.
// Moment de l'impact dans chaque animation, en secondes.
export const IMPACT={'direct-g':.25,'direct-d':.36,'crochet-g':.43,'crochet-d':.44,'uppercut-g':.42,'uppercut-d':.45,'direct-g-corps':.26,'direct-d-corps':.37,'crochet-g-corps':.43,'crochet-d-corps':.44,
  ...Object.fromEntries(['direct-g','direct-d','crochet-g','crochet-d','uppercut-g','uppercut-d','direct-g-corps','direct-d-corps','crochet-g-corps','crochet-d-corps'].flatMap(k=>[['moi-'+k,.5],['ancien-'+k,.5]]))};
const FONDU=.13,doux=u=>u<=0?0:u>=1?1:u*u*(3-2*u);
// lecteur : une instance de creerLecteur ; anims : type → [animation main gauche, animation main droite]
export function creerCoach(lecteur,anims){
  let liste=null,coups=[];
  const lire=(id,t)=>{if(lecteur.clip.id!==id)lecteur.choisir(id);lecteur.t=id==='garde'?t%lecteur.duree:Math.max(0,Math.min(lecteur.duree-.04,t));return lecteur.pose()};
  const preparer=(B,mesure,gaucher)=>{
    liste=B.liste;
    // pendant l'introduction, il montre le premier enchaînement : la mesure 3 est jouée une mesure plus tôt
    const demo=liste.filter(n=>n.t<mesure*3-.01).map(n=>({...n,t:n.t-mesure}));
    coups=[...demo,...liste].map(n=>{const id=anims[n.type][(n.cote<0)!==gaucher?0:1];return{t:n.t,cote:n.cote,type:n.type,id,impact:IMPACT[id]||.4}});
    coups.forEach((x,i)=>{const p=coups[i-1];x.debut=Math.max(x.t-x.impact,p?p.t+.07:-1);x.vite=x.impact/(x.t-x.debut);lecteur.choisir(x.id);x.fin=x.t+lecteur.duree-x.impact});
  };
  const poseCoup=(x,t)=>lire(x.id,t<x.t?(t-x.debut)*x.vite:x.impact+t-x.t);
  return{
    // Pose du coach à l'instant t de la musique, et le coup qu'il est en train de donner
    pose(B,mesure,gaucher){
      if(B.liste!==liste)preparer(B,mesure,gaucher);lecteur.miroir=gaucher;
      const t=B.t;let i=-1;for(let k=0;k<coups.length&&coups[k].debut<=t;k++)i=k;
      const P=lire('garde',t);let actif=null;
      // le coup d'avant finit pendant que le suivant commence
      for(const x of[coups[i-2],coups[i-1],coups[i]]){
        if(!x||t>=x.fin)continue;const w=doux((t-x.debut)/Math.min(FONDU,(x.t-x.debut)*.7))*doux((x.fin-t)/.18);if(w<=0)continue;
        const Q=poseCoup(x,t);for(const n in P)P[n].lerp(Q[n],w);if(t<x.t+.22)actif=x;
      }
      return{P,actif};
    }
  };
}
