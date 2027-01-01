// Reconnaissance des coups. À chaque pic de vitesse d'une main, on regarde tout le mouvement autour (0,4 s avant,
// 0,13 s après) : élan, frappe et position des deux mains. Le modèle compare ce mouvement aux exemples appris.
// Repère : milieu des épaules, unité = largeur d'épaules, x > 0 vers l'intérieur, y > 0 vers le bas.
import {RESEAU} from './reseau.js?v=106.7';
export const TYPES=['direct-tete','direct-corps','crochet-tete','crochet-corps','uppercut'];
export const NOMS={'direct-tete':'Direct à la tête','direct-corps':'Direct au corps','crochet-tete':'Crochet à la tête','crochet-corps':'Crochet au corps',uppercut:'Uppercut','uppercut-corps':'Uppercut au corps',rien:'Aucun coup'};
// Une couleur par famille, la même dans tout le jeu : directs rouges, crochets orange, uppercuts jaunes. Au corps : le haut du cercle
// passe au bleu, pour dire « baisse-toi ». Le bleu seul est réservé aux futures esquives. [fond, texte]
export const BLEU_BAS='#1E7FE0';
export const COULEURS={'direct-tete':['#E5343B','#fff'],'direct-corps':['#E5343B','#fff'],'crochet-tete':['#FF8A1F','#1B2A41'],'crochet-corps':['#FF8A1F','#1B2A41'],uppercut:['#FFCB1F','#1B2A41'],'uppercut-corps':['#FFCB1F','#1B2A41']};
const borne=(v,a,b)=>Math.max(a,Math.min(b,v));
export const famille=t=>t.split('-')[0];
const R={vitesse:3,avant:.4,apres:.133,ecart:.2,delai:450,lambda:.1,gamma:1.2,marge:.1,points:9};
const lon=Math.hypot;
export const extraireVecteur=(h,ip,bras,meneur)=>{
  const s=bras==='G'?1:-1,m=bras==='G'?0:1,t0=h[ip].t/1000,v=[];let j=0;
  for(let n=0;n<R.points;n++){
    const t=(t0-R.avant+(R.avant+R.apres)*n/(R.points-1))*1000;while(j<h.length-2&&h[j+1].t<t)j++;
    const a=h[j],b=h[Math.min(j+1,h.length-1)],u=Math.max(0,Math.min(1,(t-a.t)/Math.max(1,b.t-a.t))),g=k=>a.q[k]+(b.q[k]-a.q[k])*u,o=m*4,p=(1-m)*4;
    v.push(s*g(o),g(o+1),.7*s*g(o+2),.7*g(o+3),.35*-s*g(p),.35*g(p+1));
  }
  v.push(Math.log(h[ip].v[m])*1.5,(bras===meneur?.5:-.5));return v;
};
// L'extension du bras qui frappe, aux 7 mêmes instants que les réseaux : épaule-poignet, coude-poignet, épaule-coude (en largeurs d'épaules),
// et la part tendue. Les réseaux actuels ne la lisent pas encore (passer ne prend que les entrées que le réseau connaît) : essayé le 31/12/2026 avec 7
// entraînements, le gain ne dépassait pas le hasard. Elle est prête pour le prochain entraînement, avec plus de séances.
export const extension=(h,ip,bras)=>{
  const m=bras==='G'?0:1,t0=h[ip].t/1000,z=[];let j=0;
  for(let n=0;n<7;n++){
    const t=(t0-R.avant+(R.avant+R.apres)*n/(R.points-1))*1000;while(j<h.length-2&&h[j+1].t<t)j++;
    const a=h[j],b=h[Math.min(j+1,h.length-1)],u=Math.max(0,Math.min(1,(t-a.t)/Math.max(1,b.t-a.t))),g=k=>a.q[k]+(b.q[k]-a.q[k])*u,o=m*4,e=8+m*2;
    const tout=lon(g(e)-g(o),g(e+1)-g(o+1)),avant=lon(g(o+2)-g(o),g(o+3)-g(o+1)),haut=lon(g(e)-g(o+2),g(e+1)-g(o+3));z.push(tout,avant,haut,tout/(avant+haut+.05));
  }
  return z.map(x=>Math.min(4,x));
};
// Écrit pour pouvoir être fait par petits morceaux (preparer) : d'un seul bloc, il figeait le premier geste du combat plus d'une seconde.
const entrainerPas=function*(ex,o=R){
  // Régression à noyau : une note par type de coup. Les types rares comptent autant que les fréquents.
  const n=ex.length,types=[...new Set(ex.map(e=>e.type))],d=ex[0].v.length,nb={};for(const e of ex)nb[e.type]=(nb[e.type]||0)+1;
  let va=0;for(let k=0;k<d;k++){let m=0,q=0;for(const e of ex){m+=e.v[k];q+=e.v[k]**2}va+=q/n-(m/n)**2}
  const g=o.gamma/va,K=Array.from({length:n},()=>new Float64Array(n));
  const no=(a,b)=>{let s=0;for(let i=0;i<d;i++)s+=(a[i]-b[i])**2;return Math.exp(-g*s)};
  for(let i=0;i<n;i++){yield;for(let j=0;j<=i;j++)K[i][j]=no(ex[i].v,ex[j].v);K[i][i]+=o.lambda*nb[ex[i].type]*types.length/n}
  for(let i=0;i<n;i++){yield;for(let j=0;j<=i;j++){let s=K[i][j];for(let k=0;k<j;k++)s-=K[i][k]*K[j][k];K[i][j]=i===j?Math.sqrt(Math.max(1e-9,s)):s/K[j][j]}}
  const al=[];for(const t of types){const y=new Float64Array(n);for(let i=0;i<n;i++){if(!(i&63))yield;let s=ex[i].type===t?1:0;for(let k=0;k<i;k++)s-=K[i][k]*y[k];y[i]=s/K[i][i]}for(let i=n-1;i>=0;i--){if(!(i&63))yield;let s=y[i];for(let k=i+1;k<n;k++)s-=K[k][i]*y[k];y[i]=s/K[i][i]}al.push(y)}
  return v=>{const r={};types.forEach(t=>r[t]=0);for(let i=0;i<n;i++){const k=no(v,ex[i].v);if(k>1e-6)types.forEach((t,c)=>r[t]+=al[c][i]*k)}return r};
};
const entrainer=(ex,o)=>{const g=entrainerPas(ex,o);let q;do q=g.next();while(!q.done);return q.value};
// apres : combien de temps on attend après le pic de vitesse avant de juger. En combat on juge presque tout de suite.
const COURT=v=>[...v.slice(0,42),...v.slice(54)];
// Un poignet qui saute : la caméra le perd (main cachée ou floue) et le pose ailleurs une seule image, puis il revient. Ce n'est pas un geste.
// On remet alors la main entre l'image d'avant et celle d'après. loin : distance du saut (largeurs d'épaules) ; retour : part de ce saut qui
// peut rester après ; vu : confiance de la caméra sous laquelle, deux images de suite, la main n'est pas vraiment vue ; large : durée la plus longue des trois images (ms), au-delà un vrai aller-retour est possible.
export const SAUT={vu:.3,loin:.35,retour:.35,large:150};
const sansSaut=h=>{
  const n=h.length;if(n<3)return;const a=h[n-3],b=h[n-2],c=h[n-1];if(c.t-a.t>SAUT.large)return;
  for(const k of[0,4]){const d=(X,Y)=>lon(X.q[k]-Y.q[k],X.q[k+1]-Y.q[k+1]),m=Math.min(d(a,b),d(b,c));if(m<SAUT.loin||d(a,c)>SAUT.retour*m)continue;
    const u=(b.t-a.t)/(c.t-a.t);for(let i=k;i<k+4;i++)b.q[i]=a.q[i]+(c.q[i]-a.q[i])*u;a.v=b.v=null}
};
const suivre=(surPic,apres=R.apres)=>{
  let h=[],larg=null;
  return{remise(){h=[];larg=null},image(t,P,asp){
    const A=P[11],B=P[12],l=lon((A.x-B.x)*asp,A.y-B.y);if(l<.02)return;const p=h[h.length-1];if(p&&t-p.t>450){h=[]}
    larg=larg==null?l:larg+(l-larg)*(1-Math.exp(-(p?t-p.t:33)/1000));const mx=(A.x+B.x)*asp/2,my=(A.y+B.y)/2,q=[];
    for(const[w,c]of[[15,13],[16,14]])q.push((P[w].x*asp-mx)/larg,(P[w].y-my)/larg,(P[c].x*asp-mx)/larg,(P[c].y-my)/larg);q.push((A.x*asp-mx)/larg,(A.y-my)/larg,(B.x*asp-mx)/larg,(B.y-my)/larg);
    h.push({t,q,v:null,vu:[0,0],sur:[P[15].v,P[16].v]});if(h.length>120)h.shift();sansSaut(h);const n=h.length;if(n<4)return;
    // vitesse sur 12 ms de chaque côté au moins, quelle que soit la cadence de la caméra
    // cadence réelle : un téléphone analyse parfois moins de 10 images par seconde. Tout ce qui suit s'y adapte.
    const pasMs=(h[n-1].t-h[Math.max(0,n-6)].t)/Math.min(5,n-1),lent=pasMs>55;
    for(let i=n-2;i>0&&!h[i].v;i--){let a=i-1,b=i+1;while(a>0&&h[i].t-h[a].t<12)a--;while(b<n-1&&h[b].t-h[i].t<12)b++;if(h[b].t-h[i].t<12)continue;const A=h[a],B_=h[b],dt=(B_.t-A.t)/1000;h[i].v=[0,1].map(k=>{const d=(X,Y)=>lon(Y.q[k*4]-X.q[k*4],Y.q[k*4+1]-X.q[k*4+1])/((Y.t-X.t)/1000);let v=lon(B_.q[k*4]-A.q[k*4],B_.q[k*4+1]-A.q[k*4+1])/dt;return lent?Math.max(v,d(h[i-1],h[i]),d(h[i],h[i+1])):v})}
    // un pic est confirmé quand la suite nécessaire est arrivée
    for(let i=lent?n-2:n-3;i>(lent?0:1)&&t-h[i].t<apres*1000+Math.max(90,pasMs*2.2);i--){if(t-h[i].t<apres*1000||!h[i].v)continue;
      for(const k of[0,1]){if(h[i].vu[k])continue;h[i].vu[k]=1;const v=h[i].v[k];if(v<R.vitesse||Math.max(h[i].sur[k],h[i+1].sur[k])<SAUT.vu)continue;let ok=true;for(let j=i-1;j>=0&&h[i].t-h[j].t<R.ecart*1000;j--)if(h[j].v&&h[j].v[k]>v)ok=false;for(let j=i+1;j<n-1;j++)if(h[j].v&&h[j].v[k]>=v)ok=false;if(ok)surPic(h,i,k?'D':'G',v)}}
  }};
};

