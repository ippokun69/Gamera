// Le personnage du joueur en combat. Il ne recopie plus les mesures de la caméra, qui tremblent : il joue de vraies animations de
// boxe, avec les hanches, les jambes et les épaules. Le joueur les dirige : son buste, sa tête et sa garde s'ajoutent à
// l'animation, et chacun de ses coups lance le bon mouvement, corrigé pour que le gant arrive au point de contact.
import {IMPACT} from './coach.js?v=103';
import {creerPostures} from './postures.js?v=103';
import {doser,lireMix} from './dosage.js?v=103';
export {IMPACT};
// Où va le corps pour chaque esquive (la gauche du joueur est du côté des x positifs)
const ESQUIVE={gauche:[.62,-.24,.12],droite:[-.62,-.24,.12],bas:[0,-.78,.16],recul:[0,-.06,-.62]};
const lisse=u=>u<=0?0:u>=1?1:u*u*(3-2*u),borne=(v,a,b)=>Math.max(a,Math.min(b,v)),VITE=1.12;
const HAUT=['c','cou','tete','crane','sG','sD','cG','cD','pG','pD','mG','mD'],BAS=['bassin','hG','hD'];
// V : fabrique un point ; plier : trouve le coude ou le genou ; pencher : posture de boxeur ; anims : type → [main gauche, main droite]
export function creerActeur({V,lecteur,anims,plier,pencher}){
  let mix=0,tg=0,coup=null,hes=null,der=null,photo=null,fu=1,fd=.1,N=null,age=0,av=null,main={G:0,D:0},demi={G:9,D:9},bas=0,suit={G:0,D:0},haut={G:0,D:0},trk=V(0,0,0),trB=V(0,0,0),esq=[0,0,0],esqBut=null,esqT=0;const poses=creerPostures(V);
  const lire=(id,t,g)=>{lecteur.miroir=!g;lecteur.mix=mix;if(lecteur.clip.id!==id)lecteur.choisir(id);lecteur.t=id==='garde'?t%lecteur.duree:borne(t,0,lecteur.duree-.02);return pencher(lecteur.pose())};
  const copie=P=>{const o={};for(const n in P)if(P[n].clone)o[n]=P[n].clone();return o};
  const fondre=d=>{if(der){photo=copie(der);fu=0;fd=d}};
  const limite=(v,m)=>{const l=v.length();return l>m?v.multiplyScalar(m/l):v};
  const coude=(P,k,l1,l2)=>{P['c'+k]=plier(P['s'+k],P['p'+k],l1,l2,P['c'+k])};
  // le temps d'élan montré avant l'impact
  const pre=id=>/direct/.test(id)?.15:.21;
  // la pose du doute : la moyenne des coups possibles, au même moment de leur élan. Elle avance vite puis retient, sans jamais frapper.
  const douter=(dt,g,moi)=>{
    if(!hes.doux)hes.u=.62*(1-Math.exp(-hes.t/.11));const q=1-Math.exp(-dt/.06);let S=null,s=0;
    for(const type of new Set([...Object.keys(hes.poids),...Object.keys(hes.but)])){const w=hes.poids[type]=(hes.poids[type]||0)+((hes.but[type]||0)-(hes.poids[type]||0))*q;if(w<.02)continue;
      const id=moi.choisir(type,hes.cote,g),P=lire(id,IMPACT[id]-pre(id)*(1-hes.u),g);s+=w;if(!S)S=copie(P);else for(const n in S)if(P[n])S[n].lerp(P[n],w/s)}
    const G=lire('garde',tg,g);const w=hes.w=hes.doux||hes.w!=null?lisse(hes.u/.34):1;// près de zéro, c'est la garde : pas de saut au départ ni au retour
    if(S)for(const n in S)if(G[n])G[n].lerp(S[n],w);return G;
  };
  // limite souple : v près de zéro, jamais plus que m
  const mou=(v,m)=>m*Math.tanh(v/m),reste=(v,deja)=>v*deja<=0?v:Math.abs(v)>Math.abs(deja)?v-deja:0;
  // Un corps crédible, quoi qu'il s'ajoute : les genoux ne plient pas plus bas que l'accroupi, le buste garde sa longueur et ne se
  // penche pas trop, et il ne traverse pas l'adversaire. poing : la main qui frappe, elle reste où elle est.
  const tenir=(P,l0,sol,dist,poing)=>{
    const bouger=(l,v)=>{for(const n of l)if(P[n]&&!(poing&&(n==='p'+poing||n==='m'+poing)))P[n].add(v)};
    const bas=sol-.6-P.bassin.y;if(bas>0)bouger([...HAUT,...BAS],V(0,bas,0));
    const d=P.c.clone().sub(P.bassin),h=Math.hypot(d.x,d.z),a=Math.atan2(h,Math.max(.05,d.y)),A=a<.5?a:.5+.35*Math.tanh((a-.5)/.35),k=h>1e-4?Math.sin(A)*l0/h:0,v=V(d.x*k,Math.cos(A)*l0,d.z*k).sub(d);bouger(HAUT,v);
    if(dist){const x=Math.max(P.c.z-(dist-1.02),Math.max(P.tete.z,P.cou.z)-(dist-.86));if(x>0){const r=V(0,0,-x);bouger(HAUT,r);bouger(BAS,r.multiplyScalar(.8))}}
  };
  return{
    // tendu : à quel point chaque bras du joueur est allongé (0 en garde, 1 tendu) et la hauteur de sa main
    tendu:null,las:0,dist:0,get garde(){return der},
    // r : le contact calculé par zones.js ; vol : temps avant l'impact
    // la Joy-Con sent un départ : le poing file à mi-chemin, sans attendre l'image
    partir(cote){demi[cote<0?'D':'G']=0},
    // L'hésitation : la Joy-Con sent une frappe, mais l'image ne sait pas encore laquelle. Le personnage lance un départ commun, à
    // mi-chemin entre les coups possibles, et le vrai coup reprend de là dès qu'il est connu. poids : {type: part}, la somme fait 1.
    hesiter(cote,poids,gaucher){
      const k=cote<0?'D':'G';if(coup&&coup.t<coup.im+.03){demi[k]=0;return false}
      if(hes&&hes.k===k){hes.but=poids;return true}
      coup=null;fondre(.07);demi[k]=9;hes={k,cote,t:0,u:0,but:poids,poids:{...poids}};return true;
    },
    // La même chose sans Joy-Con : l'image devine le départ (depart.js), et le poing avance autant qu'elle en est sûre. envie : de 0 à 1.
    // Quand elle retombe, il revient d'où il est, plus lentement qu'il n'est parti ; un vrai coup peut le reprendre à tout moment.
    sentir(cote,poids,gaucher,envie){
      const k=cote<0?'D':'G';if(hes&&hes.k===k){if(hes.doux){hes.vise=envie;hes.vu=0}return true}
      if(envie<.08||coup&&(coup.k===k?coup.t<coup.im+.2:coup.t<coup.im+.05)||hes&&(!hes.doux||envie<hes.vise+.3))return false;
      if(coup||hes){coup=null;fondre(.12)}demi[k]=9;hes={k,cote,t:0,u:0,doux:true,vise:envie,vu:0,but:poids,poids:{...poids}};return true;
    },
    get hesite(){return hes?hes.k:null},
    // amp, vit : amplitude et vitesse du coup (1 = normal), selon la force du geste et le réglage du joueur
    choisir(type,cote,gaucher){return(typeof anims==='function'?anims():anims)[type][(cote<0)!==gaucher?0:1]},
    frapper({cote,type,vol,r,plein=true,amp=1,vit=1},gaucher){
      const id=this.choisir(type,cote,gaucher),pris=hes&&hes.k===(cote<0?'D':'G')?hes.u:0;hes=null;fondre(pris?Math.min(.1,vol*.8):Math.min(.075,vol*.75));const im=IMPACT[id];
      // jamais deux fois le même coup : un peu plus ou un peu moins du geste du joueur, et d'ampleur
      const h=Math.random()*2-1;mix=borne(lireMix()*(1+.3*h),0,1);amp*=1+.04*(Math.random()*2-1);
      if(lecteur.clip.id!==id)lecteur.choisir(id);const pose=copie(lire(id,im,gaucher)),k_=plein?amp:.5*amp;doser(pose,copie(lire('garde',tg,gaucher)),k_);lecteur.choisir(id);coup={id,pose,amp:k_,vit,k:cote<0?'D':'G',r,vol,im,plein,pre:pre(id)*(1-pris),t:im-pre(id)*(1-pris),fin:plein?lecteur.duree:Math.min(lecteur.duree,im+.3)};demi[coup.k]=9;
    },
    // une esquive reconnue est jouée franchement, même si le mouvement du joueur était petit
    esquiver(quoi,duree=.34){esqBut=ESQUIVE[quoi]||null;esqT=esqBut?duree:0},
    // S : le joueur mesuré (épaules, tête, poings), ou null au clavier
    jouer(dt,S,gaucher,fps=false,posture='garde'){
      tg+=dt;if(coup){coup.t+=dt*(coup.t<coup.im?coup.pre/coup.vol:VITE*coup.vit);// l'élan est montré en entier, mais vite
        if(coup.t>=coup.fin-.06){coup=null;fondre(.16)}}
      if(hes){hes.t+=dt;if(!hes.doux&&hes.t>.62)Object.assign(hes,{doux:true,vise:0,vu:0});// rien n'est venu : retour en douceur
        if(hes.doux){if((hes.vu+=dt)>.15)hes.vise=0;const b=.62*hes.vise;hes.u+=(b-hes.u)*(1-Math.exp(-dt/(b>hes.u?.07:.13)));if(!hes.vise&&hes.u<.015)hes=null}}
      const P=coup?lire(coup.id,coup.t,gaucher):hes?douter(dt,gaucher,this):lire('garde',tg,gaucher),L={};
      for(const k of['G','D'])L[k]=[P['s'+k].distanceTo(P['c'+k]),P['c'+k].distanceTo(P['p'+k]),P['h'+k].distanceTo(P['g'+k]),P['g'+k].distanceTo(P['a'+k])];
      // l'amplitude du coup : tout le geste s'écarte plus ou moins de la garde, du bassin jusqu'au poing
      if(coup)doser(P,lire('garde',tg,gaucher),coup.amp);
      trk.set(0,0,0);
      // la garde du moment : tête, corps, un côté, ou bras relâchés. Pendant un coup, c'est l'animation du coup qui décide.
      poses.avancer(dt,posture,coup?0:hes?hes.doux?1-lisse(hes.u/.34):0:1);poses.appliquer(P,L,plier);
      let fente=0;const l0=P.c.distanceTo(P.bassin),gd=lire('garde',tg,gaucher).bassin.y;trB.set(0,0,0);
      if(S&&S.c&&S.pG){
        age+=dt;const v=k=>av&&dt>0?S[k].distanceTo(av[k])/dt:0,vG=v('pG'),vD=v('pD');av={pG:S.pG.clone(),pD:S.pD.clone()};
        // sa position de repos, apprise en continu quand il est calme : tout se mesure par rapport à elle
        if(!N){N=copie(S)}else if(age<1.5||Math.max(vG,vD)<1.2){const q=1-Math.exp(-dt/(age<1.5?.25:4));for(const n of['c','nez','bassin','pG','pD'])N[n].lerp(S[n],q)}
        // même pendant un coup, le corps du joueur commande : penché, baissé ou avancé, il frappe depuis là où il est
        const e=coup||hes?.75:1,dc=S.c.clone().sub(N.c),db=S.bassin.clone().sub(N.bassin);
        // limites souples : un petit mouvement passe tel quel, un très grand ne plie jamais le personnage en deux
        dc.set(mou(dc.x,.7),mou(dc.y,dc.y<0?.8:.2),mou(dc.z,dc.z<0?.8:.4)).multiplyScalar(e);db.set(mou(db.x,.45),mou(db.y,db.y<0?.5:.12),mou(db.z,.3)).multiplyScalar(e);
        trk.copy(dc);trB.copy(db);for(const n of HAUT)if(P[n])P[n].add(dc);for(const n of BAS)P[n].add(db);
        const t=limite(S.nez.clone().sub(S.c).sub(N.nez).add(N.c),.28);P.tete.addScaledVector(t,.7);P.crane.addScaledVector(t,.8);
        // ses mains déplacent la garde ; mais dès qu'une main part vite, c'est l'animation du coup qui la montrera
        for(const[k,vi]of[['G',vG],['D',vD]]){const but=coup||hes?0:vi>3?.03:.22;main[k]+=(but-main[k])*(1-Math.exp(-dt/(but<main[k]?.035:.22)));
          const d=limite(S['p'+k].clone().sub(S.c).sub(N['p'+k]).add(N.c),.55).multiplyScalar(main[k]);P['p'+k].add(d);if(P['m'+k])P['m'+k].add(d)}
      }
      // l'esquive : le buste part, les pieds restent, les genoux plient
      esqT-=dt;const b_=esqT>0&&esqBut?esqBut:[0,0,0],q_=1-Math.exp(-dt/(esqT>0?.06:.13));for(let i=0;i<3;i++)esq[i]+=(b_[i]-esq[i])*q_;
      if(Math.abs(esq[0])+Math.abs(esq[1])+Math.abs(esq[2])>.004){
        // le joueur s'est déjà baissé ou penché pour de vrai : l'esquive ne fait que compléter, elle ne s'ajoute pas
        const o=V(reste(esq[0],trk.x),reste(esq[1],trk.y),reste(esq[2],trk.z)),u=V(reste(esq[0]*.35,trB.x),reste(esq[1]*.62,trB.y),reste(esq[2]*.4,trB.z));for(const n of HAUT)if(P[n])P[n].add(o);for(const n of BAS)P[n].add(u);trk.add(o);for(const n of['tete','crane'])P[n].x+=esq[0]*.22}
      // en vue FPS, les deux gants se tiennent devant le joueur, un de chaque côté, sans cacher l'adversaire
      bas+=((fps?1:0)-bas)*(1-Math.exp(-dt/.09));
      for(const k of['G','D']){
        const s=P['s'+k].x<P.c.x?-1:1,w=bas;if(w>.01){const libre=coup&&coup.k===k?0:hes&&hes.k===k?1-hes.u:1,b0=V(s*.56,-.42,1.16).lerp(poses.fps(s>0?'G':'D'),poses.force),g=V(P.tete.x*.75+b0.x,P.tete.y+b0.y,P.tete.z+b0.z),d=g.sub(P['p'+k]).multiplyScalar(w*.8*libre).add(V(s*.1,-.2,.12).multiplyScalar(w*(1-libre)));P['p'+k].add(d);if(P['m'+k])P['m'+k].add(d)}
        const x=demi[k]+=dt;if(x>.52||coup&&coup.k===k)continue;const e=lisse(x/.075)*(1-lisse((x-.3)/.22)),but=V(P.c.x+s*.1,P.c.y+(P['p'+k].y-P.c.y)*.5+.05,P['s'+k].z+1.1),d=but.sub(P['p'+k]).multiplyScalar(.5*e);
        P['p'+k].add(d);if(P['m'+k])P['m'+k].add(d);P['s'+k].z+=.09*e;
      }
      // Le bras suit celui du joueur : s'il l'allonge lentement, le personnage l'allonge aussi, même si ce n'est pas un coup.
      for(const k of['G','D']){
        const T_=this.tendu&&this.tendu[k],but=coup&&coup.k===k||hes&&hes.k===k||!T_||posture==='relache'||posture.startsWith('corps')&&posture.length===5?0:lisse((T_.a-.35)/.55);suit[k]+=(but-suit[k])*(1-Math.exp(-dt/(coup&&coup.k===k?.03:.06)));if(T_)haut[k]+=(borne(-T_.y*.8,-.85,.4)-haut[k])*(1-Math.exp(-dt/.09));
        const e=suit[k];if(e<.01||coup&&coup.k===k)continue;const s=P['s'+k].x<P.c.x?-1:1,R=(L[k][0]+L[k][1])*.985;P['s'+k].z+=.12*e;
        const o=V(-s*.32,haut[k],0),but3=P['s'+k].clone().add(V(o.x,o.y,Math.sqrt(Math.max(.2,R*R-o.x*o.x-o.y*o.y))));if(this.dist)but3.z=Math.min(but3.z,this.dist-.42);const d=but3.sub(P['p'+k]).multiplyScalar(e);P['p'+k].add(d);if(P['m'+k])P['m'+k].add(d);
      }
      if(coup&&coup.plein&&coup.r&&coup.r.gant){
        // Cinématique inverse du corps entier : le bras garde l'extension du vrai geste, et c'est le corps qui se place.
        // Les genoux et le bassin règlent la hauteur, le buste se décale et avance (ou recule s'il est trop près). Le bras ne corrige que le reste.
        const y_=coup.t-coup.im,x=y_<0?y_*coup.vol/coup.pre:y_/(VITE*coup.vit),b=x<0?lisse((x+coup.vol)/coup.vol):x<.05?1:1-lisse((x-.05)/.22),k=coup.k,I=coup.pose,
          g=x<.06&&coup.r.vivant?coup.r.vivant():coup.g||coup.r.gant;coup.g=coup.g?{x:coup.g.x+(g.x-coup.g.x)*.5,y:coup.g.y+(g.y-coup.g.y)*.5,z:coup.g.z+(g.z-coup.g.z)*.5}:{...g};
        const G=coup.g,s0=I['s'+k].clone().add(trk),p0=I['p'+k].clone().add(trk),ext=I['s'+k].distanceTo(I['p'+k]),dy=borne((G.y-p0.y)*.6,-.7,.3),dx=borne((G.x-p0.x)*.5,-.34,.34),ex=G.x-s0.x-dx,ey=G.y-s0.y-dy,plat=Math.sqrt(Math.max(.04*ext*ext,ext*ext-ex*ex-ey*ey));
        // coups très courbes : l'épaule vise un peu plus près que le poing, comme dans l'animation
        const dz=borne(G.z-s0.z-plat,-.55,1.4);fente=dz*b;
        for(const n of HAUT)if(P[n])P[n].add(V(dx*b,dy*b,fente));for(const n of BAS)P[n].add(V(dx*.45*b,dy*.62*b,fente*.82));
        const d=V(G.x,G.y,G.z).sub(P['p'+k]).multiplyScalar(b);P['p'+k].add(d);if(P['m'+k])P['m'+k].add(d);
      }
      // vidé : les mains tombent, les épaules montent et descendent avec le souffle
      if(this.las>.02&&posture!=='relache'){const l=this.las,o=Math.sin(tg*(5+3*l));for(const k of['G','D']){if(coup&&coup.k===k)continue;const y=-(fps?.36:.42)*l+.06*l*o;P['p'+k].y+=y;if(P['m'+k])P['m'+k].y+=y}for(const n of['sG','sD','c'])P[n].y+=.028*l*o}
      tenir(P,l0,gd,this.dist,coup&&coup.plein&&coup.r?coup.k:null);
      for(const k of['G','D'])coude(P,k,L[k][0],L[k][1]);
      if(fu<1){fu=Math.min(1,fu+dt/fd);const q=lisse(fu);for(const n in photo)if(P[n]&&P[n].lerpVectors)P[n].lerpVectors(photo[n],P[n],q);for(const k of['G','D'])coude(P,k,L[k][0],L[k][1])}
      // en FPS, un gant ne passe jamais juste devant l'œil : il est repoussé vers le bas et vers l'avant
      if(fps)for(const k of['G','D']){const o=V(P.tete.x*.75,P.tete.y+.24,P.tete.z+.12),v=P['p'+k].clone().sub(o),l=v.length(),m=.98;if(l<m){v.y-=(m-l)*1.1;v.z+=(m-l)*.9;v.setLength(m);const n=o.add(v),d=n.clone().sub(P['p'+k]);P['p'+k].copy(n);if(P['m'+k])P['m'+k].add(d);coude(P,k,L[k][0],L[k][1])}}
      der=copie(P);P.longueurs=L;P.fente=fente;return P;
    }
  };
}
