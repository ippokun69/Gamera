// Reconnaissance des coups. Tout se mesure à plat dans l'image : la profondeur devinée par l'IA est trop peu fiable
// sur un geste rapide. Repère : milieu des épaules, unité = largeur d'épaules, x > 0 vers l'intérieur, y > 0 vers le bas.
export const TYPES=['direct-tete','direct-corps','crochet-tete','crochet-corps','uppercut'];
export const NOMS={'direct-tete':'Direct à la tête','direct-corps':'Direct au corps','crochet-tete':'Crochet à la tête','crochet-corps':'Crochet au corps',uppercut:'Uppercut',rien:'Aucun coup'};
// Une couleur par type de coup, la même dans tout le jeu : [fond, texte].
export const COULEURS={'direct-tete':['#FFC928','#1B2A41'],'direct-corps':['#F0641E','#fff'],'crochet-tete':['#1E7FE0','#fff'],'crochet-corps':['#8A3FD1','#fff'],uppercut:['#E0317F','#fff']};
export const famille=t=>t.split('-')[0];
export const R={repos:1.6,depart:.3,trajet:.55,vitesse:4.2,dureeMax:600,delai:260,corps:-.05,rien:1.1,rayon:5};
const lon=Math.hypot,borne=(v,a)=>Math.max(-a,Math.min(a,v));

// Position d'une main dans le repère du corps. sens : +1 si l'intérieur est vers les x croissants.
const lire=(P,asp,mil,larg,cote)=>{
  const [e,c,w,i]=cote<0?[11,13,15,19]:[12,14,16,20],s=cote<0?mil.s:-mil.s,W=P[w],C=P[c],I=P[i];
  if(!W||W.v<.3)return null;
  const X=p=>s*(p.x*asp-mil.x)/larg,Y=p=>(p.y-mil.y)/larg;
  return{x:X(W),y:Y(W),ex:X(C),ey:Y(C),nx:X(P[0]),ny:Y(P[0]),m:I?Math.max(.03,lon((I.x-W.x)*asp,I.y-W.y)/larg):.2};
};

// Résumé d'un geste, du repos jusqu'au point le plus loin.
export const vecteur=g=>{
  const a=g[0],f=g[g.length-1],dx=f.x-a.x,dy=f.y-a.y,n=lon(dx,dy)||1;
  let L=[0];for(let i=1;i<g.length;i++)L.push(L[i-1]+lon(g[i].x-g[i-1].x,g[i].y-g[i-1].y));
  const cible=L[L.length-1]/2;let j=1;while(j<g.length-1&&L[j]<cible)j++;
  const u=(cible-L[j-1])/Math.max(1e-6,L[j]-L[j-1]),mx=g[j-1].x+(g[j].x-g[j-1].x)*u,my=g[j-1].y+(g[j].y-g[j-1].y)*u;
  const elan=Math.min(0,...g.map(p=>((p.x-a.x)*dx+(p.y-a.y)*dy)/n));
  return[dx,dy,f.x-f.nx,f.y-f.ny,f.ex-f.x,f.ey-f.y,f.ex-a.ex,f.ey-a.ey,borne(Math.log(f.m/a.m),1),mx-(a.x+f.x)/2,my-(a.y+f.y)/2,elan,Math.min(3,(f.t-a.t)/150),a.x-a.nx,a.y-a.ny];
};
// Écart typique de chaque mesure : évite qu'une seule domine.
export const ECHELLE=[.45,.45,.45,.45,.35,.4,.35,.35,.4,.15,.15,.2,.8,.4,.45];
const distance=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=((a[i]-b[i])/ECHELLE[i])**2;return Math.sqrt(s)};

// base : exemples communs livrés avec le jeu ; profil : exemples du joueur, qui comptent davantage.
let base=[];
export const definirBase=b=>{base=b};
const plusProches=(v,bras,ex,poids,par)=>{
  for(const e of ex){const f=e.type==="rien"?"rien":famille(e.type),d=distance(v,e.v)*poids*(f==="rien"?R.rien:1)*(e.bras&&e.bras!==bras?1.12:1);(par[f]=par[f]||[]).push(d)}
};
export function classer(g,bras,profil,rayon=R.rayon){
  const v=vecteur(g),par={};
  plusProches(v,bras,base,1.25,par);if(profil)plusProches(v,bras,profil.ex,1,par);
  const l=Object.entries(par).map(([f,d])=>{d.sort((a,b)=>a-b);return[f,d.length>1?d[0]*.75+d[1]*.25:d[0]]}).sort((a,b)=>a[1]-b[1]);
  if(!l.length)return{type:null,raison:'aucun exemple'};
  if(l[0][0]==='rien')return{type:null,raison:'mouvement ordinaire'};
  if(l[0][1]>rayon)return{type:null,raison:'ne ressemble à aucun coup'};
  const f=l[0][0],second=l[1]?l[1][1]:9,y=g[g.length-1].y;
  return{type:f==='uppercut'?f:f+(y>(profil&&profil.corps&&profil.corps[f]!=null?profil.corps[f]:R.corps)?'-corps':'-tete'),sur:Math.round(100*Math.min(1,Math.max(0,1.5-l[0][1]/second)))};
}