const modeles=new WeakMap();
// Avec les Joy-Con, les mesures des capteurs (w) s'ajoutent à celles de la caméra (v), avec le poids qui marchait le mieux.
const joindre=(e,k)=>k&&e.w?[...e.v,...e.w.map(x=>x*k)]:e.v;
const exemplesCourts=p=>p.ex.map(e=>({type:e.type,v:COURT(e.v)}));
// Apprend le profil à l'avance, sans jamais bloquer l'image : quelques millisecondes à la fois. part() : la durée d'un morceau, en ms.
// Un nouveau profil remplace celui en cours.
let tourPrep=0;
export const preparer=async(p,part=()=>6)=>{
  const n=++tourPrep;if(!p||!p.ex||!p.ex.length)return false;let m=modeles.get(p);if(!m)modeles.set(p,m={});m.attend=true;
  for(const[k,l]of[['court',exemplesCourts],['v',p=>p.ex]]){
    if(m[k])continue;const g=entrainerPas(l(p));
    for(let q;!q||!q.done;){if(q)await new Promise(ok=>setTimeout(ok));if(n!==tourPrep)return false;const t=performance.now();do q=g.next();while(!q.done&&performance.now()-t<part());if(q.done)m[k]=q.value}
  }
  m.attend=false;return true;
};
// null : le profil est encore en préparation. Les réseaux jugent seuls en attendant.
const modele=(p,avecCapteur,vite=false)=>{
  let m=modeles.get(p);if(!m)modeles.set(p,m={});if(m.attend&&!m[vite?'court':'v'])return()=>null;
  if(vite){if(!m.court)m.court=entrainer(exemplesCourts(p));return x=>m.court(COURT(x.v))}
  const c=avecCapteur&&p.poids?'w':'v';
  if(!m[c])m[c]=entrainer(c==='v'?p.ex:p.ex.filter(e=>e.w).map(e=>({type:e.type,v:joindre(e,p.poids)})));
  return x=>m[c](c==='v'?x.v:joindre(x,p.poids));
};
// Vitesse de la main (droite, haut, avant) mesurée par la Joy-Con pendant le coup ; « avant » est ce que la caméra ne voit pas.
const RETARD=60;
const vecteurCapteur=(f,t0,bras)=>{if(!f||!f.pret)return null;const s=bras==='G'?1:-1,w=[];for(let n=0;n<R.points;n++){const v=f.vitesse(t0-RETARD+(-R.avant+(R.avant+R.apres)*n/(R.points-1))*1000);if(!v)return null;w.push(s*v[0],v[1],v[2])}return w};
// Distance parcourue par la main pendant le mouvement.
const ampleurDe=v=>{let m=0;for(let i=6;i<R.points*6;i+=6)m=Math.max(m,lon(v[i]-v[0],v[i+1]-v[1]));return m};

