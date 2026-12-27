// Fait bouger un modèle 3D (.glb) à partir des articulations du joueur ou d'une animation.
// Le modèle doit avoir les os de modele/boxeur.blend : bassin, colonne, torse, cou, tete, et .L/.R pour epaule, bras,
// avant_bras, gant, cuisse, tibia, pied. Les longueurs s'adaptent au joueur.
const CDN='https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js';
const COTES=['L','R'],TOUS=['bassin','colonne','torse','cou','tete',...COTES.flatMap(s=>['epaule','bras','avant_bras','gant','cuisse','tibia','pied'].map(n=>n+s))];
export async function chargerModele(T,source){
  const{GLTFLoader}=await import(CDN),l=new GLTFLoader(),g=await(typeof source==='string'?l.loadAsync(source):l.parseAsync(source,''));
  const V=(x,y,z)=>new T.Vector3(x,y,z),peaux=[];g.scene.updateMatrixWorld(true);g.scene.traverse(o=>{if(o.isSkinnedMesh)peaux.push(o)});
  if(!peaux.length)throw new Error('ce modèle n’a pas de squelette');
  const nom=b=>b.name.replace(/\./g,''),os={},R0={};
  for(const p of peaux)p.skeleton.bones.forEach((b,i)=>{const n=nom(b);if(!R0[n])R0[n]=p.skeleton.boneInverses[i].clone().invert();(os[n]=os[n]||new Set()).add(b)});
  const manque=TOUS.filter(n=>!R0[n]&&n!=='pied'+'L'&&n!=='pied'+'R');if(manque.length)throw new Error('il manque ces os : '+manque.slice(0,5).join(', '));
  const tete=n=>V().setFromMatrixPosition(R0[n]),A0={};for(const n in R0)A0[n]=tete(n);
  const K=1/A0.brasL.distanceTo(A0.brasR);
  // bout de chaque os au repos
  const fin={bassin:'colonne',colonne:'torse',torse:'cou',cou:'tete'};for(const s of COTES)Object.assign(fin,{['epaule'+s]:'bras'+s,['bras'+s]:'avant_bras'+s,['avant_bras'+s]:'gant'+s,['cuisse'+s]:'tibia'+s,['tibia'+s]:'pied'+s});
  const D0={},L0={};for(const n in R0){const f=fin[n]&&A0[fin[n]];D0[n]=f?f.clone().sub(A0[n]):V(0,1,0).transformDirection(R0[n]);L0[n]=D0[n].length()*K;D0[n].normalize()}
  const groupe=new T.Group(),mats={};
  for(const p of peaux){p.frustumCulled=false;p.castShadow=true;p.receiveShadow=true;p.position.set(0,0,0);p.quaternion.identity();p.scale.set(1,1,1);groupe.add(p);for(const m of[].concat(p.material))mats[m.name]=m;for(const b of p.skeleton.bones){b.matrixAutoUpdate=false;b.matrixWorldAutoUpdate=false}}
  const X=V(1,0,0),m1=new T.Matrix4(),m2=new T.Matrix4(),cadre=(d,r)=>{const y=d.clone().normalize(),x=r.clone().addScaledVector(y,-r.dot(y)).normalize();return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,x.clone().cross(y)))};
  const base=(n,d,r)=>cadre(d,r).multiply(cadre(D0[n],X).invert());
  const etire=(n,s)=>{const d=D0[n],k=s-1;return m2.set(1+k*d.x*d.x,k*d.x*d.y,k*d.x*d.z,0,k*d.y*d.x,1+k*d.y*d.y,k*d.y*d.z,0,k*d.z*d.x,k*d.z*d.y,1+k*d.z*d.z,0,0,0,0,1)};
  const placer=(n,pos,q,long)=>{
    if(!R0[n])return;const s=long&&L0[n]?Math.max(.55,Math.min(1.7,long/L0[n])):1,M=new T.Matrix4().compose(pos,q,V(K,K,K)).multiply(etire(n,s)).multiply(m1.makeTranslation(-A0[n].x,-A0[n].y,-A0[n].z)).multiply(R0[n]);
    for(const b of os[n])b.matrixWorld.copy(M);
  };
  const suit=(n,d,q)=>{const a=D0[n].clone().applyQuaternion(q);return new T.Quaternion().setFromUnitVectors(a.normalize(),d.clone().normalize()).multiply(q)};
  return{
    groupe,
    // P : articulations {c, bassin, tete, sG…oD}, D (main droite) du côté des x positifs ; rotTete et pouces sont facultatifs
    poser(P){
      const lat=P.sD.clone().sub(P.sG),hl=P.hD.clone().sub(P.hG),tr=P.c.clone().sub(P.bassin),L=tr.length(),q={};
      q.torse=base('torse',tr,lat);q.bassin=base('bassin',tr.clone().multiplyScalar(.4).add(V(0,.6*L,0)),hl);q.colonne=q.bassin.clone().slerp(q.torse,.5);
      const long=(L0.bassin+L0.colonne+L0.torse),f1=L0.bassin/long,f2=(L0.bassin+L0.colonne)/long;
      placer('bassin',P.bassin,q.bassin,L*f1);placer('colonne',P.bassin.clone().addScaledVector(tr,f1),q.colonne,L*(f2-f1));placer('torse',P.bassin.clone().addScaledVector(tr,f2),q.torse,L*(1-f2));
      const qt=P.rotTete||base('tete',(P.crane?P.crane.clone().sub(P.cou):V(0,1,0)).normalize().multiplyScalar(.6).add(V(0,.4,0)),lat.clone().multiplyScalar(.35).add(V(.65,0,0)));
      const bas=P.tete?P.c.clone().add(P.tete.clone().sub(P.c).normalize().multiplyScalar(L0.cou)):P.c.clone().add(V(0,L0.cou,.02)),bt=P.teteBase||bas,nq=bt.clone().sub(P.c);
      placer('cou',P.c,base('cou',nq,lat.clone().add(V(.5,0,0))),nq.length());placer('tete',bt,qt);
      for(const[s,g]of[['L','D'],['R','G']]){
        const S=P['s'+g],C=P['c'+g],W=P['p'+g],ep=P.c.clone().lerp(S,.2),eps=S.clone().sub(ep),b=C.clone().sub(S),a=W.clone().sub(C),qb=suit('bras'+s,b,q.torse),qa=suit('avant_bras'+s,a,qb);
        placer('epaule'+s,ep,suit('epaule'+s,eps,q.torse),eps.length());placer('bras'+s,S,qb,b.length());placer('avant_bras'+s,C,qa,a.length());
        const dg=P['m'+g]?a.clone().normalize().multiplyScalar(.6).add(W.clone().sub(P['m'+g]).normalize().multiplyScalar(-.4)):a;
        placer('gant'+s,W,suit('gant'+s,dg,qa));
        const H=P['h'+g],G=P['g'+g],F=P['a'+g],O=P['o'+g],cu=G.clone().sub(H),ti=F.clone().sub(G),qc=suit('cuisse'+s,cu,q.bassin),qi=suit('tibia'+s,ti,qc);
        placer('cuisse'+s,H,qc,cu.length());placer('tibia'+s,G,qi,ti.length());placer('pied'+s,F,suit('pied'+s,O?O.clone().sub(F):V(0,-.25,1),qi));
      }
    },
    // couleur du gant à la main g (G ou D) ; force de l'éclat entre 0 et 1
    gant(g,couleur,eclat=0){const m=mats[g==='D'?'gant_gauche':'gant_droit'];if(!m)return;m.color.set(couleur);if(m.emissive){m.emissive.set(eclat?couleur:'#000');m.emissiveIntensity=eclat}}
  };
}