export function creerCoups({profil=()=>null,sensibilite=()=>1,surCoup,surRejet=()=>{}}){
  const neuf=()=>({h:[],etat:'repos',anc:null,g:null,max:0,im:0,pic:0,t0:0,calme:0,dernier:-1e9,sorti:false,dir:null});
  let bras={G:neuf(),D:neuf()},larg=null,tl=0,libre=null,sens=0;
  const conclure=(b,nom,t,fin)=>{
    const g=b.g.slice(0,b.im+1),k=sensibilite(),autre=bras[nom==='G'?'D':'G'].h;
    const info={bras:nom,g,pic:b.pic,ampleur:b.max};
    const lache=()=>{b.etat='retour';b.sorti=false;b.calme=0;b.dir=g[g.length-1];b.t0=t};
    if(libre){libre(info);lache();return true}
    let raison=null;const pr=profil();
    if(b.max<(pr&&pr.trajet||R.trajet)*k)raison='trop petit';else if(b.pic<(pr&&pr.vitesse||R.vitesse)*k)raison='trop lent';
    else if(t-b.dernier<R.delai)raison='trop rapproché';
    else{
      // Les deux mains qui montent ou descendent ensemble : on lève ou on baisse la garde.
      const a0=autre.find(p=>p.t>=g[0].t),a1=[...autre].reverse().find(p=>p.t<=g[g.length-1].t),dy=g[g.length-1].y-g[0].y,dx=g[g.length-1].x-g[0].x;
      if(a0&&a1&&Math.abs(dy)>1.5*Math.abs(dx)&&Math.sign(a1.y-a0.y)===Math.sign(dy)&&Math.abs(a1.y-a0.y)>.6*Math.abs(dy))raison='les deux mains ensemble';
    }
    let c=null;if(!raison){c=classer(g,nom,pr);if(!c.type)raison=c.raison}
    if(raison){if(!fin)return false;if(b.max>.4)surRejet({...info,raison});lache();return true}
    lache();b.sorti=true;b.dernier=t;surCoup({...info,type:c.type,sur:c.sur});return true;
  };
  return{
    ecouter:f=>{libre=f},
    remise:()=>{bras={G:neuf(),D:neuf()};larg=null;sens=0},
    // points : les 33 points du corps ; aspect : largeur / hauteur de l'image
    image(t,points,aspect=4/3){
      const A=points[11],B=points[12],l=lon((A.x-B.x)*aspect,A.y-B.y);if(l<.02)return;
      // La largeur d'épaules rétrécit quand le buste tourne : on la suit lentement.
      larg=larg==null||t-tl>1000?l:larg+(l-larg)*(1-Math.exp(-(t-tl)/1000));tl=t;
      // De trois quarts, une épaule peut passer un instant devant l'autre : on garde le côté habituel.
      sens+=(Math.sign(B.x-A.x)-sens)*(sens?.05:1);
      const mil={x:(A.x+B.x)*aspect/2,y:(A.y+B.y)/2,s:sens>=0?1:-1};
      for(const nom of ['G','D']){
        let b=bras[nom];const m=lire(points,aspect,mil,larg,nom==='G'?-1:1),p=b.h[b.h.length-1];
        if(!m){if(p&&t-p.t>250)bras[nom]=neuf();continue}
        if(p&&t-p.t>300)b=bras[nom]=neuf();
        const q=p&&b.h.length?{...m}:m,av=b.h[b.h.length-1];
        if(av){const k=1-Math.pow(.4,(t-av.t)/33);for(const n in q)q[n]=av[n]+(m[n]-av[n])*k}
        q.t=t;b.h.push(q);if(b.h.length>60)b.h.shift();
        if(!av){b.anc={x:q.x,y:q.y};continue}
        // vitesse mesurée sur au moins 25 ms, pour ne pas prendre un tremblement de caméra rapide pour un geste
        let r=av;for(let i=b.h.length-2;i>=0&&t-r.t<25;i--)r=b.h[i];
        const v=lon(q.x-r.x,q.y-r.y)/Math.max(.012,(t-r.t)/1000),d=lon(q.x-b.anc.x,q.y-b.anc.y);
        if(b.etat==='retour'){
          b.calme=v<R.repos?b.calme+(t-av.t):0;
          const L=lon(b.dir.x-b.anc.x,b.dir.y-b.anc.y)||1,avance=((q.x-b.anc.x)*(b.dir.x-b.anc.x)+(q.y-b.anc.y)*(b.dir.y-b.anc.y))/L;
          const rentre=avance<Math.max(.33,L*.45),pose=b.calme>=(b.sorti?320:100);
          if(rentre||pose){if(pose&&!rentre)b.anc={x:q.x,y:q.y};b.etat='repos'}else continue;
        }
        if(b.etat==='repos'){
          if(v<R.repos){const k=1-Math.exp(-(t-av.t)/120);b.anc.x+=(q.x-b.anc.x)*k;b.anc.y+=(q.y-b.anc.y)*k;continue}
          if(d<R.depart||d<=lon(r.x-b.anc.x,r.y-b.anc.y))continue;
          // le geste commence à la dernière image proche de la position de repos
          let i=b.h.length-1,di=d;while(i>0&&t-b.h[i-1].t<R.dureeMax){const e=lon(b.h[i-1].x-b.anc.x,b.h[i-1].y-b.anc.y);if(e>=di)break;di=e;i--}
          b.g=[{...b.h[i],x:b.anc.x,y:b.anc.y},...b.h.slice(i+1,-1)];b.etat='geste';b.max=0;b.im=0;b.pic=0;b.t0=b.h[i].t;b.calme=0;b.vu=-1;
          b.g.forEach((p,n)=>{const e=lon(p.x-b.anc.x,p.y-b.anc.y);if(e>b.max){b.max=e;b.im=n}});
        }
        b.g.push(q);b.pic=Math.max(b.pic,v);
        if(d>b.max){b.max=d;b.im=b.g.length-1}
        b.calme=v<b.pic*.25?b.calme+(t-av.t):0;
        if(b.max<.36&&d<R.depart*.5){b.etat='repos';b.g=null;continue}
        const bout=b.g[b.im],apres=t-bout.t;
        if(d<b.max*.8||b.calme>=45||t-b.t0>R.dureeMax)conclure(b,nom,t,true);
        else if(!libre&&apres>=25&&b.vu!==b.im&&b.max>=.36&&d<b.max*.97){b.vu=b.im;conclure(b,nom,t,false)}
      }
    }
  };
}