// Étendue : la plus grande distance entre deux positions de la main pendant le geste, en largeurs d'épaules.
const etendueDe=v=>{let m=0;for(let i=0;i<R.points*6;i+=6)for(let j=i+6;j<R.points*6;j+=6)m=Math.max(m,lon(v[i]-v[j],v[i+1]-v[j+1]));return m};

// La même chose pour l'autre main : quand les deux bougent autant, c'est la garde qui change, pas un coup.
const etendueAutre=v=>{let m=0;for(let i=4;i<R.points*6;i+=6)for(let j=i+6;j<R.points*6;j+=6)m=Math.max(m,lon(v[i]-v[j],v[i+1]-v[j+1])/.35);return m};

// Deux petits réseaux : le premier dit si c'est un coup, le second lequel. Ils lisent le trajet des deux mains jusqu'au pic de vitesse,
// ce qui permet de juger tout de suite.
export const FAMILLES=['direct','crochet','uppercut'],PERSO={W:null};
const passer=(R,e)=>{const H=R.b.length,D=R.m.length,h=[];for(let j=0;j<H;j++){let s=R.b[j];for(let i=0;i<D;i++)s+=R.a[j*D+i]*((e[i]??R.m[i])-R.m[i])/R.s[i];h.push(Math.tanh(s))}return{h,o:R.d.map((d,k)=>{let s=d;for(let j=0;j<H;j++)s+=R.c[k*H+j]*h[j];return s})}};
const cumul=l=>{const m=Math.max(...l);return m+Math.log(l.reduce((s,x)=>s+Math.exp(x-m),0))};
const entrees=v=>[...v.slice(0,42),v[54],Math.min(etendueDe(v),4),Math.min(etendueAutre(v),4),...(v.z||[])];
// ce que le second réseau retient d'un geste : h, ses neurones ; o, la note des trois familles. Sert à s'ajuster au joueur (adapte.js).
export const lireGeste=v=>{const{h,o}=passer(RESEAU.type,entrees(v));return{h:[...h,1],o:[cumul(o.slice(0,2)),cumul(o.slice(2,4)),o[4]]}};
export const corriger=(W,g)=>g.o.map((q,j)=>q+W[j].reduce((s,w,i)=>s+w*g.h[i],0));
// r : l'avis du profil appris en séance, s'il existe. Les deux avis réunis font mieux que chacun seul.
const nommer=(v,r)=>{
  const{h,o}=passer(RESEAU.type,entrees(v)),n=[...o];
  if(r)TYPES.forEach((t,j)=>{n[j]=o[j]-cumul(o)+8*(r[t]||0)});
  else if(PERSO.W){const g=[...h,1],k=PERSO.W.map(w=>w.reduce((s,q,i)=>s+q*g[i],0));[0,0,1,1,2].forEach((f,j)=>{n[j]+=k[f]})}
  const nom=TYPES[n.indexOf(Math.max(...n))];return[nom,Math.exp(Math.max(...n)-cumul(n)),{direct:n[1]-n[0],crochet:n[3]-n[2],uppercut:0}];
};
// certitude : 1 = sûr, 0 = coup probable, en dessous de -0,7 = plutôt un geste ordinaire
const certitude=v=>{const[a,b]=passer(RESEAU.coup,entrees(v)).o;return Math.min(1,.6*(b-a)-.7)};

