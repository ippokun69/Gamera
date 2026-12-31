// Le moteur d'animation. Il ne connaît ni la boxe, ni la caméra, ni la 3D : on lui donne des données (mouvements.js), des intentions et de
// quoi lire une pose ; il dit dans quel état est le personnage, quelle pose jouer, et relie les mouvements sans à-coup.
// Une pose : {nom: {x, y, z}}. Une intention : {quoi, cote, sur, ferme, …}, la même qu'elle vienne de la caméra, d'une manette ou du clavier.
export const lisse=u=>u<=0?0:u>=1?1:u*u*(3-2*u);
const vers=(a,b,q)=>{a.x+=(b.x-a.x)*q;a.y+=(b.y-a.y)*q;a.z+=(b.z-a.z)*q},point=p=>p&&typeof p.x==='number'&&typeof p.z==='number'&&p.w===undefined;
export const copier=P=>{const o={};for(const n in P)if(point(P[n]))o[n]={x:P[n].x,y:P[n].y,z:P[n].z};return o};

// Le pont entre deux mouvements (« inertialization ») : il part de la pose ET de la vitesse du moment, et rejoint le mouvement suivant.
// Le corps garde donc son élan au lieu de s'arrêter net à chaque changement.
export function creerPont({vitesse=14}={}){
  let der=null,vit={},photo=null,v0=null,t=1,d=0,lent=null;
  return{
    get der(){return der},get actif(){return t<Math.max(d,lent?lent.duree:0)},
    // doux : {points, duree}, les points qui ne sont pas pressés et passent plus lentement
    lancer(duree,doux=null){if(!der||!(duree>0))return;photo=der;v0=vit;t=0;d=duree;lent=doux},
    // ajoute à la pose visée ce qui reste de l'ancien mouvement ; seuls les points non pressés gardent leur vitesse : les autres n'ont pas le temps
    appliquer(P,dt){
      if(!this.actif)return false;t+=dt;
      for(const n in photo){const p=P[n],a=photo[n],l=lent&&lent.points.includes(n),D=l?lent.duree:d,v=v0[n];if(!point(p)||t>=D)continue;const u=t/D,q=lisse(u),e=l&&v?u*(1-u)*(1-u)*D:0;
        p.x=a.x+(p.x-a.x)*q+(e?v.x*e:0);p.y=a.y+(p.y-a.y)*q+(e?v.y*e:0);p.z=a.z+(p.z-a.z)*q+(e?v.z*e:0)}
      return true;
    },
    // retient la pose vraiment montrée, et la vitesse de chaque point
    retenir(P,dt){
      const N=copier(P);if(der&&dt>.001){vit={};for(const n in N){const a=der[n];if(!a)continue;const v={x:(N[n].x-a.x)/dt,y:(N[n].y-a.y)/dt,z:(N[n].z-a.z)/dt},l=Math.hypot(v.x,v.y,v.z);if(l>vitesse){v.x*=vitesse/l;v.y*=vitesse/l;v.z*=vitesse/l}vit[n]=v}}
      der=N;
    }
  };
}

// Chaque couche du corps prend sa part du mouvement ; le reste vient de la pose de base.
export const composer=(P,base,couches,parts)=>{for(const c in couches){const k=parts[c]??1;if(k===1)continue;for(const n of couches[c])if(P[n]&&base[n])vers(P[n],base[n],1-k)}return P};

