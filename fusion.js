// Fusion Joy-Con + caméra pour une main. La caméra voit la gauche, la droite et la hauteur ; la Joy-Con mesure 200 fois
// par seconde l'accélération et la rotation. En comparant les deux, on trouve vers où est la caméra : on obtient alors
// le mouvement vers l'avant, que la caméra seule ne voit pas. Unités : mètres et secondes.
const lon=Math.hypot,G0=9.81,DEG=.07*Math.PI/180,TAU=1.5,SEUIL=1.5,PORTEE=.45,RETARDS=[20,50,80,110,140];
const mul=(a,b)=>[a[0]*b[0]-a[1]*b[1]-a[2]*b[2]-a[3]*b[3],a[0]*b[1]+a[1]*b[0]+a[2]*b[3]-a[3]*b[2],a[0]*b[2]-a[1]*b[3]+a[2]*b[0]+a[3]*b[1],a[0]*b[3]+a[1]*b[2]-a[2]*b[1]+a[3]*b[0]];
export const tourner=(q,v)=>{const r=mul(mul(q,[0,...v]),[q[0],-q[1],-q[2],-q[3]]);return[r[1],r[2],r[3]]};
export const inverse=q=>[q[0],-q[1],-q[2],-q[3]];
export{mul};
export function creerFusion(){
  let q=null,biais=[0,0,0],un=0,aPrec=0,calme=0,tp=0,v=[0,0,0],p=0,H=[],cam=[],S=RETARDS.map(()=>({ee:1e-6,en:0,nn:1e-6,xe:0,xn:0,xx:1e-6})),angle=0,conf=0,qGarde=null,garde2=null,immobile=0,fige=false,biaisFixe=false,age=0,oubli=.999;
  const vitesseA=t=>{if(!H.length||t<H[0].t||t>H[H.length-1].t+12)return null;let a=0,b=H.length-1;while(b-a>1){const m=(a+b)>>1;H[m].t<=t?a=m:b=m}return H[a]};
  const axes=()=>{const c=Math.cos(angle),s=Math.sin(angle);return{d:[c,s],av:[-s,c]}};
  return{
    // b : six nombres bruts de la manette (accélération puis rotation) ; t en ms
    capteur(t,b){
      const dt=Math.min(.03,Math.max(.001,(t-tp)/1000)),premier=!tp||t-tp>300;tp=t;
      const A=lon(b[0],b[1],b[2]),W=lon(b[3]-biais[0],b[4]-biais[1],b[5]-biais[2])*DEG;
      if(W<.35&&Math.abs(A-aPrec)<A*.03)calme+=dt;else calme=0;aPrec=A;
      if(calme>.2&&A>500){un=un?un+(A-un)*.02:A;for(let i=0;i<3;i++)biais[i]+=(b[3+i]-biais[i])*.01}
      // Sur une minute, une main ne tourne pas toujours dans le même sens : la rotation moyenne est donc le défaut du capteur.
      if(!biaisFixe&&W<3)for(let i=0;i<3;i++)biais[i]+=(b[3+i]-biais[i])*dt/Math.min(30,6+age);age+=dt;
      if(!un)return;const a=[b[0]/un,b[1]/un,b[2]/un],w=[0,1,2].map(i=>(b[3+i]-biais[i])*DEG);
      if(!q||premier){const n=lon(...a),u=a.map(x=>x/n);q=u[2]<-.999?[0,1,0,0]:(()=>{const r=[1+u[2],u[1],-u[0],0],l=lon(...r);return r.map(x=>x/l)})();v=[0,0,0];p=0;H=[];return}
      // la pesanteur corrige doucement l'inclinaison quand la main n'accélère pas
      const n=lon(...a);if(Math.abs(n-1)<.12){const g=tourner(inverse(q),[0,0,1]),u=a.map(x=>x/n),k=1.2;w[0]+=k*(u[1]*g[2]-u[2]*g[1]);w[1]+=k*(u[2]*g[0]-u[0]*g[2]);w[2]+=k*(u[0]*g[1]-u[1]*g[0])}
      const th=lon(...w)*dt,s=th>1e-9?Math.sin(th/2)/(th/dt):dt/2;q=mul(q,[Math.cos(th/2),w[0]*s,w[1]*s,w[2]*s]);const l=lon(...q);q=q.map(x=>x/l);
      const m=tourner(q,a);m[2]-=1;
      immobile=Math.abs(n-1)<.07&&lon(...w)<.6?immobile+dt:0;
      for(let i=0;i<3;i++)v[i]=immobile>.08?v[i]*Math.exp(-dt/.04):v[i]*Math.exp(-dt/TAU)+m[i]*G0*dt;
      const{av}=axes(),vf=v[0]*av[0]+v[1]*av[1];p=Math.max(-.25,Math.min(.8,p+vf*dt));
      H.push({t,v:[...v],p,q});if(H.length>400)H.shift();
    },
    // Position de la main vue par la caméra (mètres : x vers la droite de l'écran, y vers le haut), t en ms
    camera(t,x,y){
      const d=cam[cam.length-1];cam.push({t,x,y,hx:0});if(cam.length>6)cam.shift();if(!d||t-d.t>200||cam.length<3){return}
      const c=cam[cam.length-1],e=cam[cam.length-3],vx=(c.x-e.x)/((c.t-e.t)/1000),dt=(c.t-d.t)/1000;c.vx=vx;c.hx=Math.exp(-dt/TAU)*(d.hx+(vx-(d.vx??vx)));
      const tm=(c.t+e.t)/2;if(Math.abs(c.hx)>SEUIL||lon(v[0],v[1])>SEUIL*1.5)RETARDS.forEach((r,i)=>{const h=vitesseA(tm-r);if(!h)return;const z=S[i],k=oubli;for(const n in z)z[n]*=k;z.ee+=h.v[0]**2;z.en+=h.v[0]*h.v[1];z.nn+=h.v[1]**2;z.xe+=c.hx*h.v[0];z.xn+=c.hx*h.v[1];z.xx+=c.hx**2});
      let best=null;for(const z of S){const det=z.ee*z.nn-z.en**2;if(det<1e-3*z.ee*z.nn)continue;const a=(z.xe*z.nn-z.xn*z.en)/det,b=(z.xn*z.ee-z.xe*z.en)/det,r=(a*z.xe+b*z.xn)/z.xx;if(!best||r>best.r)best={r,a,b,poids:z.xx}}
      if(!fige&&best&&best.poids>1.5){angle=Math.atan2(best.b,best.a);conf=Math.max(0,Math.min(1,best.r))}
      // Main immobile à sa place de garde : l'avancée revient à zéro, pour que l'erreur ne s'accumule pas. Vu de face, un bras
      // gardé tendu est presque au même endroit : quand l'avancée est grande, on corrige donc seulement très lentement.
      if(garde2&&immobile>.12&&lon(x-garde2[0],y-garde2[1])<.09)p*=Math.exp(-(t-d.t)/1000/(p>PORTEE*.4?5:.25));
    },
    // Relecture d'un enregistrement : défaut du gyroscope déjà connu, et mémoire de toute la séance.
    get biais(){return[...biais]},regler(o){if(o.biais){biais=[...o.biais];biaisFixe=true}if(o.oubli)oubli=o.oubli},
    garde(x,y){garde2=[x,y];p=0;qGarde=q},
    fixer(a,c=1){angle=a;conf=c;fige=true},
    get angle(){return angle},get confiance(){return conf},get pret(){return!!q&&conf>.45},
    // 0 = garde, 1 = bras tendu
    avance:()=>q&&conf>.45?Math.max(-.2,Math.min(1.25,p/PORTEE)):null,
    // vitesse (droite, haut, avant) à un instant donné, en m/s
    vitesse(t){const h=vitesseA(t);if(!h)return null;const{d,av}=axes();return[h.v[0]*d[0]+h.v[1]*d[1],h.v[2],h.v[0]*av[0]+h.v[1]*av[1]]},
    // rotation de la main depuis la garde, appliquée à un vecteur (droite, haut, avant)
    orienter(u){if(!q||!qGarde)return u;const{d,av}=axes(),w=[u[0]*d[0]+u[2]*av[0],u[0]*d[1]+u[2]*av[1],u[1]],r=tourner(mul(q,inverse(qGarde)),w);return[r[0]*d[0]+r[1]*d[1],r[2],r[0]*av[0]+r[1]*av[1]]}
  };
}

// Main vue par la caméra, en mètres (une largeur d'épaules vaut environ 38 cm).
export function creerRepere(){
  let larg=null,tp=0;
  return(P,asp,t)=>{const l=lon((P[11].x-P[12].x)*asp,P[11].y-P[12].y);larg=larg==null?l:larg+(l-larg)*(1-Math.exp(-Math.min(200,t-tp)/2000));tp=t;const u=.38/Math.max(.03,larg);return{G:P[15].v<.4?null:[P[15].x*asp*u,-P[15].y*u],D:P[16].v<.4?null:[P[16].x*asp*u,-P[16].y*u]}};
}