export function creerCoups({profil=()=>null,sensibilite=()=>1,meneur=()=>'G',capteur=()=>null,vite=false,surCoup,surRejet=()=>{},surGeste=()=>{}}){
  let libre=null,der={G:-1e9,D:-1e9};
  const s=suivre((h,i,bras,pic)=>{
    const v=extraireVecteur(h,i,bras,meneur()),z=v.z=extension(h,i,bras),x={bras,g:[{t:h[i].t}],pic,v,z,w:vecteurCapteur(capteur(bras),h[i].t,bras),ampleur:ampleurDe(v),etendue:etendueDe(v),accompagne:etendueAutre(v)};
    if(libre){libre(x);return}
    const p=profil(),r=p&&p.ex&&p.ex.length?modele(p,!!x.w,vite)(x):null,[nom,clair,avis]=nommer(v,r),net=certitude(v);
    Object.assign(x,{scores:r,proche:nom,nomIA:nom,clair,avis,net});surGeste(x);
    const marge=R.marge+(sensibilite()-1)*.5;
    if(net<marge){x.raison=net>marge-.3?`pas assez net (${NOMS[nom].toLowerCase()} ?)`:'mouvement ordinaire';if(pic>6)surRejet(x);return}
    if(h[i].t-der[bras]<R.delai){x.raison='trop rapproché';surRejet(x);return}
    der[bras]=h[i].t;x.type=nom;x.sur=Math.round(Math.min(99,50+50*net));surCoup(x);
  },vite?.03:R.apres);
  return{ecouter:f=>{libre=f},remise(){s.remise();der={G:-1e9,D:-1e9}},image:(t,points,aspect=4/3)=>s.image(t,points,aspect)};
}

