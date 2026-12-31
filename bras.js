import {creerProfondeur} from './profondeur.js?v=105';
// Avant-bras mesuré par la Joy-Con ET la caméra. La manette, serrée dans la main, tourne avec l'avant-bras : son gyroscope et
// la pesanteur donnent sa direction dans l'espace. L'image montre cette même direction à plat (gauche-droite, haut-bas).
// En comparant les deux en continu, on trouve comment la manette est tenue et où est la caméra ; la profondeur s'en déduit.
// Rien n'est additionné pendant des secondes : quelques mesures perdues ne faussent pas la suite.
const lon=Math.hypot,DEG=.07*Math.PI/180;
const mul=(a,b)=>[a[0]*b[0]-a[1]*b[1]-a[2]*b[2]-a[3]*b[3],a[0]*b[1]+a[1]*b[0]+a[2]*b[3]-a[3]*b[2],a[0]*b[2]-a[1]*b[3]+a[2]*b[0]+a[3]*b[1],a[0]*b[3]+a[1]*b[2]-a[2]*b[1]+a[3]*b[0]];
const tourner=(q,v)=>{const r=mul(mul(q,[0,...v]),[q[0],-q[1],-q[2],-q[3]]);return[r[1],r[2],r[3]]},inv=q=>[q[0],-q[1],-q[2],-q[3]];
const unite=v=>{const l=lon(...v)||1;return v.map(x=>x/l)};
const resoudre=(A,b)=>{const m=A.map((r,i)=>[...r,b[i]]);for(let i=0;i<3;i++){let p=i;for(let j=i+1;j<3;j++)if(Math.abs(m[j][i])>Math.abs(m[p][i]))p=j;[m[i],m[p]]=[m[p],m[i]];if(Math.abs(m[i][i])<1e-9)return null;for(let j=0;j<3;j++)if(j!==i){const k=m[j][i]/m[i][i];for(let c=i;c<4;c++)m[j][c]-=k*m[i][c]}}return m.map((r,i)=>r[3]/r[i])};
export function creerBras({retard=60}={}){
  let q=null,biais=[0,0,0],un=0,calme=0,aPrec=0,wPrec=[0,0,0],tp=0,H=[],obs=[],u=null,psi=0,err=1,rapports=[],dernier='',trou=0,qRef=null,debut=0,uCal=null;
  const a=t=>{if(!H.length)return null;let g=null;for(let i=H.length-1;i>=0;i--)if(H[i].t<=t){g=H[i];break}g=g||H[0];return Math.abs(g.t-t)<140?g:null};
  // direction de l'avant-bras : droite de l'écran, haut, vers la caméra
  const dir=(Q,p=psi,w=u)=>{const r=tourner(Q,w),c=Math.cos(p),s=Math.sin(p);return[c*r[0]+s*r[1],r[2],s*r[0]-c*r[1]]};
  const caler=t=>{
    // 1. tenue de la manette : la hauteur de l'avant-bras à l'image doit suivre la pesanteur, sans aucune dérive
    if(obs.length>=6){const A=[[0,0,0],[0,0,0],[0,0,0]],b=[0,0,0],u0=uCal||u||[0,0,0],k0=uCal?40:u?1.5:.05;
      for(const o of obs){const g=tourner(inv(o.q),[0,0,1]);for(let i=0;i<3;i++){b[i]+=o.p*g[i]*o.y;for(let j=0;j<3;j++)A[i][j]+=o.p*g[i]*g[j]}}
      for(let i=0;i<3;i++){A[i][i]+=k0;b[i]+=k0*u0[i]}
      // une composante perpendiculaire mal connue est choisie pour que l'axe ait une longueur de 1
      const s=resoudre(A,b);if(s&&lon(...s)>.3)u=unite(s)}
    if(!u)return;
    // 2. direction de la caméra : l'avant-bras vu à l'image, sur les dernières secondes
    const R=obs.filter(o=>t-o.t<5000),cout=p=>{let c=0,n=0;for(const o of R){const d=dir(o.q,p),k=o.p*Math.exp(-(t-o.t)/1800);c+=k*((d[0]-o.x)**2+(d[1]-o.y)**2+1*Math.min(0,d[2])**2);n+=k}return n?c/n:9};
    let m=psi,cm=cout(psi)-(debut?.004:0);for(let i=0;i<48;i++){const p=i*Math.PI/24,c=cout(p);if(c<cm){cm=c;m=p}}
    for(let pas=.06;pas>.004;pas/=2)for(const e of[-pas,pas]){const c=cout(m+e);if(c<cm){cm=c;m+=e}}
    psi=m;debut=1;err=Math.sqrt(Math.max(0,cm));
  };
  // Calibration : positions connues (bras tendus devant, garde…). On cherche la tenue de la manette qui les explique toutes.
  let poses=[];
  const conclure=()=>{
    if(poses.length<8)return false;let best=null;
    for(let i=0;i<72;i++){const p=i*Math.PI/36,c=Math.cos(p),s=Math.sin(p),A=[[.01,0,0],[0,.01,0],[0,0,.01]],b=[0,0,0];
      for(const o of poses)for(const[e,v]of[[[c,s,0],o.d[0]],[[0,0,1],o.d[1]],[[s,-c,0],o.d[2]]]){const g=tourner(inv(o.q),e);for(let j=0;j<3;j++){b[j]+=g[j]*v;for(let k=0;k<3;k++)A[j][k]+=g[j]*g[k]}}
      const w=resoudre(A,b);if(!w||lon(...w)<.4)continue;const n=unite(w);let co=0;for(const o of poses){const d=dir(o.q,p,n);co+=(d[0]-o.d[0])**2+(d[1]-o.d[1])**2+(d[2]-o.d[2])**2}
      co/=poses.length;if(!best||co<best.co)best={co,n,p}}
    if(!best)return false;u=best.n;uCal=best.n;psi=best.p;debut=1;err=Math.sqrt(best.co/2);obs=poses.map(o=>({t:o.t,q:o.q,x:o.d[0],y:o.d[1],p:1})).slice(-60);return true;
  };
  return{
    // pose(t, direction connue ou vue [droite, haut, vers la caméra]) ; conclure() renvoie vrai si la calibration a réussi
    pose(t,d){const h=a(t-retard);if(h&&h.f<.2)poses.push({t,q:h.q,d:unite(d)})},
    recommencer(){poses=[];uCal=null},conclure,get erreurPoses(){return err},
    // la manette est-elle tenue à la verticale ? (1 = parfaitement droite)
    get droite(){return q?Math.abs(tourner(inv(q),[0,0,1])[0]):0},
    capteur(t,b){
      const cle=b.join();if(cle===dernier)return;dernier=cle; // certaines manettes répètent trois fois la même mesure
      rapports.push(t);while(rapports.length&&t-rapports[0]>2000)rapports.shift();
      const ecart=tp?t-tp:0;tp=t;const A=lon(b[0],b[1],b[2]),W=lon(b[3]-biais[0],b[4]-biais[1],b[5]-biais[2])*DEG;
      if(W<.35&&Math.abs(A-aPrec)<A*.03)calme+=Math.min(60,Math.max(0,ecart));else calme=0;aPrec=A;
      if(calme>150&&A>500){un=un?un+(A-un)*.03:A;for(let i=0;i<3;i++)biais[i]+=(b[3+i]-biais[i])*.03}
      if(!un)return;const ac=[b[0]/un,b[1]/un,b[2]/un],n=lon(...ac),w=[0,1,2].map(i=>(b[3+i]-biais[i])*DEG);
      if(!q){q=n>.8&&n<1.2?(()=>{const[x,y,z]=ac.map(v=>v/n);return z<-.999?[0,1,0,0]:unite([1+z,y,-x,0])})():null;wPrec=w;return}
      const dt=Math.min(.15,Math.max(0,ecart/1000));if(ecart>150)trou=t;
      const wm=w.map((x,i)=>(x+wPrec[i])/2);wPrec=w;
      // la pesanteur corrige l'inclinaison : vite si la main est calme ou après un trou, pas du tout pendant un coup
      const f=Math.abs(n-1);if(f<.15){const g=tourner(inv(q),[0,0,1]),v=ac.map(x=>x/n),k=(t-trou<400?9:2.2)*(1-f/.15);wm[0]+=k*(v[1]*g[2]-v[2]*g[1]);wm[1]+=k*(v[2]*g[0]-v[0]*g[2]);wm[2]+=k*(v[0]*g[1]-v[1]*g[0])}
      const l=lon(...wm),s=l>1e-9?Math.sin(l*dt/2)/l:dt/2;q=unite(mul(q,[Math.cos(l*dt/2),wm[0]*s,wm[1]*s,wm[2]*s]));
      H.push({t,q,f});if(H.length>260)H.shift();
    },
    // x, y : avant-bras vu à l'image (coude → poignet), en longueurs d'avant-bras ; vis : visibilité de 0 à 1
    camera(t,x,y,vis){
      const h=a(t-retard),l=lon(x,y);if(!h||vis<.5||h.f>.6)return;if(l>1){x/=l;y/=l}
      const d=obs[obs.length-1];if(!d||t-d.t>=60){obs.push({t,q:h.q,x,y,p:vis*(1-h.f)});if(obs.length>220)obs.splice(1+Math.random()*80|0,1);caler(t)}
    },
    // direction estimée à l'instant t, ou null si la manette n'a rien envoyé récemment
    direction(t){if(!u||!debut)return null;const h=a(t-retard);return h?dir(h.q):null},
    // la main part-elle ? de 0 (posée) à 1 : vitesse de rotation et poussée des 80 dernières millisecondes
    vivacite(){const n=H.length-1;if(n<4)return 0;let i=n,f=0;while(i>0&&H[n].t-H[i].t<80){f=Math.max(f,H[i].f);i--}const a=H[n].q,b=H[i].q,c=Math.min(1,Math.abs(a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3])),w=2*Math.acos(c)/Math.max(.02,(H[n].t-H[i].t)/1000);return borne(Math.max((w-2)/6,(f-.4)/1.2),0,1)},
    figer(){qRef=q},
    orienter(v){if(!q||!qRef)return v;const c=Math.cos(psi),s=Math.sin(psi),w=[v[0]*c+v[2]*s,v[0]*s-v[2]*c,v[1]],r=tourner(mul(q,inv(qRef)),w);return[c*r[0]+s*r[1],r[2],s*r[0]-c*r[1]]},
    get ecart(){return err},get axe(){return u},get cap(){return psi},get obs(){return obs.length},get tEstime(){return H.length?H[H.length-1].t:0},
    get pret(){return!!u&&obs.length>=12&&err<.45},
    cadence(t){while(rapports.length&&t-rapports[0]>2000)rapports.shift();return rapports.length/2}
  };
}

