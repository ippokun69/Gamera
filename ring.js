// Le ring vu d'en haut : où sont le joueur et l'adversaire, comment ils se déplacent, et la caméra qui les suit.
// Unités : 1 = environ 45 cm. Les deux boxeurs se font toujours face. Rien ici ne dépend de la 3D : on peut le tester seul.
export const ECHELLE=1.45,BORD=5.1,PORTEE=2.95;
const VITESSE=3,PRES=1.98,GARDE=2.42,BONNE=2.5,SUIVRE=2.66,borne=(v,a,b)=>Math.max(a,Math.min(b,v)),lon=Math.hypot,doux=u=>{u=borne(u,0,1);return u*u*u*(u*(u*6-15)+10)};
// Ressort sans rebond : rejoint la valeur voulue en douceur, vitesse comprise. C'est lui qui rend la caméra fluide.
const ressort=(v=0)=>({v,d:0,vers(b,tau,dt){const w=2/tau,x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x),c=this.v-b,t=(this.d+w*c)*dt;this.d=(this.d-w*t)*e;this.v=b+(c+t)*e;return this.v},poser(b){this.v=b;this.d=0}});
export function creerRing(hasard=Math.random){
  const R={j:{x:0,z:-1.4,vx:0,vz:0},a:{x:0,z:1.4,vx:0,vz:0},dist:GARDE,angle:0,aPortee:true,t:0,manche:[0,0]};
  let ia={sens:1,vite:.7,ecart:GARDE,reste:1};
  const mesurer=()=>{const x=R.a.x-R.j.x,z=R.a.z-R.j.z;R.dist=Math.max(.01,lon(x,z));let a=Math.atan2(x,z);while(a-R.angle>Math.PI)a-=2*Math.PI;while(a-R.angle<-Math.PI)a+=2*Math.PI;R.angle=a;R.aPortee=R.dist<=PORTEE};
  // f : vers l'adversaire ; d : la droite du joueur, à l'écran
  const axes=()=>({f:[Math.sin(R.angle),Math.cos(R.angle)],d:[-Math.cos(R.angle),Math.sin(R.angle)]});
  const rouler=(p,vx,vz,tau,dt)=>{const k=1-Math.exp(-dt/tau);p.vx+=(vx-p.vx)*k;p.vz+=(vz-p.vz)*k;p.x+=p.vx*dt;p.z+=p.vz*dt;for(const n of['x','z'])if(Math.abs(p[n])>BORD){p[n]=Math.sign(p[n])*BORD;p['v'+n]=0}};
  // Sans joystick, les pieds du joueur se règlent seuls : il suit l'adversaire qui s'éloigne, jusqu'à la distance où tous les coups
  // portent. Entre les deux seuils il ne bouge pas : l'image reste calme.
  let suit=false,pas=0;
  const pieds=dt=>{
    if(R.dist>SUIVRE)suit=true;else if(R.dist<BONNE)suit=false;
    return pas+=((suit?borne(.3+(R.dist-BONNE)*5,0,2.6):0)-pas)*(1-Math.exp(-dt/.1));
  };
  // Et les deux boxeurs reviennent ensemble vers le milieu : personne ne reste coincé dans les cordes, leur distance ne change pas.
  const milieu=()=>{const x=(R.j.x+R.a.x)/2,z=(R.j.z+R.a.z)/2,l=lon(x,z),v=borne((l-.5)*.45,0,.9)/(l||1);return[-x*v,-z*v]};
  const maj=(dt,{manche=[0,0],seul=false,cible=false,ko=0,attaque=0,ecart=0}={})=>{
    R.t+=dt;let[mx,my]=manche;const m=lon(mx,my);if(m>1){mx/=m;my/=m}R.manche=[mx,my];const{f,d}=axes();
    // le joueur : le joystick pousse vers l'adversaire, en arrière ou sur les côtés ; on recule un peu moins vite
    if(ko>0)seul=false;if(!seul){suit=false;pas=0}const[mix,miz]=seul?milieu():[0,0];
    const av=seul?pieds(dt):my*(my<0?.85:1)*VITESSE,co=mx*VITESSE*.9;rouler(R.j,f[0]*av+d[0]*co+mix,f[1]*av+d[1]*co+miz,.11,dt);
    // l'adversaire : il tourne, avance, recule un instant, et revient toujours à portée pour échanger
    if((ia.reste-=dt)<=0){const h=hasard();ia={sens:hasard()<.5?-1:1,vite:h<.25?0:.4+hasard()*.9,ecart:h>.8?3.7:GARDE+hasard()*.25,reste:h>.8?.9:1.1+hasard()*1.8}}
    // attaque : 1 il s'approche en armant, 2 il s'est engagé et ne corrige plus sa distance : reculer marche
    const veut=(cible||attaque?Math.min(ia.ecart,GARDE+.1):ia.ecart)+(cible||attaque?Math.min(ecart,.05):ecart),e=R.dist-veut,app=ko>0||attaque===2?0:borne(e*2.2,-1.7,2.4),lat=ko>0||attaque===2?0:ia.sens*ia.vite*(cible||attaque?.5:1);
    rouler(R.a,-f[0]*app+d[0]*lat+mix,-f[1]*app+d[1]*lat+miz,.2,dt);
    // bloqué dans les cordes, il repart de l'autre côté
    if((Math.abs(R.a.x)>=BORD||Math.abs(R.a.z)>=BORD)&&ia.vite&&!ia.mur){ia.sens*=-1;ia.mur=true}
    mesurer();
    if(R.dist<PRES){const g=axes().f,p=(PRES-R.dist)/2;R.j.x-=g[0]*p;R.j.z-=g[1]*p;R.a.x+=g[0]*p;R.a.z+=g[1]*p;for(const q of[R.j,R.a])for(const n of['x','z'])q[n]=borne(q[n],-BORD,BORD);mesurer()}
  };
  // un coup reçu fait reculer l'adversaire
  const recul=force=>{const{f}=axes(),v=Math.min(2.6,.8+force*.22);R.a.vx+=f[0]*v;R.a.vz+=f[1]*v};
  // le coup final de l'arcade : il part en arrière d'un coup
  const envoler=v=>{const{f}=axes();R.a.vx+=f[0]*v;R.a.vz+=f[1]*v};
  // un coup encaissé fait reculer le joueur
  const pousse=v=>{const{f}=axes();R.j.vx-=f[0]*v;R.j.vz-=f[1]*v};
  // nouvel adversaire : il arrive de loin
  const arrivee=()=>{const{f}=axes();let k=6.5;for(const[n,i]of[['x',0],['z',1]])if(Math.abs(f[i])>.01)k=Math.min(k,((f[i]>0?BORD:-BORD)-R.j[n])/f[i]);k=Math.max(PRES,k);R.a.x=R.j.x+f[0]*k;R.a.z=R.j.z+f[1]*k;R.a.vx=R.a.vz=0;ia={sens:1,vite:.3,ecart:GARDE,reste:1.6};mesurer()};
  const reset=()=>{Object.assign(R.j,{x:0,z:-1.4,vx:0,vz:0});Object.assign(R.a,{x:0,z:1.4,vx:0,vz:0});R.angle=0;R.t=0;ia={sens:1,vite:.4,ecart:GARDE,reste:1.5};mesurer()};
  // Repère du joueur : il est au centre et regarde vers z. C'est le ring qui bouge autour de lui.
  const local=(x,z)=>{const dx=x-R.j.x,dz=z-R.j.z,s=Math.sin(R.angle),c=Math.cos(R.angle);return[dx*c-dz*s,dx*s+dz*c]};
  const monde=(x,z)=>{const s=Math.sin(R.angle),c=Math.cos(R.angle);return[R.j.x+x*c+z*s,R.j.z-x*s+z*c]};
  return Object.assign(R,{maj,recul,envoler,pousse,arrivee,reset,local,monde,axes});
}
// Les appuis : un pied reste planté au sol tant que le corps n'a pas trop bougé, puis il fait un pas. Un seul pied à la fois.
// repos : où le pied devrait être, dans le repère du joueur. Renvoie le décalage à ajouter, et la hauteur du pied.
export function creerAppuis(ring){
  const P={G:null,D:null};
  return{
    vider(){P.G=P.D=null},
    maj(dt,repos){
      const r={};
      for(const k of['G','D']){
        const o=k==='G'?'D':'G',[rx,rz]=repos[k],[x,z]=ring.monde(rx,rz);let p=P[k];if(!p||lon(p.x-x,p.z-z)>1.6)p=P[k]={x,z,pas:null,vx:0,vz:0,ox:x,oz:z};
        if(dt>0){const c=1-Math.exp(-dt/.08);p.vx+=((x-p.ox)/dt-p.vx)*c;p.vz+=((z-p.oz)/dt-p.vz)*c;p.ox=x;p.oz=z}
        const ec=lon(p.x-x,p.z-z);
        if(!p.pas&&ec>.2&&!(P[o]&&P[o].pas&&P[o].pas.u<.75)&&ec>=(P[o]&&!P[o].pas?lon(P[o].x-P[o].ox,P[o].z-P[o].oz)-.06:0))p.pas={u:0,x:p.x,z:p.z};
        let h=0;if(p.pas){const q=p.pas;q.u=Math.min(1,q.u+dt/.17);const e=doux(q.u),v=lon(p.vx,p.vz),a=Math.min(.09,v?.32/v:.09);p.x=q.x+(x+p.vx*a-q.x)*e;p.z=q.z+(z+p.vz*a-q.z)*e;h=Math.sin(Math.PI*q.u)*Math.min(.2,.07+ec*.2);if(q.u>=1)p.pas=null}
        const[lx,lz]=ring.local(p.x,p.z);r[k]=[lx-rx,h,lz-rz];
      }
      return r;
    }
  };
}
// La caméra : elle tourne autour d'un point situé entre les deux boxeurs. Tout passe par des ressorts, donc aucun à-coup.
export function creerCamera(ring){
  const X=ressort(),Z=ressort(),A=ressort(),L=ressort(7.2),H=ressort(2.1),Y=ressort(-1.05),F=ressort(38),I=ressort();let elan=0,t=0,intro=9,ko=0,pret=false,av=0,ap=0;
  return{
    debut(){pret=false;intro=0;ko=0;elan=0},
    // un coup qui touche rapproche la caméra un court instant
    choc(f=1){elan=Math.min(1.6,elan+f)},
    maj(dt,{finKo=0,large=1.78,face=false,chute=0,cote=1}={}){
      t+=dt;intro+=dt;elan*=Math.exp(-dt/.16);ko=finKo>0?ko+dt:0;
      const k=1-doux(intro/3.1),q=ko>0?doux(ko/1.5):0,[px,pz]=face?ring.monde(-.9,.2):chute>0?ring.monde(0,-1.1):ring.monde(.1*cote,ring.dist*(.5+.28*q)),rec=(large<1.3?(1.3-large)*4.6:0)+(chute>0?1.8:0);
      // cote : 1 = derrière son épaule droite, -1 = derrière la gauche (essai du téléphone sur le côté)
      // angle mesuré depuis le dos du joueur ; il respire lentement et accompagne les pas de côté
      // la caméra anticipe la rotation, pour que l'adversaire ne passe jamais derrière le dos du joueur
      if(!pret)ap=ring.angle;if(dt>0)av+=((ring.angle-ap)/dt-av)*(1-Math.exp(-dt/.12));ap=ring.angle;
      const az=ring.angle+av*.42+.58*cote+.07*Math.sin(t*.31)+ring.manche[0]*.14+(k*2.3+q*1.2)*cote+(face?2.35:0),l=7.7+(ring.dist-2.8)*.85+rec+k*1.1-q*.5,h=2.45+.12*Math.sin(t*.23)-k*1.4-q*1.7,y=-1.05-q*.75-(chute>0?1.1:0);
      if(!pret){pret=true;X.poser(px);Z.poser(pz);A.poser(az);L.poser(l);H.poser(h);Y.poser(y);I.poser(0)}
      X.vers(px,.28,dt);Z.vers(pz,.28,dt);A.vers(az,k>0?.25:.42,dt);if(!k&&!q&&!face)A.v=ring.angle+cote*Math.max(.36,Math.min(1.05,(A.v-ring.angle)*cote));L.vers(l,.5,dt);H.vers(h,.5,dt);Y.vers(y,.45,dt);I.vers(-ring.manche[0]*.02,.4,dt);
      // caméra tenue à la main : à peine visible, mais l'image reste vivante
      const m=.028,ox=m*(Math.sin(t*1.13)+.5*Math.sin(t*2.7+1)),oy=m*(Math.sin(t*.93+2)+.5*Math.sin(t*2.3)),d=L.v-elan*.42;
      const wx=X.v-Math.sin(A.v)*d,wz=Z.v-Math.cos(A.v)*d,[cx,cz]=ring.local(wx,wz),[vx,vz]=ring.local(X.v,Z.v);
      return{x:cx+ox,y:Y.v+H.v+oy,z:cz,vx,vy:Y.v,vz,champ:38-elan*2.2-q*4,roulis:I.v,monde:[wx,wz]};
    }
  };
}
