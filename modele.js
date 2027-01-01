// Fait bouger un modèle 3D (.glb) à partir des articulations du joueur ou d'une animation.
// Os reconnus : ceux d'Unreal et de Quaternius (pelvis, spine_01, upperarm_l…), ceux de Mixamo, ou les noms français.
// Les os sans rôle (doigts, bout du pied…) suivent leur parent. Les longueurs s'adaptent au joueur.
const CDN='https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js';
const COTES=['L','R'],NOMS={bassin:['pelvis','hips'],colonne:['spine01','spine'],torse:['spine02','spine1'],cou:['neck01','neck'],tete:['head']};
for(const s of COTES)Object.assign(NOMS,{['epaule'+s]:['clavicle','shoulder'],['bras'+s]:['upperarm','arm'],['avant_bras'+s]:['lowerarm','forearm'],['gant'+s]:['hand'],['cuisse'+s]:['thigh','upleg'],['tibia'+s]:['calf','leg'],['pied'+s]:['foot'],['orteil'+s]:['ball','toebase']});
const FACULTATIFS=/^(epaule|pied|orteil|colonne)/,simple=n=>n.replace(/^mixamorig:?/i,'').replace(/[._\s]/g,'').toLowerCase();
export async function chargerModele(T,source){
  const{GLTFLoader}=await import(CDN),l=new GLTFLoader(),g=await(typeof source==='string'?l.loadAsync(source):l.parseAsync(source,''));
  const V=(x,y,z)=>new T.Vector3(x,y,z),peaux=[];g.scene.updateMatrixWorld(true);g.scene.traverse(o=>{if(o.isSkinnedMesh)peaux.push(o)});
  if(!peaux.length)throw new Error('ce modèle n’a pas de squelette');
  // Os du fichier, puis rôle de chacun
  const parNom={},repos=new Map();for(const p of peaux)p.skeleton.bones.forEach((b,i)=>{parNom[simple(b.name)]=b;if(!repos.has(b))repos.set(b,p.skeleton.boneInverses[i].clone().invert())});
  const role={},R0={};for(const n in NOMS){const s=n.slice(-1),c=COTES.includes(s)&&!NOMS[n].includes(n)?s:'',l=c?NOMS[n].flatMap(x=>[x+c.toLowerCase(),(c==='L'?'left':'right')+x]):NOMS[n],b=[simple(n),...l].map(x=>parNom[x]).find(Boolean);if(b){role[n]=b;R0[n]=repos.get(b)}}
  const manque=Object.keys(NOMS).filter(n=>!R0[n]&&!FACULTATIFS.test(n));if(manque.length)throw new Error('il manque ces os : '+manque.slice(0,5).join(', '));
  const A0={};for(const n in R0)A0[n]=V().setFromMatrixPosition(R0[n]);
  const K=1/A0.brasL.distanceTo(A0.brasR),MI=A0.brasL.clone().lerp(A0.brasR,.5);
  const roleDe=new Map(Object.entries(role).map(([n,b])=>[b,n])),suiveurs=[...repos.keys()].filter(b=>!roleDe.has(b)).map(b=>{let p=b.parent;while(p&&!roleDe.has(p))p=p.parent;return[b,p?roleDe.get(p):'bassin']});
  // direction de chaque os au repos
  const fin={};for(const s of COTES)Object.assign(fin,{['epaule'+s]:'bras'+s,['bras'+s]:'avant_bras'+s,['avant_bras'+s]:'gant'+s,['cuisse'+s]:'tibia'+s,['tibia'+s]:'pied'+s,['pied'+s]:'orteil'+s});
  const TRONC=A0.cou.clone().sub(A0.bassin),D0={},L0={};
  for(const n in R0){const f=fin[n]&&A0[fin[n]];D0[n]=['bassin','colonne','torse','cou','tete'].includes(n)?TRONC.clone():n.startsWith('gant')?A0[n].clone().sub(A0['avant_bras'+n.slice(-1)]):f?f.clone().sub(A0[n]):V(0,1,0).transformDirection(R0[n]);L0[n]=f?f.distanceTo(A0[n])*K:0;D0[n].normalize()}
  const groupe=new T.Group(),gants={G:[],D:[]};
  // À quelle main tient ce gant ? On regarde l'os qui le porte le plus : les noms des objets peuvent être trompeurs.
  const roles=new Map([...roleDe,...suiveurs]),coteDe=p=>{
    const I=p.geometry.attributes.skinIndex,W=p.geometry.attributes.skinWeight,n={L:0,R:0};if(!I||!W)return null;
    for(let v=0;v<I.count;v+=Math.max(1,I.count/300|0))for(let k=0;k<4;k++){const r=roles.get(p.skeleton.bones[I.getComponent(v,k)])||'',c=r.slice(-1);if(c in n&&/^(gant|avant_bras)/.test(r))n[c]+=W.getComponent(v,k)}
    return n.L+n.R?(n.L>n.R?'D':'G'):null;
  };
  for(const p of peaux){
    p.frustumCulled=false;p.castShadow=true;p.receiveShadow=true;p.position.set(0,0,0);p.quaternion.identity();p.scale.set(1,1,1);
    // chaque gant a sa propre matière, pour s'éclairer seul ; vu en miroir, le gant gauche du modèle est à droite de l'écran
const c=/gant|glove/i.test(p.name+p.parent?.name)?coteDe(p):null;
    if(c){p.material=p.material.clone();gants[c].push({p,m:p.material,c:p.material.color.clone()})}
  }
  // Articulations intermédiaires (l'idée vient de MHR, le corps 3D de Meta) : au coude, à la hanche et au genou,
  // un os de plus fait la moitié de la rotation. Les points partagés entre deux os le suivent : le muscle garde son volume au lieu
  // de s'écraser. Rien à changer dans le fichier du modèle : c'est calculé au chargement.
  const demis=[];if(T.Skeleton){
    for(const s of COTES)demis.push({n:'demi_coude'+s,a:['bras'+s],b:['avant_bras'+s],pivot:'avant_bras'+s,k:.8},{n:'demi_hanche'+s,a:['bassin'],b:['cuisse'+s],pivot:'cuisse'+s,k:.8},{n:'demi_genou'+s,a:['cuisse'+s],b:['tibia'+s],pivot:'tibia'+s,k:.8});
    const neufs=new Map();for(const p of peaux){
      const S=p.skeleton,I=p.geometry.attributes.skinIndex,W=p.geometry.attributes.skinWeight;if(!I||!W)continue;const n0=S.bones.length;let sk=neufs.get(S);
      if(!sk){const os=demis.map(d=>{const b=d.os||(d.os=new T.Bone());b.matrixAutoUpdate=false;b.matrixWorldAutoUpdate=false;return b});sk=new T.Skeleton([...S.bones,...os],[...S.boneInverses.map(m=>m.clone()),...os.map(()=>new T.Matrix4())]);neufs.set(S,sk)}
      const rl=S.bones.map(b=>roles.get(b)||''),NI=new Uint16Array(I.count*4),NW=new Float32Array(I.count*4);
      for(let v=0;v<I.count;v++){
        let l=[];for(let k=0;k<4;k++){const w=W.getComponent(v,k);if(w>0)l.push([I.getComponent(v,k),w])}const t=l.reduce((s,x)=>s+x[1],0)||1;for(const x of l)x[1]/=t;
        demis.forEach((d,i)=>{const A=l.filter(x=>x[0]<n0&&d.a.includes(rl[x[0]])),B=l.filter(x=>x[0]<n0&&d.b.includes(rl[x[0]])),wa=A.reduce((s,x)=>s+x[1],0),wb=B.reduce((s,x)=>s+x[1],0),m=Math.min(wa,wb)*d.k;if(m<.01)return;for(const x of A)x[1]-=m*x[1]/wa;for(const x of B)x[1]-=m*x[1]/wb;l.push([n0+i,2*m])});
        l.sort((x,y)=>y[1]-x[1]);l=l.slice(0,4);const u=l.reduce((s,x)=>s+x[1],0)||1;l.forEach(([i,w],k)=>{NI[v*4+k]=i;NW[v*4+k]=w/u});
      }
      p.geometry.setAttribute('skinIndex',new T.BufferAttribute(NI,4));p.geometry.setAttribute('skinWeight',new T.BufferAttribute(NW,4));p.bind(sk,p.bindMatrix);
    }
  }
  for(const p of peaux)groupe.add(p);
  for(const b of repos.keys()){b.matrixAutoUpdate=false;b.matrixWorldAutoUpdate=false}
  const X=V(1,0,0),m1=new T.Matrix4(),m2=new T.Matrix4(),cadre=(d,r)=>{const y=d.clone().normalize(),x=r.clone().addScaledVector(y,-r.dot(y)).normalize();return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,x.clone().cross(y)))};
  const base=(n,d,r)=>cadre(d,r).multiply(cadre(D0[n],X).invert());
  const etire=(n,s)=>{const d=D0[n],k=s-1;return m2.set(1+k*d.x*d.x,k*d.x*d.y,k*d.x*d.z,0,k*d.y*d.x,1+k*d.y*d.y,k*d.y*d.z,0,k*d.z*d.x,k*d.z*d.y,1+k*d.z*d.z,0,0,0,0,1)};
  const G={},Q={},O={},placer=(n,pos,q,long)=>{
    if(!R0[n])return;const s=long&&L0[n]?Math.max(.55,Math.min(1.7,long/L0[n])):1,M=new T.Matrix4().compose(pos,q,V(K,K,K)).multiply(etire(n,s)).multiply(m1.makeTranslation(-A0[n].x,-A0[n].y,-A0[n].z));
    G[n]=M;Q[n]=q;O[n]=pos;role[n].matrixWorld.multiplyMatrices(M,R0[n]);
  };
  const roulis={G:0,D:0};
  const suit=(n,d,q)=>{const a=D0[n].clone().applyQuaternion(q);return new T.Quaternion().setFromUnitVectors(a.normalize(),d.clone().normalize()).multiply(q)};
  return{
    groupe,
    // tenue : change la couleur des matières dont le nom contient ce mot
    teindre(mot,couleur){for(const p of peaux)if(p.material&&p.material.name&&(mot.test?mot.test(p.material.name):p.material.name.includes(mot))){if(!p.userData.propre){p.material=p.material.clone();p.userData.propre=1;for(const g of['G','D'])for(const x of gants[g])if(x.p===p)x.m=p.material}p.material.color.set(couleur);for(const g of['G','D'])for(const x of gants[g])if(x.m===p.material)x.c.set(couleur)}},
    // P : articulations {c, bassin, tete, sG…oD}, D (main droite) du côté des x positifs ; rotTete et pouces sont facultatifs
    poser(P){
      const lat=P.sD.clone().sub(P.sG),hl=P.hD.clone().sub(P.hG),axe=P.c.clone().sub(P.bassin),q={},rel=(a,b)=>A0[b].clone().sub(A0[a]).multiplyScalar(K);
      q.torse=base('torse',axe,lat);q.bassin=base('bassin',axe.clone().multiplyScalar(.45).add(V(0,.55*axe.length(),0)),hl);q.colonne=q.bassin.clone().slerp(q.torse,.5);
      // Le dos garde sa courbe : chaque vertèbre part de la précédente, puis on répartit l'écart jusqu'aux épaules.
      const p1=P.bassin,milieu=A0.colonne?'colonne':'torse',p2=p1.clone().add(rel('bassin',milieu).applyQuaternion(q.bassin)),p3=A0.colonne?p2.clone().add(rel('colonne','torse').applyQuaternion(q.colonne)):p2.clone(),p4=P.c.clone().add(MI.clone().sub(A0.cou).multiplyScalar(-K).applyQuaternion(q.torse)),e=p4.clone().sub(p3.clone().add(rel('torse','cou').applyQuaternion(q.torse)));
      placer('bassin',p1,q.bassin);placer('colonne',p2.addScaledVector(e,.35),q.colonne);placer('torse',p3.addScaledVector(e,.75),q.torse);
      const dt=P.tete.clone().sub(P.c),qt=P.rotTete||base('tete',(P.crane?P.crane.clone().sub(P.cou):V(0,1,0)).normalize().multiplyScalar(.6).add(V(0,.4,0)),lat.clone().multiplyScalar(.2).add(V(.8*(P.face||1),0,0)));
      if(P.tourTete)qt.premultiply(P.tourTete); // tête tournée à la main
      const qc=base('cou',dt.clone().normalize().add(V(0,.6,0)),lat.clone().add(V(P.face||1,0,0)));placer('cou',p4,qc);placer('tete',p4.clone().add(rel('cou','tete').applyQuaternion(qc)),qt);
      // vue FPS : l'œil est à la place de la tête, on ne la dessine donc pas
      if(P.sansTete)G.tete=new T.Matrix4().makeScale(0,0,0).setPosition(p4),role.tete.matrixWorld.copy(G.tete);
      for(const[s,g]of[['L','D'],['R','G']]){
        const S=P['s'+g],C=P['c'+g],W=P['p'+g],ep=A0['epaule'+s]?P.c.clone().add(A0['epaule'+s].clone().sub(MI).multiplyScalar(K).applyQuaternion(q.torse)):S,eps=S.clone().sub(ep).add(V(0,0,1e-4)),b=C.clone().sub(S),a=W.clone().sub(C),qb=suit('bras'+s,b,q.torse),qa=suit('avant_bras'+s,a,qb);
        if(A0['epaule'+s])placer('epaule'+s,ep,suit('epaule'+s,eps,q.torse),eps.length());placer('bras'+s,S,qb,b.length());placer('avant_bras'+s,C,qa,a.length());
        const dg=P['m'+g]?a.clone().normalize().multiplyScalar(.6).add(W.clone().sub(P['m'+g]).normalize().multiplyScalar(-.4)):a;
        let qg=suit('gant'+s,dg,qa);
        // poing regardé par la caméra : le gant tourne sur l'axe de l'avant-bras, jusqu'à ce que l'index soit du bon côté
        const tp=P['t'+g],u=dg.clone().normalize();let but=0;if(tp){const m=V(0,0,1).applyQuaternion(qg),a=m.addScaledVector(u,-m.dot(u)),b=tp.v.clone().addScaledVector(u,-tp.v.dot(u));if(a.length()>.2&&b.length()>.35)but=Math.max(-2,Math.min(2,Math.atan2(a.clone().cross(b).dot(u),a.dot(b))))*tp.w;else but=roulis[g]}
        roulis[g]+=(but-roulis[g])*.2;if(Math.abs(roulis[g])>.01)qg=new T.Quaternion().setFromAxisAngle(u,roulis[g]).multiply(qg);
        // pose faite à la main : le gant tourné comme demandé, en radians [tourner le poing, poignet de côté, plier le poignet]
        const rg=P['r'+g];if(rg){const y=D0['gant'+s],z=V(0,0,1).addScaledVector(y,-y.z).normalize(),x=y.clone().cross(z),c=s==='L'?1:-1,tq=(v,r)=>new T.Quaternion().setFromAxisAngle(v,r);qg=qg.clone().multiply(tq(y,c*rg[0])).multiply(tq(z,c*rg[1])).multiply(tq(x,rg[2]))}
        placer('gant'+s,W,qg);
        const H=P['h'+g],G=P['g'+g],F=P['a'+g],O=P['o'+g],cu=G.clone().sub(H),ti=F.clone().sub(G),qk=suit('cuisse'+s,cu,q.bassin),qi=suit('tibia'+s,ti,qk);
        placer('cuisse'+s,H,qk,cu.length());placer('tibia'+s,G,qi,ti.length());if(A0['pied'+s])placer('pied'+s,F,suit('pied'+s,O?O.clone().sub(F):V(0,-.25,1),qi));
      }
      for(const c of COTES)if(R0['orteil'+c]){G['orteil'+c]=G['pied'+c]||G['tibia'+c];role['orteil'+c].matrixWorld.multiplyMatrices(G['orteil'+c],R0['orteil'+c])}
      for(const d of demis){const a=Q[d.a[d.a.length-1]]||Q[d.a[0]],b=Q[d.b[0]],o=O[d.pivot],r=A0[d.pivot];if(a&&b&&o&&r)d.os.matrixWorld.compose(o,a.clone().slerp(b,.5),V(K,K,K)).multiply(m1.makeTranslation(-r.x,-r.y,-r.z))}
      // vue FPS : seuls les bras se voient. Le buste est ramené derrière et sous la caméra, la peau de l'épaule file donc hors de l'image.
      if(P.sansTete){const cache=(n,p)=>{if(role[n]){G[n]=new T.Matrix4().makeScale(0,0,0).setPosition(p);role[n].matrixWorld.copy(G[n])}},bas=P.c.clone().add(V(0,-1,-.9));for(const n of['tete','cou','torse','colonne'])cache(n,bas);for(const[s,g]of[['L','D'],['R','G']])cache('epaule'+s,P['s'+g].clone().add(V(0,-.55,-.8)))}
      for(const[b,n]of suiveurs)if(G[n])b.matrixWorld.multiplyMatrices(G[n],repos.get(b));
    },
    // éclair de couleur sur le gant de la main g (G ou D), force entre 0 et 1
    gant(g,couleur,eclat=0){for(const{m,c}of gants[g]){if(eclat)m.color.set(couleur);else m.color.copy(c);m.emissive.set(eclat?couleur:'#000');m.emissiveIntensity=eclat}}
  };
}
