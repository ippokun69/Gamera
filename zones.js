// Zones de contact (hitbox). Le gant suit un vrai chemin en 3D ; le premier obstacle rencontré décide : un gant ou un avant-bras
// bloque, la tête et le corps encaissent. Aucune triche : si l'adversaire bouge ses mains, le résultat change.
// Repère : le joueur est au centre et regarde vers z ; sa main gauche est du côté des x positifs.
export const GANT=.24,BRAS_MAX=1.17,FENTE=1;
// Chaque coup a sa distance : le direct va loin, le crochet se donne à mi-distance, l'uppercut de près.
export const ALLONGE={direct:1.3,crochet:1.25,uppercut:1.1};
// Trop près, le bras n'a plus la place de se tendre : le direct perd le plus, le crochet un peu, l'uppercut est fait pour ça.
const PLACE={direct:[1.98,.5,2.42],crochet:[1.98,.8,2.2],uppercut:[1.98,1,2]};
export const place=(type,dist)=>{const[a,m,b]=PLACE[type.split('-')[0]];return Math.max(m,Math.min(1,m+(1-m)*(dist-a)/(b-a)))};
const moins=(a,b)=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z}),plus=(a,b,k=1)=>({x:a.x+b.x*k,y:a.y+b.y*k,z:a.z+b.z*k}),lon=v=>Math.hypot(v.x,v.y,v.z),mix=(a,b,u)=>({x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u,z:a.z+(b.z-a.z)*u});
// Point le plus proche sur un segment
const proche=(p,a,b)=>{const d=moins(b,a),l=d.x*d.x+d.y*d.y+d.z*d.z;return l<1e-6?a:mix(a,b,Math.max(0,Math.min(1,((p.x-a.x)*d.x+(p.y-a.y)*d.y+(p.z-a.z)*d.z)/l)))};
// Les zones de l'adversaire, à partir de ses articulations dans le repère du joueur
export const zonesDe=P=>{
  const tete=mix(P.tete,P.crane,.45),bas=mix(P.c,P.bassin,.95),haut=mix(P.c,P.bassin,.2),ventre=mix(P.c,P.bassin,.55),Z=[{nom:'tete',a:tete,b:tete,r:.33},{nom:'corps',a:haut,b:bas,r:.4}];
  for(const k of['G','D']){const m=moins(P['p'+k],P['c'+k]),l=lon(m)||1,bout=plus(P['p'+k],m,.14/l);Z.push({nom:'garde',a:bout,b:bout,r:.22},{nom:'garde',a:mix(P['c'+k],P['p'+k],.35),b:P['p'+k],r:.11})}
  return{Z,tete,corps:ventre};
};
// Où arrive le gant pour ce coup, et par où il passe
export const trajet=(zones,type,S,cote)=>{
  const s=cote<0?1:-1,T=type.endsWith('corps')?zones.corps:zones.tete,r=(type.endsWith('corps')?.4:.33)+GANT*.75;
  if(type.startsWith('direct')){const d=moins(S,T),l=lon(d);return{fin:plus(T,d,r/l),passage:null,T}}
  // il vise les flancs, du côté de la main qui frappe
  if(type==='uppercut-corps')return{fin:plus(T,{x:s*r*.42,y:-r*.3,z:-r*.75}),passage:plus(T,{x:s*(r*.42+.12),y:-.6,z:-1.05}),T};
  if(type==='uppercut')return{fin:plus(T,{x:s*.05,y:-r*.72,z:-r*.6}),passage:plus(T,{x:s*.1,y:-1.1,z:-1.12}),T};
  return{fin:plus(T,{x:s*r*.8,y:0,z:-r*.55}),passage:plus(T,{x:s*(r+.38),y:-.05,z:-.95}),T};
};
export const surChemin=(A,j,u)=>j.passage?mix(mix(A,j.passage,u),mix(j.passage,j.fin,u),u):mix(A,j.fin,u);
// Le coup touche-t-il ? A : départ du gant, S : épaule. fente : le pas en avant nécessaire pour arriver jusque-là.
export function contact(zones,type,S0,A,cote){
  // le buste tourne avec le coup : l'épaule qui frappe passe devant
  const S={x:S0.x*.75,y:S0.y,z:Math.max(S0.z,.2)+.08};
  const j=trajet(zones,type,S,cote),besoin=lon(moins(j.fin,S))-BRAS_MAX,fente=Math.max(0,besoin),max=ALLONGE[type.split('-')[0]]||FENTE;
  if(fente>max){const p=surChemin(A,j,.75);return{quoi:'loin',fente:max,j,point:p,gant:p,u:.75}}
  const Af=plus(A,{x:0,y:0,z:fente});
  for(let i=1;i<=24;i++){const u=i/24,p=surChemin(Af,j,u);
    for(const z of zones.Z){const q=proche(p,z.a,z.b),d=lon(moins(p,q));if(z.nom==='garde'&&d<z.r+GANT*.8)return{quoi:'garde',fente,j,point:mix(q,p,.5),gant:j.passage?mix(p,j.fin,.45):p,u};if(z.nom!=='garde'&&d<z.r+GANT*.78)return{quoi:z.nom,fente,j,point:mix(q,p,.5),gant:p,u}}}
  return{quoi:type.endsWith('corps')?'corps':'tete',fente,j,point:j.fin,gant:j.fin,u:1};
}
// Les gardes de l'adversaire : position des poignets par rapport à la tête ou au buste (x : vers l'extérieur, z : vers l'avant).
// coude : où il pointe depuis l'épaule. buste : [monte ou descend, avance] : la silhouette entière dit ce qui est couvert et ce qui est offert.
export const GARDES={
  haute:{de:'tete',x:.15,y:0,z:.38,coude:[.7,-.22,.5],buste:[.05,-.03]},      // droit, gants collés devant le visage : directs et crochets à la tête bloqués ; l'uppercut et le ventre passent
  cotes:{de:'tete',x:.56,y:-.04,z:.1,coude:[1,-.35,-.2],buste:[-.14,.04]},   // tassé, gants aux tempes, visage visible au milieu : seuls les crochets à la tête sont bloqués
  basse:{de:'corps',x:.24,y:.06,z:.62,coude:[.9,-.6,.1],buste:[-.2,0]},      // ramassé, gants devant le ventre : le corps est bloqué, la tête est libre
  ouverte:{de:'corps',x:.66,y:-.62,z:.22,coude:[.35,-.8,.1],buste:[.02,-.16]}  // en arrière, les bras tombent : tout passe
};