// Un exemple = un geste résumé, prêt à être enregistré.
export const exemple=(s,type)=>({type,bras:s.bras,amp:+s.ampleur.toFixed(2),pic:+s.pic.toFixed(1),v:vecteur(s.g).map(n=>+n.toFixed(3)),y:+s.g[s.g.length-1].y.toFixed(3)});

// À quel point un geste ressemble à la famille demandée, par rapport aux autres (d'après la base) : > 0 = plutôt oui.
export const noter=(s,type)=>{
  const par={};plusProches(vecteur(s.g),s.bras,base,1,par);const f=famille(type);let moi=9,autres=9;
  for(const k in par){const m=Math.min(...par[k]);if(k===f)moi=m;else if(k!=='rien')autres=Math.min(autres,m)}
  return autres-moi+Math.max(-2,2.5-moi)*.5;
};

export function fabriquer(ex){
  const vrais=ex.filter(e=>e.type!=='rien'),confus={};let bons=0;
  vrais.forEach((a,i)=>{let d=99,t=null;vrais.forEach((b,j)=>{if(i===j)return;const e=distance(a.v,b.v);if(e<d){d=e;t=b.type}});if(t&&famille(t)===famille(a.type))bons++;else if(t)confus[a.type]=t});
  // Tête ou corps : limite à mi-chemin entre les hauteurs de poing montrées par le joueur.
  const med=l=>{l=[...l].sort((a,b)=>a-b);return l[l.length>>1]},corps={};
  for(const f of ['direct','crochet']){
    const h=vrais.filter(e=>e.type===f+'-tete').map(e=>e.y),b=vrais.filter(e=>e.type===f+'-corps').map(e=>e.y);
    if(h.length>1&&b.length>1){const mh=med(h),mb=med(b);if(mb-mh>.15)corps[f]=(mh+mb)/2;else confus[f+'-corps']=f+'-tete'}
  }
  // Un contre-exemple presque identique à un vrai coup ferait rater ce coup : on l'écarte.
  const garde=ex.filter(a=>a.type!=='rien'||!vrais.some(b=>distance(a.v,b.v)<1.2));
  // Limites adaptées au joueur : un coup droit vu par une caméra haute parcourt peu de chemin à l'écran.
  const bas=(l,d)=>l.length?[...l].sort((a,b)=>a-b)[Math.floor(l.length*.15)]:d;
  const trajet=Math.max(.36,Math.min(.6,bas(vrais.map(e=>e.amp),.8)*.7)),vitesse=Math.max(3,Math.min(5,bas(vrais.map(e=>e.pic),7)*.6));
  return{profil:{ex:garde,corps,trajet,vitesse},bons,total:vrais.length,confus};
}

