// Les postures de défense du personnage. Chacune décrit le buste et l'endroit où vont les deux poings ; le jeu passe de l'une à
// l'autre en douceur. Repère du personnage : x vers sa gauche, y vers le haut, z vers l'avant. Unité : une largeur d'épaules.
// buste : [penche de côté, monte ou descend, avance, tourne]. Poings : ancre (S épaules, T tête, C ventre, B bassin), décalage, puis coude.
const miroir=p=>({buste:[-p.buste[0],p.buste[1],p.buste[2],-p.buste[3]],G:m(p.D),D:m(p.G),fps:{G:n(p.fps.D),D:n(p.fps.G)}}),m=([a,o,c])=>[a,n(o),n(c)],n=([x,y,z])=>[-x,y,z];
const P={
  tete:{buste:[0,-.05,.04,0],G:['T',[.19,-.13,.4],[.25,-1,.2]],D:['T',[-.19,-.13,.4],[-.25,-1,.2]],fps:{G:[.43,-.27,1.02],D:[-.43,-.27,1.02]}},
  // le bras gauche enveloppe la tempe, l'autre main reste devant le menton
  teteG:{buste:[.1,-.12,.05,-.28],G:['T',[.33,.05,.12],[.55,-.45,.75]],D:['T',[-.05,-.2,.42],[-.35,-1,.15]],fps:{G:[.47,.02,.86],D:[-.24,-.3,1.02]}},
  // Les trois gardes du corps viennent de vraies poses filmées à deux caméras (ancre S : le milieu des épaules).
  // Ventre : les avant-bras l'un au-dessus de l'autre, coudes serrés sur les côtés, le buste se referme.
  corps:{buste:[0,-.24,.2,0],G:['S',[-.1,-.76,.5],[.3,-1,.12]],D:['S',[.06,-.5,.46],[-.3,-1,.2]],fps:{G:[.06,-.8,.92],D:[-.06,-.62,1]}},
  // Un côté : l'épaule tourne vers l'adversaire, le coude tombe sur les côtes, le poing reste à la joue.
  corpsG:{buste:[.2,-.26,.08,-.5],G:['S',[.2,-.14,.44],[.3,-1,-.12]],D:['S',[-.08,.02,.46],[-.35,-1,.35]],fps:{G:[.36,-.4,.84],D:[-.14,-.3,1]}},
  // bras relâchés : il se redresse et souffle, mais ne se protège plus
  relache:{buste:[0,.06,-.12,0],G:['B',[.55,-.02,.12],[.35,-.1,-1]],D:['B',[-.55,-.02,.12],[-.35,-.1,-1]],fps:{G:[.72,-1.15,.75],D:[-.72,-1.15,.75]}}
};
P.teteD=miroir(P.teteG);P.corpsD=miroir(P.corpsG);P.corpsD.buste[3]=.78; // de ce côté l'épaule part de plus loin, elle tourne donc davantage
export const NOMS_POSTURE=Object.keys(P);
const FACE=.33;
export function creerPostures(V){
  const W=Object.fromEntries(NOMS_POSTURE.map(k=>[k,k==='tete'?1:0]));let fort=1;
  return{
    // actif : 1 en garde, 0 pendant un coup (l'animation du coup décide alors de tout)
    avancer(dt,nom,actif){const q=1-Math.exp(-dt/.075);for(const k in W)W[k]+=((k===nom?1:0)-W[k])*q;fort+=(actif-fort)*(1-Math.exp(-dt/(actif?.09:.04)))},
    get force(){return fort},poids:W,
    fps(k){const o=V(0,0,0);for(const p in W)o.addScaledVector(V(...P[p].fps[k]),W[p]);return o},
    // Q : la pose à modifier ; plier : retrouve le coude
    appliquer(Q,L,plier,part=.9){
      const f=fort;if(f<.004)return;const b=[0,0,0,0];for(const p in W)for(let i=0;i<4;i++)b[i]+=P[p].buste[i]*W[p]*f;
      // Garde un peu plus de face que dans l'animation d'origine (18° mesurés sur le joueur, au lieu de 38°) : quand un coup part,
      // les épaules tournent alors d'environ 40°, comme dans le vrai geste, au lieu de 20°.
      b[3]+=Math.sign((Q.sG.x-Q.sD.x)*(Q.sG.z-Q.sD.z))*FACE*f;
      const B=Q.bassin.clone(),h=Q.c.y-B.y,cs=Math.cos(b[3]),sn=Math.sin(b[3]);
      for(const n in Q){const p=Q[n];if(!p||!p.isVector3||/^[gao][GD]$/.test(n))continue;if(n==='bassin'||/^h[GD]$/.test(n)){p.x-=b[0]*.18;p.y+=b[1]*.6;continue}
        const e=Math.max(0,Math.min(1.35,(p.y-B.y)/h)),x=p.x-B.x,z=p.z-B.z;p.x=B.x+x*cs+z*sn+b[0]*e;p.z=B.z-x*sn+z*cs+b[2]*e;p.y+=b[1]*(.6+.4*e)}
      const A={S:Q.c.clone(),T:Q.tete.clone().lerp(Q.crane,.45),C:Q.c.clone().lerp(Q.bassin,.55),B:Q.bassin.clone()};
      // le squelette peut être en miroir : c'est la position de l'épaule qui dit quelle est la main gauche du joueur
      const cote_={G:Q.sG.x>Q.sD.x?'G':'D',D:Q.sG.x>Q.sD.x?'D':'G'};
      for(const k of['G','D']){const but=V(0,0,0),cou=V(0,0,0);for(const p in W){const[a,o,c]=P[p][cote_[k]];but.addScaledVector(A[a].clone().add(V(...o)),W[p]);cou.addScaledVector(V(...c),W[p])}
        const d=but.sub(Q['p'+k]).multiplyScalar(part*f);Q['p'+k].add(d);if(Q['m'+k])Q['m'+k].add(d);
        const c0=Q['c'+k].clone().lerp(Q['s'+k].clone().add(cou),f);Q['c'+k]=plier(Q['s'+k],Q['p'+k],L[k][0],L[k][1],c0)}
    }
  };
}