// Un geste, un coup. Un crochet a deux pics de vitesse (l'élan, puis la frappe) et un direct aussi (l'aller, puis le retour du bras) :
// sans Joy-Con, le même geste comptait souvent deux fois. Après un coup, la même main ne peut donc refrapper que si elle est d'abord
// revenue vers son point de départ, puis repartie. Au-delà de RETOUR ms, c'est de toute façon un nouveau geste.
const RETOUR=550;
// Tri des coups à la caméra (essai, atelier). neuf : avec une Joy-Con, une poussée ne sert qu'à un coup ; il en faut une nouvelle, sentie au
// moins ce temps après le coup d'avant, sinon le geste est peut-être le bras qui revient. force : à partir d'ici, c'est une poussée.
// doute : sans Joy-Con, un geste pris pour un coup au corps est souvent l'élan d'un autre coup ; il attend ce temps-là (ms).
// Mesuré en rejouant 172 coups demandés (tests/retour, dépôt privé). Attendre à chaque coup perdait des doublés de la même main.
// L'autre main : pendant une frappe, la main de garde bouge aussi et passait pour un coup. Un geste peu sûr (certitude sous net) attend donc
// lui aussi, et tombe si l'autre main a fait, à moins de avant/apres ms, un geste plus sûr (de ecart) et au moins aussi vif (part).
// Pendant autre ms après un coup, l'autre main ne compte que si son geste est franc (net au-dessus de sur) : souvent elle bouge sans frapper.
// Après un coup au corps, la main remonte en garde et passait pour un uppercut ou un crochet à la tête : pendant remonte ms, un geste de la
// même main vers le haut, moins vif que mou fois ce coup, n'en est que la fin.
export const TRI={neuf:200,force:2.2,doute:150,net:-.2,ecart:.3,part:.8,avant:250,apres:350,retour:550,serre:240,creux:.7,monte:.25,second:.3,passe:120,un:250,remonte:900,mou:.6,autre:700,sur:0};
// Direct parti d'une main basse : le poing monte et passait pour un uppercut. Mais un direct va vers le milieu, alors qu'un uppercut ou un
// crochet passe au moins un instant à l'extérieur de son épaule. Si le poing reste en dedans de ce seuil (en largeurs d'épaules, négatif =
// vers le milieu) pendant tout le geste (avant : ms gardées avant son départ), c'est un direct à la tête.
export const DEDANS={uppercut:-.2,'crochet-tete':-.2,avant:400};
// Le coup d'avant : un direct lancé doucement, surtout le jab qui ouvre un enchaînement, avance vers la caméra et se voit à peine ; le premier
// réseau le prend pour un geste ordinaire. Quand l'autre main frappe juste après (entre avant[0] et avant[1] ms), on le repêche si son nom est
// net (clair), si la main a peu balayé l'image (etendue) et si l'autre main ne bougeait pas (autre). ecart : le coup sûr part au moins ce temps après.
// tendu : et seulement si le bras s'est vraiment avancé (0 en garde, 1 bras tendu : le rond rouge de la vignette), entre etire[0] et etire[1] ms
// autour du geste. Sans ça, la main de garde qui se replace pendant une frappe de l'autre main passait pour un direct.
// milieu, revient : au milieu d'un enchaînement lent (gauche, DROITE, crochet), l'autre main vient de frapper et revient encore : elle a le droit de
// bouger davantage (revient) si son coup est parti entre milieu[0] et milieu[1] ms plus tôt. C'est là que le direct doux du milieu se perdait.
// Mesuré à la caméra seule sur 24 séances demandées : 11 des 13 coups inventés disparaissent, pour 1 vrai coup perdu sur 955.
export const AVANT={avant:[120,650],net:-1.7,pic:3,clair:.8,etendue:1.05,autre:.6,milieu:[150,1100],revient:1.6,ecart:[200,300],tendu:.42,etire:[-350,100]};
// Garde à une main pendant une attaque à la tête, en largeurs d'épaules : haut et trop, la hauteur du poing (négatif = au-dessus des épaules) ; monte, la
// hauteur dès laquelle on attend de voir ;
// cote, à quelle distance de son épaule il peut aller vers le milieu ; bouge, combien il peut encore bouger une fois arrivé.
export const TEMPE={haut:-.1,monte:.3,trop:-1.3,cote:-.35,bouge:.25};
// Une main qui change de place n'est pas un coup (remarque de Mehmet) : elle monte du bas jusqu'à la tête, ou redescend de la garde le long du corps.
// On la suit un instant : elle va tout droit à sa place et s'y arrête, alors qu'une frappe dépasse puis revient. Largeurs d'épaules, 0 = la ligne des
// épaules, positif = plus bas. bas : main basse, avant le geste ou à l'arrivée ; haut, trop, cote : arrivée en garde, pas au-dessus de la tête ;
// vif : un poing plus rapide (vitesse au pic) est une frappe, jugée sans attendre ; trajet : de combien elle s'est déplacée, au moins ; detour : ce que son chemin a de plus que la ligne droite, au plus ; bouge : arrêtée (sur 90 ms) ;
// chute : elle vient de descendre d'autant. attente, max : ms d'attente, cachées par « Fidèle à ton rythme » : au bout de max, c'est un coup.
// Mesuré sur son essai « une seule main levée » (1er janvier) : 2 coups inventés au lieu de 25. Sur 1 106 coups demandés : 12 justes de plus, 10 en trop de moins.
export const LEVE={vif:14,avant:500,bas:1.1,haut:.6,trop:-.65,cote:-1,trajet:1.2,detour:.6,bouge:.25,chute:.45,attente:150,max:250};
// Tête ou corps : une probabilité, la même règle pour tous les coups (106, demande de Mehmet). Chaque indice ajoute ou retire des points :
//   avis : ce que l'IA croit, corps (+) ou tête (-), limité à borne ;  bas, cote : de combien le joueur est baissé ou penché (defense.js) ;
//   haut : le plus haut où le poing est monté, 0 = la ligne des épaules, positif = plus bas. En largeurs d'épaules. base : le point de départ.
// La somme donne la probabilité « au corps » (x.corps, de 0 à 1) ; au-dessus de la moitié, le coup va au corps.
// Direct et crochet : poids appris sur ses 1 480 coups demandés, chacun ajouté une fois en version « baissé = corps », puis arrondis. L'uppercut
// au corps n'a aucun vrai exemple : poids choisis à la main pour suivre sa règle (debout : tête ; baissé ou penché : corps, sauf si le poing
// monte très haut), essayés sur ses uppercuts à la tête dont on écrase la montée. À réapprendre dès qu'il y aura des exemples.
// Logigramme : RECONNAISSANCE.md, dépôt privé. avant : ms regardées avant le pic de vitesse, pour l'uppercut.
export const CIBLE={avant:400,borne:3,direct:{base:-4.8,avis:1,bas:22,haut:2},crochet:{base:-4.4,avis:.2,bas:15,haut:6},uppercut:{base:-6.5,bas:20,cote:9,haut:5}};
export function creerRetour(){
  let L=null;const T={G:[],D:[]},der={G:null,D:null},corps={G:0,D:0};
  // Le trajet depuis le coup d'avant, en distance au point de départ : il doit redescendre (creux, part gardée du plus loin), puis remonter
  // (monte) jusqu'au geste jugé. Une main qui ne fait que revenir, ou qui finit d'avancer, est une suite.
  const suiteFine=x=>{
    const t0=der[x.bras],t=x.g[0].t;x.reparti=false;if(t0!=null&&corps[x.bras]&&t-t0<TRI.remonte&&!(x.type||x.proche).endsWith('corps')&&x.pic<corps[x.bras]*TRI.mou)return true;if(t0==null||t-t0>TRI.retour)return false;if(t-t0<TRI.serre)return true;
    const av=T[x.bras].filter(p=>p[0]>=t0-380&&p[0]<=t0),en=T[x.bras].filter(p=>p[0]>=t0-60&&p[0]<=t+40);if(av.length<2||en.length<4)return true;
    const f=av[av.length-1];let de=av[0],e=0;for(const q of av){const d=lon(q[1]-f[1],q[2]-f[2]);if(d>e){e=d;de=q}}
    let haut=0,bas=1,creux=0;const d=en.map(q=>lon(q[1]-de[1],q[2]-de[2])),fin=d[d.length-1];
    for(const v of d){haut=Math.max(haut,v);if(v/haut<bas){bas=v/haut;creux=v;}}
    return!(x.reparti=bas<=TRI.creux&&fin-creux>=TRI.monte*haut);
  };
  return{
    remise(){L=null;T.G=[];T.D=[];der.G=der.D=null},
    // points : ceux de l'image, à l'heure t. On garde le trajet de chaque main, en largeurs d'épaules.
    image(t,P,asp){
      const A=P[11],B=P[12],l=lon((A.x-B.x)*asp,A.y-B.y);if(l<.02)return;L=L==null?l:Math.max(l,L*.9985);
      for(const[k,i]of[['G',15],['D',16]]){T[k].push([t,(P[i].x-(A.x+B.x)/2)*asp/L,(P[i].y-(A.y+B.y)/2)/L,(P[i].x-P[i-4].x)*asp/l*Math.sign(P[i-4].x-P[27-i].x)]);while(t-T[k][0][0]>1400)T[k].shift()}
    },
    joue(x){der[x.bras]=x.debut??x.g[0].t;corps[x.bras]=(x.type||x.proche).endsWith('corps')?x.pic:0},
    // l'uppercut ou le crochet resté en dedans de son épaule devient un direct
    dedans(x){const t=x.type||x.proche,s=DEDANS[t];if(s==null||x.nomIA!==t)return;const l=T[x.bras].filter(p=>p[0]>=x.g[0].t-DEDANS.avant);if(l.length>=6&&Math.max(...l.map(p=>p[3]))<s)x.type=x.proche='direct-tete'},
    // La main monte à la tempe pour se protéger : le poing est au-dessus de l'épaule, resté de son côté. fin : il y est encore, sans repartir.
    tempe(x,fin=false){const o=T[x.bras],l=fin?o.filter(p=>p[0]>=o.at(-1)[0]-90):o.slice(-1);return l.length>0&&l.every(p=>p[2]<(fin?TEMPE.haut:TEMPE.monte)&&p[2]>TEMPE.trop&&p[3]>TEMPE.cote)&&(!fin||lon(l.at(-1)[1]-l[0][1],l.at(-1)[2]-l[0][2])<TEMPE.bouge)},
    // La main change-t-elle de place ? 'monte', 'descend' ou null.
    passage(x){
      const t0=x.g[0].t,o=T[x.bras];if(!o.length||x.pic>LEVE.vif)return null;const z=o[o.length-1],av=o.filter(p=>p[0]>=t0-LEVE.avant&&p[0]<=t0);
      if(z[2]-Math.min(...o.filter(p=>p[0]>=z[0]-180).map(p=>p[2]))>LEVE.chute)return !(x.type||x.proche).endsWith('corps')&&av.some(p=>p[2]<LEVE.haut)?'descend':null;
      return z[3]>LEVE.cote&&av.some(p=>p[2]>LEVE.bas)?'monte':null},
    // Où en est-elle ? true : arrivée, ce n'est pas un coup ; null : encore en route ; false : autre chose, donc un coup.
    arrivee(x,sens){
      const o=T[x.bras].filter(p=>p[0]>=x.g[0].t-250);if(o.length<4)return false;const d=o[0],z=o[o.length-1],l=o.filter(p=>p[0]>=z[0]-90),net=lon(z[1]-d[1],z[2]-d[2]);
      let n=0;for(let i=1;i<o.length;i++)n+=lon(o[i][1]-o[i-1][1],o[i][2]-o[i-1][2]);
      if(n-net>LEVE.detour||sens==='descend'&&(x.type||x.proche).endsWith('corps'))return false;if(sens==='descend')return z[2]>LEVE.bas&&net>LEVE.trajet||null;
      if(o.some(p=>p[2]<LEVE.trop)||z[3]<LEVE.cote)return false;return net>LEVE.trajet&&l.every(p=>p[2]<LEVE.haut)&&lon(z[1]-l[0][1],z[2]-l[0][2])<LEVE.bouge||null},
    // Tête ou corps ? Une probabilité (CIBLE), à redemander à chaque image tant que le coup attend. posture : {bas, cote}, voir defense.js.
    // C'est la position au moment du geste qui compte, même si le coup est jugé un instant plus tard.
    cible(x,maintenant){
      const posture=x.place??=maintenant;
      const f=famille(x.type||x.proche),C=CIBLE[f],t0=x.g[0].t,l=T[x.bras].filter(p=>p[0]>=t0-(f==='uppercut'?CIBLE.avant:20)).map(p=>p[2]);if(!C||!l.length)return;
      const fond=Math.max(...l),haut=Math.min(...(f==='uppercut'?l.slice(l.indexOf(fond)):l)),m={avis:borne(x.avis?x.avis[f]:0,-CIBLE.borne,CIBLE.borne),bas:borne(posture.bas,0,1.2),cote:borne(posture.cote,0,1.2),haut,fond};
      let s=C.base;for(const k in m)s+=(C[k]||0)*m[k];x.corps=1/(1+Math.exp(-s));x.mesures=m;const c=x.corps>.5;x.type=x.proche=f==='uppercut'?c?'uppercut-corps':'uppercut':f+(c?'-corps':'-tete')},
    // poussee(t) : la plus forte poussée sentie depuis t. Vrai si rien de neuf n'a été senti depuis le dernier coup de cette main.
    memePoussee:(bras,poussee)=>der[bras]!=null&&!(poussee(der[bras]+TRI.neuf)>=TRI.force),
    // vrai si ce geste n'est que la suite du coup précédent de la même main
    // fin : le tri de l'atelier regarde plus finement si la main est revenue puis repartie, pour laisser passer un vrai doublé rapide
    suite(x,fin=false){
      if(fin)return suiteFine(x);
      const t0=der[x.bras],t=x.g[0].t;if(t0==null||t-t0>RETOUR)return false;if(t<=t0)return true;
      const av=T[x.bras].filter(p=>p[0]>=t0-380&&p[0]<=t0),en=T[x.bras].filter(p=>p[0]>=t0-60&&p[0]<=t);if(av.length<2||en.length<3)return true;
      // le départ : le point le plus éloigné de là où était la main au moment du coup
      const f=av[av.length-1];let de=av[0],e=0;for(const q of av){const d=lon(q[1]-f[1],q[2]-f[2]);if(d>e){e=d;de=q}}
      const d=en.map(q=>lon(q[1]-de[1],q[2]-de[2])),loin=d.indexOf(Math.max(...d));let pres=loin;for(let i=loin;i<d.length;i++)if(d[i]<d[pres])pres=i;
      return d[pres]>d[loin]*.5||pres===d.length-1;
    }
  };
}

