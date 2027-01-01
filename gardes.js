// Les gardes de l'adversaire, pose entière du squelette, des pieds à la tête (d'après les images validées par Mehmet, 1er janvier 2027).
// Une garde = des angles et des positions ; les os gardent leur longueur, donc rien ne s'étire. Unité : une largeur d'épaules.
// Décrites pour un droitier : G est sa main gauche, devant. x : vers sa gauche, y : vers le haut, z : vers l'autre boxeur.
// hauteur : du bassin ; bassin, buste : tournés vers sa droite si négatif, en degrés ; penche : en avant ; main : poignet, depuis la tête ;
// coude, pointe : où ils regardent ; pied : [x, z] de la cheville ; talon : de combien il se lève.
export const POSES_GARDE={normale:{hauteur:-1.2,bassin:-38,buste:-38,penche:5,mainG:[.29,-.56,.62],mainD:[-.31,-.57,.3],coudeG:[.15,-1,.1],coudeD:[-.2,-1,.1],
  piedG:[.24,.5],piedD:[-.34,-.55],pointeG:-18,pointeD:-55,talonD:.08},
  renforcee:{hauteur:-1.26,bassin:-38,buste:-34,penche:11,mainG:[.285,-.34,.28],mainD:[-.27,-.33,.24],coudeG:[.1,-1,.12],coudeD:[-.12,-1,.12],
  piedG:[.24,.5],piedD:[-.34,-.55],pointeG:-18,pointeD:-55,talonD:.08},
  basse:{hauteur:-1.24,bassin:-38,buste:-36,penche:8,mainG:[.19,-.98,.38],mainD:[-.14,-.53,.2],coudeG:[.45,-1,-.1],coudeD:[-.3,-1,0],
  piedG:[.24,.5],piedD:[-.34,-.55],pointeG:-18,pointeD:-55,talonD:.08}};
// La garde du moment (règles du combat, duel.js) → la pose. « ouverte » garde l'animation de repos.
export const POSE_DE={haute:'renforcee',cotes:'normale',basse:'basse'};
const R=Math.PI/180,add=(a,b)=>a.map((x,i)=>x+b[i]),ech=(a,k)=>a.map(x=>x*k),sub=(a,b)=>add(a,ech(b,-1)),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),nor=a=>ech(a,1/Math.hypot(...a));
const tour=([x,y,z],deg)=>{const c=Math.cos(deg*R),s=Math.sin(deg*R);return[x*c+z*s,y,-x*s+z*c]};
const SOL=-3.4,LB=.59,LA=.57,LC=1.01,LT=1.08; // le sol ; longueurs : bras, avant-bras, cuisse, tibia
// le milieu d'un membre à deux os : bout visé, et côté vers lequel il plie
const plie=(a,b,l1,l2,vers)=>{let v=sub(b,a),l=Math.hypot(...v);if(l>(l1+l2)*.995){v=ech(v,(l1+l2)*.995/l);l=(l1+l2)*.995;b=add(a,v)}const u=ech(v,1/l),x=(l1*l1-l2*l2+l*l)/(2*l),h=Math.sqrt(Math.max(0,l1*l1-x*x));let n=sub(vers,ech(u,dot(vers,u)));return[add(add(a,ech(u,x)),ech(nor(n),h)),b]};
export const construire=g=>{const P={},y=g.buste;
  P.bassin=[0,g.hauteur,0];for(const[k,s]of[['G',1],['D',-1]])P['h'+k]=add(P.bassin,tour([s*.27,.05,0],g.bassin));
  const B=tour([0,Math.cos(g.penche*R)*1.2,Math.sin(g.penche*R)*1.2],g.axe??0);P.c=add(P.bassin,B);
  for(const[k,s]of[['G',1],['D',-1]])P['s'+k]=add(P.c,tour([s*.5,0,0],y));
  P.cou=add(P.c,[0,.15,.07]);P.tete=add(P.cou,[0,.17,.1]);P.crane=add(P.tete,[0,.19,.045]);
  for(const k of['G','D']){const[c,p]=plie(P['s'+k],add(P.tete,g['main'+k]),LB,LA,g['coude'+k]);P['c'+k]=c;P['p'+k]=p;P['m'+k]=add(p,ech(nor(sub(p,c)),.26));
    const a=[g['pied'+k][0],SOL+.17+(g['talon'+k]||0),g['pied'+k][1]],[ge]=plie(P['h'+k],a,LC,LT,tour([0,0,1],g['pointe'+k]));P['g'+k]=ge;P['a'+k]=a;P['o'+k]=add(a,tour([0,-.17-(g['talon'+k]||0),.36],g['pointe'+k]))}
return P};
// Passe d'une garde à l'autre en douceur. V : fabrique un point. maj rend la pose, ou null si cette garde n'en a pas.
export const creerGardes=V=>{const T=Object.fromEntries(Object.entries(POSES_GARDE).map(([k,g])=>[k,construire(g)])),W={};
  return{maj(dt,nom){const but=POSE_DE[nom];if(!but){for(const k in W)W[k]=0;return null}
    const somme=Object.values(W).reduce((a,b)=>a+b,0),q=somme<.5?1:1-Math.exp(-dt/.085);for(const k in T)W[k]=(W[k]||0)+((k===but?1:0)-(W[k]||0))*q;
    // les animations de l'adversaire ont le pied droit devant : la pose est retournée comme un miroir, x change de signe
    const P={};for(const n in T[but]){const p=V(0,0,0);for(const k in T)if(W[k]){p.x-=T[k][n][0]*W[k];p.y+=T[k][n][1]*W[k];p.z+=T[k][n][2]*W[k]}P[n]=p}return P}}};