// Trie les gestes bruts d'une vidéo où un seul type de coup est répété.
export function trier(segments,type){
  const grands=segments.filter(s=>s.ampleur>.45);
  if(type==='rien')return grands.sort((a,b)=>b.pic-a.pic).slice(0,30).map(s=>exemple(s,'rien'));
  const out=[];
  for(const b of ['G','D']){
    let paquet=[],fin=-1e9;
    const vider=()=>{const c=paquet.filter(s=>s.pic>3&&s.ampleur>.36).sort((x,y)=>noter(y,type)-noter(x,type));paquet=[];if(!c.length||noter(c[0],type)<-1.2)return;out.push(exemple(c[0],type));for(const s of c.slice(1))out.push(exemple(s,'rien'))};
    for(const s of segments.filter(s=>s.bras===b)){if(s.g[0].t-fin>250)vider();paquet.push(s);fin=s.g[s.g.length-1].t}
    vider();
  }
  return out;
}

// Positions types d'un bras pour la démonstration animée (k de 0 à 1), par rapport à l'épaule.
export function demo(type,k){
  const l=(a,b,q)=>a+(b-a)*q,s=q=>q*q*(3-2*q);
  const G={wx:.12,wy:-.05,ex:-.12,ey:.5,wz:-.35,ext:.5};
  const mix=(a,b,q)=>Object.fromEntries(Object.keys(a).map(n=>[n,l(a[n],b[n],s(q))]));
  const V={
    'direct-tete':[{wx:.22,wy:-.08,ex:.08,ey:.02,wz:-.95,ext:.97}],
    'direct-corps':[{wx:.2,wy:.45,ex:.05,ey:.28,wz:-.86,ext:.96}],
    'crochet-corps':[{wx:-.38,wy:.45,ex:-.45,ey:.42,wz:-.3,ext:.6},{wx:.48,wy:.48,ex:-.1,ey:.4,wz:-.5,ext:.66}],
    'crochet-tete':[{wx:-.4,wy:.02,ex:-.5,ey:.12,wz:-.35,ext:.62},{wx:.5,wy:-.05,ex:-.12,ey:.05,wz:-.55,ext:.66}],
    uppercut:[{wx:.05,wy:.5,ex:-.12,ey:.55,wz:-.3,ext:.55},{wx:.25,wy:-.3,ex:.02,ey:.3,wz:-.5,ext:.64}],
  }[type];
  if(V.length===1)return mix(G,V[0],k);
  return k<.4?mix(G,V[0],k/.4):mix(V[0],V[1],(k-.4)/.6);
}

// Signe dessiné dans la pastille d'un coup : flèche vers le bas = au corps, vers le haut = uppercut, sinon la main (G ou D).
export const symbole=(x,X,Y,r,type,bras)=>{
  x.fillStyle=x.strokeStyle=COULEURS[type][1];
  if(type.endsWith('corps')||type==='uppercut'){
    const s=type==='uppercut'?-1:1;x.lineWidth=r*.24;x.lineCap=x.lineJoin='round';x.beginPath();x.moveTo(X,Y-s*r*.52);x.lineTo(X,Y+s*r*.5);x.moveTo(X-r*.42,Y+s*r*.08);x.lineTo(X,Y+s*r*.5);x.lineTo(X+r*.42,Y+s*r*.08);x.stroke();
  }else{x.textAlign='center';x.textBaseline='middle';x.font=`800 ${r*1.15}px 'Baloo 2',sans-serif`;x.fillText(bras,X,Y+r*.07)}
};