// Les gestes douteux, mis de côté un court instant. Si la vraie frappe est vue entre-temps, elle est jouée, et le geste gardé tombe comme
// une suite du même geste (voir creerRetour). jouer(x, reste) est appelé une fois le délai passé.
export function creerAttente(){
  let file=[],vus=[],tard={G:-1e9,D:-1e9},joues={G:-1e9,D:-1e9};
  const suit=x=>vus.some(o=>o.bras!==x.bras&&o.g[0].t>x.g[0].t-TRI.avant&&o.g[0].t<x.g[0].t+TRI.apres&&o.net>=x.net+TRI.ecart&&o.pic>=x.pic*TRI.part);
  return{
    remise(){file=[];vus=[];tard.G=tard.D=joues.G=joues.D=-1e9},
    // un coup vient de partir
    parti(x){joues[x.bras]=Math.max(joues[x.bras],x.g[0].t)},
    // x va partir : le direct discret de l'autre main, juste avant, qui n'a pas été joué. avance(main, de, a) : sa plus grande avancée, ou null
    faible(x,avance=()=>null){const t=x.debut??x.g[0].t,A=AVANT;return vus.filter(o=>{const u=o.g[0].t;return o.bras!==x.bras&&t-u>A.avant[0]&&t-u<A.avant[1]&&u-joues[o.bras]>450&&o.proche==='direct-tete'&&o.net>A.net&&o.pic>=A.pic&&o.clair>A.clair&&o.etendue<A.etendue&&o.accompagne<(u-joues[x.bras]>A.milieu[0]&&u-joues[x.bras]<A.milieu[1]?A.revient:A.autre)&&(avance(o.bras,u+A.etire[0],u+A.etire[1])??1)>=A.tendu}).sort((a,b)=>b.net-a.net)[0]},
    // un coup gardé vient seulement d'être joué : le coup suivant, de l'autre main, attend qu'il ait eu le temps de toucher au lieu d'être refusé
    joue(bras,now){tard[bras]=now},
    // de même, le coup sûr qui suit un direct repêché garde son tour, même si un autre pic du même geste arrive entre-temps
    libreA:x=>Math.max(tard[x.bras==='G'?'D':'G']+TRI.passe,...file.filter(q=>q.x.apres&&q.x.bras===x.bras).map(q=>q.fin)),
    // chaque geste vu, des deux mains, joué ou non
    voir(x){vus.push(x);while(x.g[0].t-vus[0].g[0].t>1500)vus.shift()},
    douteux:(x,second=false)=>(x.type||x.proche).endsWith('corps')||x.nomIA?.endsWith('corps')||!second&&x.net<TRI.net,
    // vrai si ce geste ne fait qu'accompagner la frappe de l'autre main
    accompagne:x=>x.net<TRI.net&&suit(x),
    ranger(x,now,reste,fin=now+TRI.doute){
      // deux pics du même coup : le plus vif donne le nom, le premier donne l'heure, sinon le coup suivant paraît trop rapproché
      const q=file.find(q=>q.x.bras===x.bras),t=x.g[0].t,meme=q&&t-(q.x.debut??q.x.g[0].t)<TRI.un;if(file.some(q=>q.x.bras===x.bras&&x.pic<q.x.pic*.97))return;file=file.filter(q=>q.x.bras!==x.bras);if(meme){x.debut=q.x.debut??q.x.g[0].t;if(q.x.apres)x.apres=true;}file.push({x,fin,vu:meme?q.vu:now,reste});file.sort((a,b)=>a.fin-b.fin)},
    servir(now,jouer){while(file.length&&file[0].fin<=now){const q=file.shift();q.x.tard=(now-q.vu)/1000;jouer(q.x,q.reste,q.x.net<TRI.net&&suit(q.x))}},
    // pas encore : x reste gardé jusqu'à fin
    encore(x,reste,now,fin){if(!file.some(q=>q.x.bras===x.bras)){file.push({x,fin,vu:now-x.tard*1000,reste});file.sort((a,b)=>a.fin-b.fin)}},
    // un geste gardé dont on n'a plus besoin de douter part sans attendre la fin (pas avant tot)
    hater(clair,now){for(const q of file)if(q.reste.tot!=null&&clair(q.x))q.fin=Math.min(q.fin,Math.max(now,q.reste.tot));file.sort((a,b)=>a.fin-b.fin)},
    get nombre(){return file.length}
  };
}