// Mocap des deux bras. L'image donne la gauche-droite et la hauteur. La profondeur vient de la Joy-Con quand son signal est bon ;
// sinon, de la longueur des bras : un bras qui paraît plus court à l'image pointe vers la caméra.
const borne=(v,a,b)=>Math.max(a,Math.min(b,v)),med=l=>{l=l.filter(v=>v!=null).sort((a,b)=>a-b);return l.length?l[l.length>>1]:null};
export const ARTICULATIONS={G:[11,13,15],D:[12,14,16]};
export function creerMocap(aimant=null){
  const prof=creerProfondeur();
  const J={G:creerBras(),D:creerBras()},ref={G:{garde:.45,tendu:.92},D:{garde:.45,tendu:.92}},res={G:null,D:null};
  // Longueurs du bras et de l'avant-bras, en hauteurs de torse. Point de départ : proportions courantes ; ensuite le jeu
  // retient les plus grandes longueurs vues à l'image, car un os ne paraît entier que s'il est de profil.
  const DEPART=[.57,.54],vues={G:[[],[]],D:[[],[]]};let longs={G:[...DEPART],D:[...DEPART]},auto=false;const suite={G:[],D:[]};let taille=null,tp=0,tl=0,note=null;
  const plat=(P,a,b,asp)=>[(P[a].x-P[b].x)*asp,-(P[a].y-P[b].y)];
  const torse=(P,asp)=>[23,24].every(i=>P[i]&&P[i].v>.5)?lon((P[11].x+P[12].x-P[23].x-P[24].x)/2*asp,(P[11].y+P[12].y-P[23].y-P[24].y)/2):null;
  // Essai « poses de départ » : ce que l'image donnait poings contre les joues, puis bras tendus. Près de ces deux positions, on corrige
  // l'avancée vers sa valeur habituelle, mesurée sur des prises à deux caméras. Ailleurs, rien ne change.
  let retouche=null,poses=null,poseOn=false;const VRAI={avant:[.45,.95],arriere:[.54,.95]};
  const reposer=(c,o,brut)=>{const p=poses&&poses[c];if(!p)return;const w=VRAI[p.cote]||VRAI.avant,b=borne((brut-p.tendu)/.08+1,0,1),a=Math.exp(-(((brut-p.joues)/.08)**2))*(1-b),d=borne(a*(w[0]-p.joues)+b*(w[1]-p.tendu),-.25,.25);
    for(const k of['h','a']){const v=[o[k][0],o[k][1],o[k][2]+d],l=lon(...v)||1;o[k]=v.map(x=>x/l)}o.zh=o.h[2];o.za=o.a[2]};
  return{
    J,ref,res,
    // essais de « Moi en 3D » (poing.js) : retouche l'avancée d'un bras, juste avant l'aimant
    set retouche(f){retouche=f},get taille(){return taille},
    get poses(){return poses},set poses(p){poses=p&&['G','D'].every(c=>p[c]&&p[c].joues>-.3&&p[c].tendu>p[c].joues+.1&&p[c].tendu<=1)?p:null},
    get poseOn(){return poseOn},set poseOn(v){poseOn=!!v},
    // milieu des mesures prises depuis noter(), pour chaque main
    lireNotes(){const n=note;note=null;return n?{G:med(n.G),D:med(n.D)}:null},
    get longueurs(){return longs},
    image(t,P,asp,actif){
      const dt=borne((t-tp)/1000,.005,.2);tp=t;const h0=torse(P,asp),e=lon(...plat(P,11,12,asp)),v=h0||Math.max(e*1.85,taille||0);
      taille=taille==null?v:taille+(v-taille)*(1-Math.exp(-dt/.8));
      const apprend=t-tl>120;if(apprend)tl=t;
      const vu3=prof.image(t,P,asp,taille,longs);
      // Poings presque l'un sur l'autre à l'image : l'IA les confond facilement, la Joy-Con ne se trompe pas de main.
      const ecart=lon(...plat(P,15,16,asp))/taille,colle=borne((.27-ecart)/.1,0,1);
      for(const c of['G','D']){
        const[s,e,w]=ARTICULATIONS[c],B=J[c],ph=plat(P,e,s,asp).map(x=>x/taille),pa=plat(P,w,e,asp).map(x=>x/taille),vis=Math.min(P[w].v,P[e].v);
        if(apprend&&h0&&vis>.7)[ph,pa].forEach((p,i)=>{const l=vues[c][i],q=lon(...p);if(q>DEPART[i]*1.3)return;l.push(q);if(l.length>400)l.splice(Math.random()*l.length|0,1);
          if(l.length>=40){const o=l.slice().sort((a,b)=>a-b)[l.length*.96|0];longs[c][i]+=(borne(o,DEPART[i]*.88,DEPART[i]*1.16)-longs[c][i])*.03}});
        const[L1,L2]=longs[c],h=ph.map(x=>x/L1),a=pa.map(x=>x/L2),on=actif(c);if(on)B.camera(t,a[0],a[1],vis*(1-colle));
        // Direction de chaque os : 70 % notre IA de profondeur, 30 % l'ancien calcul (un bras qui paraît plus court pointe vers la caméra).
        const zo=v=>Math.sqrt(Math.max(0,1-v[0]**2-v[1]**2)),v3=vu3&&vu3[c],mele=(v,n)=>{const l=Math.max(1,lon(v[0],v[1])),o=[v[0]/l,v[1]/l,zo(v)],r=o.map((x,i)=>x*.3+n[i]*.7),m=lon(...r)||1;return r.map(x=>x/m)};
        const zh0=zo(h),zi0=zo(a);if(v3){const x=mele(h,v3.h),y=mele(a,v3.a);h[0]=x[0];h[1]=x[1];h[2]=x[2];a[0]=y[0];a[1]=y[1];a[2]=y[2]}
        const zh=v3?h[2]:zh0,zi=v3?a[2]:zi0,d=on&&B.pret?B.direction(t):null;
        // confiance dans la Joy-Con : cadence des mesures, et accord avec l'image ; main mal vue : la Joy-Con prend le relais
        const cad=on?B.cadence(t):0,sur=borne((.38-B.ecart)/.14,0,1),k=d?borne((cad-8)/14,0,1)*sur:0,cache=Math.max(colle,borne((.65-vis)/.3,0,1)),
          // la manette et l'image doivent montrer la même direction à plat ; sinon l'une des deux se trompe, et c'est rarement l'image
          accord=d?1-borne((lon(d[0]-a[0],d[1]-a[1])-.35)/.35,0,1)*(1-colle):0,kz=k*accord*(.6+.4*cache);
        const za=zi+((d?borne(d[2],-.2,1):0)-zi)*kz,brut=(L1*zh+L2*za)/(L1+L2),r=ref[c];
        if(note)note[c].push(brut);
        if(apprend&&auto&&vis>.6){const l=suite[c];l.push(brut);if(l.length>500)l.shift();
          if(l.length>=50&&l.length%5===0){const o=l.slice().sort((x,y)=>x-y),g=borne(o[o.length>>1],.36,.58),e=borne(o[o.length*.97|0]+.03,.78,.95);r.garde+=(g-r.garde)*.06;r.tendu+=(e-r.tendu)*.06}}
        const av=borne((brut-r.garde)/Math.max(.2,r.tendu-r.garde),-.2,1.15),o=res[c]&&t-res[c].t<300?res[c]:null,q=o?1-Math.exp(-dt/(Math.abs(av-o.av)>.25?.012:.05)):1;
        res[c]={t,net:!!v3,zh,za,h:[h[0],h[1],zh],a:[a[0],a[1],za],part:kz,cad,brut,av:o?o.av+(av-o.av)*q:av,dir:d&&k*accord>.3&&(vis<.4||colle>0)?d:null,dw:vis<.4?1:colle,aim:null};
        if(poseOn)reposer(c,res[c],brut);
        if(retouche&&vis>.1){const x=res[c],b0=(L1*x.zh+L2*x.za)/(L1+L2),b1=retouche(c,t,x,L1,L2,b0);if(b1!==b0){x.brut=b1;x.av=borne((b1-r.garde)/Math.max(.2,r.tendu-r.garde),-.2,1.15);x.dir=null;x.dw=0;x.net=true}}
        // Aimant : de combien déplacer le coude et le poing, en hauteurs de torse
        if(aimant&&aimant.force>0&&vis>.1){const b0=[...res[c].h],f0=[...res[c].a],n=v=>{const l=lon(...v)||1;return v.map(x=>x/l)},x=aimant.corriger(c,t,b0,f0,res[c].brut===brut?av:res[c].av),u=n(b0),w=n(f0),g=x.h.map((v,i)=>(v-u[i])*L1);res[c].aim={coude:g,poing:x.a.map((v,i)=>g[i]+(v-w[i])*L2)}}
      }
      return res;
    },
    // Pendant un combat, le jeu apprend tout seul la garde (position la plus fréquente) et l'allonge (les plus grandes avancées).
    get auto(){return auto},set auto(v){auto=v},
    // ce qu'il faut garder d'une partie à l'autre
    memoire(){return{ref,longs}},reprendre(m){if(!m)return;for(const c of['G','D']){const r=m.ref&&m.ref[c],l=m.longs&&m.longs[c];if(r&&r.garde>.1&&r.tendu>r.garde+.15&&r.tendu<=1)Object.assign(ref[c],{garde:r.garde,tendu:r.tendu});if(l&&l.length===2&&l.every((x,i)=>x>DEPART[i]*.8&&x<DEPART[i]*1.25)){longs[c][0]=l[0];longs[c][1]=l[1]}}},
    noter(){note={G:[],D:[]}},
    fixer(nom){const n=note;note=null;if(!n)return;for(const c of['G','D']){const m=med(n[c]);if(m==null)continue;if(nom==='tendu')ref[c].tendu=borne(m,.75,1);else ref[c].garde=borne(m,.15,ref[c].tendu-.25)}},
    // direction de l'avant-bras vue à l'image, supposée vers l'avant : sert de position connue pour calibrer la manette
    vue(P,asp,c){const[,e,w]=ARTICULATIONS[c],a=plat(P,w,e,asp).map(x=>x/(taille||1)/longs[c][1]);const l=lon(...a);if(l>1)return[a[0]/l,a[1]/l,0];return[a[0],a[1],Math.sqrt(1-l*l)]}
  };
}