// donnees : {PASSAGES, DEPART, IMPACT, RYTHME, phasesDe}. lire(id, t) : la pose d'un mouvement. choisir(type, cote) : son nom.
export function creerMoteur({donnees:M,lire,choisir}){
  const pont=creerPont(),D=M.DEPART;let etat='garde',x=null,tg=0;
  const convient=(r,i)=>(r.de==='*'||r.de===etat)&&r.quand===i.quoi
    &&(r.meme===undefined||r.meme===!!(x&&x.cote===i.cote))&&(r.ferme===undefined||r.ferme===!!i.ferme)&&(r.devine===undefined||r.devine===!!(x&&x.devine))
    &&(r.apres===undefined||x.t>=x.impact+r.apres)&&(r.mini===undefined||i.sur>=r.mini)&&(r.plus===undefined||i.sur>=x.vise+r.plus);
  const passer=i=>{const r=M.PASSAGES.find(r=>convient(r,i));if(!r)return null;const doux=r.doux&&M.LIBRES&&i.cote?{points:M.LIBRES(i.cote),duree:r.doux}:null;pont.lancer(r.part?Math.min(r.pont,i.vol*r.part):r.pont,doux);return r};
  const entrees={
    garde:()=>null,
    // i : {cote, type, vol (temps avant l'impact), vite, plein (faux : une feinte), duree}
    // phases, facultatif : {elan, frappe, retour} en secondes, et où elles commencent dans l'animation : de, part, revenu
    coup(i){
      const id=choisir(i.type,i.cote),impact=M.IMPACT[id],f=M.phasesDe(id),pris=x&&etat==='depart'&&x.cote===i.cote?x.u:0,elan=i.phases?impact-i.phases.de:f.elan*(1-pris),fin=i.duree(id);
      return{...i,id,impact,elan,frappe:f.frappe,t:impact-elan,fin:i.plein?fin:Math.min(fin,impact+M.RYTHME.feinte)};
    },
    // i : {cote, poids: {type: part}, sur, ferme}
    depart:i=>({cote:i.cote,t:0,u:0,devine:!i.ferme,vise:i.ferme?1:i.sur,vu:0,but:i.poids,poids:{...i.poids}})
  };
  const cadence={
    coup(dt){const p=x.phases;x.t+=dt*(p?x.t<p.part?(p.part-p.de)/p.elan:x.t<x.impact?(x.impact-p.part)/p.frappe:(p.revenu-x.impact)/p.retour:x.t<x.impact?x.elan/x.vol:M.RYTHME.suite*x.vite);return x.t>=x.fin-M.RYTHME.marge},
    depart(dt){
      x.t+=dt;if(!x.devine&&x.t>D.attente){x.devine=true;x.vise=0;x.vu=0}
      if(!x.devine)return false;if((x.vu+=dt)>D.oubli)x.vise=0;const b=D.haut*x.vise;x.u+=(b-x.u)*(1-Math.exp(-dt/(b>x.u?D.monte:D.retombe)));return!x.vise&&x.u<D.fin;
    }
  };
  const poses={
    garde:()=>lire('garde',tg),
    coup:()=>lire(x.id,x.t),
    // l'arbre de mélange : la moyenne des coups possibles, au même moment de leur élan. Elle avance vite puis retient, sans jamais frapper.
    depart(dt){
      if(!x.devine)x.u=D.haut*(1-Math.exp(-x.t/D.ferme));const q=1-Math.exp(-dt/D.melange);let S=null,s=0;
      for(const type of new Set([...Object.keys(x.poids),...Object.keys(x.but)])){const w=x.poids[type]=(x.poids[type]||0)+((x.but[type]||0)-(x.poids[type]||0))*q;if(w<.02)continue;
        const id=choisir(type,x.cote),P=lire(id,M.IMPACT[id]-M.phasesDe(id).elan*(1-x.u));s+=w;if(!S)S=copier(P);else for(const n in S)if(P[n])vers(S[n],P[n],w/s)}
      const G=lire('garde',tg),w=lisse(x.u/D.entree);if(S)// il naît de la garde et y retourne : pas de saut
        for(const n in S)if(G[n])vers(G[n],S[n],w);return G;
    }
  };
  return{
    pont,
    get etat(){return etat},get action(){return x},get temps(){return tg},
    get phase(){return etat!=='coup'?etat:x.t<x.impact?'elan':x.t<x.impact+x.frappe?'frappe':'retour'},
    garde:()=>lire('garde',tg),
    // Une intention arrive. Renvoie vrai si le personnage la suit.
    recevoir(i){
      // le même départ qui se précise : on met à jour, sans recommencer
      if(i.quoi==='depart'&&etat==='depart'&&x.cote===i.cote){if(i.ferme)x.but=i.poids;else if(x.devine){x.vise=i.sur;x.vu=0}return true}
      const r=passer(i);if(!r)return false;const n=entrees[r.vers](i);etat=r.vers;x=n;return true;
    },
    // Une image : l'horloge avance, l'état change s'il est fini, et la pose du moment est rendue.
    jouer(dt){tg+=dt;if(x&&cadence[etat](dt)&&passer({quoi:'fini'})){etat='garde';x=null}return poses[etat](dt)}
  };
}