// Un exemple = un mouvement résumé en nombres, prêt à être enregistré.
export const exemple=(s,type)=>({type,pic:+s.pic.toFixed(1),v:s.v.map(n=>+n.toFixed(2)),...(s.w?{w:s.w.map(n=>+n.toFixed(2))}:{})});

// Chaque coup est jugé par un moteur qui ne l'a pas appris, avec trois partages différents. Un petit écart peut venir du
// hasard : les capteurs ne servent que s'ils font gagner au moins 3 coups et 6 % des coups.
const mesurerApport=ex=>{
  const n=ex.filter(e=>e.type!=='rien').length,juste=poids=>{
    let bons=0,trop=0;const T=3;
    for(let tour=0;tour<T;tour++){const lot=i=>(i*[1,7,13][tour]+(i/5|0)*tour)%5;
      for(let k=0;k<5;k++){const m=entrainer(ex.filter((_,i)=>lot(i)!==k).map(e=>({type:e.type,v:joindre(e,poids)})));ex.forEach((e,i)=>{if(lot(i)!==k)return;const r=m(joindre(e,poids)),t=Object.entries(r).sort((a,b)=>b[1]-a[1])[0][0];if(e.type==='rien')trop+=t!=='rien';else bons+=t===e.type})}}
    return{bons:Math.round(bons/T),trop:Math.round(trop/T),note:(bons-trop*.5)/T}};
  const sans=juste(0);let poids=0,avec=sans;for(const k of[.15,.3,.6]){const j=juste(k);if(j.note>avec.note){avec=j;poids=k}}
  if(avec.note<sans.note+Math.max(3,n*.06)){poids=0;avec=sans}
  return{poids,n,sans:[sans.bons,sans.trop],avec:[avec.bons,avec.trop]};
};
export function fabriquer(ex){
  const vrais=ex.filter(e=>e.type!=='rien'),autres=ex.filter(e=>e.type==='rien').sort((a,b)=>b.pic-a.pic).slice(0,600),confus={};let bons=0;
  vrais.forEach((a,i)=>{let d=1e9,t=null;vrais.forEach((b,j)=>{if(i===j)return;let s=0;for(let k=0;k<a.v.length;k++)s+=(a.v[k]-b.v[k])**2;if(s<d){d=s;t=b.type}});if(t===a.type)bons++;else if(t)confus[a.type]=t});
  const tous=[...vrais,...autres],profil={ex:tous};
  // Les Joy-Con aident-elles vraiment ? On le mesure : chaque coup est jugé par un moteur qui ne l'a pas appris.
  const comp=vrais.filter(e=>e.w).length>=vrais.length*.8&&vrais.length>=15?mesurerApport(tous.filter(e=>e.w)):null;
  if(comp){profil.poids=comp.poids;profil.apport=comp}
  return{profil,bons,total:vrais.length,confus,apport:profil.apport};
}