// Poing ou coude mal vu : l'IA le fait parfois sauter d'un coup très loin, puis revenir. Aucune main ne va si vite.
// On garde alors la dernière bonne position, au plus 0,13 s ; si le point reste là-bas, c'est qu'il y est vraiment.
export function creerStable(){
  const m={};let compte=0;
  return{
    get sauts(){return compte},
    image(t,P,asp){
      const tor=[11,12,23,24].every(i=>P[i])?lon((P[11].x+P[12].x-P[23].x-P[24].x)/2*asp,(P[11].y+P[12].y-P[23].y-P[24].y)/2):0;if(tor<.05)return P;
      const Q=P.slice(),ox=(P[11].x+P[12].x)/2,oy=(P[11].y+P[12].y)/2;
      for(const i of[13,14,15,16]){
        const p=P[i],x=(p.x-ox)*asp/tor,y=(p.y-oy)/tor,o=m[i];if(!o||t-o.t>300||t<o.t){m[i]={x,y,t,h:0};continue}
        const dt=Math.max(16,t-o.t)/1000,v=lon(x-o.x,y-o.y)/dt,max=p.v>.5?1e9:8;
        if(v*dt>.22&&v>max&&(!o.h||t-o.h<130)){if(!o.h){o.h=t;compte++}Q[i]={...p,x:ox+o.x*tor/asp,y:oy+o.y*tor}}
        else m[i]={x,y,t,h:0};
      }
      return Q;
    }
  };
}