// Pastille complète d'un coup, fond compris. Direct : une flèche en perspective qui part vers l'avant. Crochet : une flèche qui vient
// du côté et tourne vers l'intérieur. Uppercut : une flèche qui part du bas, du côté de la main, et monte. bras : G ou D.
export const symbole=(x,X,Y,r,type,bras)=>{
  const[f]=COULEURS[type],s=bras==='D'?-1:1,P=(a,b)=>[X+s*a*r,Y+b*r],fam=famille(type);
  x.save();
  if(type.endsWith('corps')){const g=x.createLinearGradient(X,Y-r,X,Y+r);g.addColorStop(0,BLEU_BAS);g.addColorStop(.3,BLEU_BAS);g.addColorStop(.62,f);g.addColorStop(1,f);x.fillStyle=g}else x.fillStyle=f;
  x.beginPath();x.arc(X,Y,r,0,7);x.fill();
  x.lineJoin=x.lineCap='round';const trait=(l,c)=>{x.lineWidth=r*l;x.strokeStyle=c},poly=l=>{x.beginPath();l.forEach((p,i)=>x[i?'lineTo':'moveTo'](...P(...p)));x.closePath()},OMBRE='rgba(27,42,65,.55)';
  if(fam==='direct'){
    // couchée au sol : large près de nous, étroite au loin, avec une épaisseur
    const F=[[-.34,.64],[.34,.64],[.13,.02],[.54,.02],[0,-.6],[-.54,.02],[-.13,.02]];
    x.fillStyle=OMBRE;poly(F.map(([a,b])=>[a,b+.12]));x.fill();
    const g=x.createLinearGradient(X,Y+r*.66,X,Y-r*.6);g.addColorStop(0,'#fff');g.addColorStop(1,'#FFE3E0');x.fillStyle=g;trait(.05,'#fff');poly(F);x.fill();x.stroke();
  }else{
    const chemin=fam==='uppercut'?()=>{x.beginPath();x.moveTo(...P(-.52,.42));x.quadraticCurveTo(...P(.12,.62),...P(.12,-.08))}:()=>{x.beginPath();x.moveTo(...P(-.42,.56));x.bezierCurveTo(...P(-.74,.02),...P(-.42,-.3),...P(.12,-.2))};
    const tete=fam==='uppercut'?[[.12,-.7],[-.3,-.1],[.54,-.1]]:[[.72,-.12],[.1,-.6],[.04,.24]];
    const SOMBRE='#4A3A2A';x.lineCap='butt';trait(.42,SOMBRE);chemin();x.stroke();trait(.17,SOMBRE);poly(tete);x.stroke();trait(.28,'#fff');chemin();x.stroke();x.fillStyle='#fff';trait(.05,'#fff');poly(tete);x.fill();x.stroke();
  }
  x.restore();
};
