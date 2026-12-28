// Le calme du personnage libre (« Moi en 3D », et la fin d'un combat). Idée de l'auteur : si presque rien ne bouge à l'image, le
// personnage n'a pas de raison de bouger. La profondeur est devinée : elle peut sauter alors que la main est immobile. On regarde donc
// le mouvement vraiment vu à l'image, dans un même sens, et c'est lui qui donne le droit d'aller vite. Un vrai coup passe tout de suite.
const lon=Math.hypot,borne=(v,a,b)=>Math.max(a,Math.min(b,v));
export function creerCalme(){
  let H=[],t=0,F={},vif={G:0,D:0,corps:0},cache=0;
  // chemin utile : la distance vraiment parcourue en 0,13 s, comptée moins si le point n'a fait que trembler
  const elan=k=>{const a=H[0],b=H.at(-1),d=b.t-a.t;if(d<.02)return 0;let l=0;for(let i=1;i<H.length;i++)l+=lon(H[i][k][0]-H[i-1][k][0],H[i][k][1]-H[i-1][k][1]);const n=lon(b[k][0]-a[k][0],b[k][1]-a[k][1]);return l?n/d*(n/l):0};
  return{
    get vif(){return vif},get cache(){return cache},
    remise(){H=[];F={};vif={G:0,D:0,corps:0};cache=0},
    // main : ce que dit la Joy-Con de chaque main, de 0 (posée) à 1 (elle part) ; P : points de l'image ; larg : largeur des épaules, lissée
    image(dt,P,asp,larg,main){
      t+=dt;const x=i=>P[i].x*asp/larg,y=i=>P[i].y/larg,mx=(x(11)+x(12))/2,my=(y(11)+y(12))/2,q={t,c:[mx,my],l:[x(11)-x(12),y(11)-y(12)]};for(const i of[13,14,15,16])q[i]=[x(i)-mx,y(i)-my];
      H.push(q);while(H.length>2&&t-H[1].t>=.13)H.shift();
      const droit=(v,a,b)=>borne((v-a)/(b-a),0,1),poser=(k,v)=>{vif[k]=Math.max(v,vif[k]*Math.exp(-dt/.12))};
      // un point mal vu ne prouve pas grand-chose
      for(const[c,e,w]of[['G',13,15],['D',14,16]])poser(c,Math.max(droit(Math.max(elan(w)*borne((P[w].v-.15)/.4,.2,1),1.3*elan(e)*borne((P[e].v-.15)/.4,.2,1)),.45,2.2),main?.[c]||0));
      poser('corps',Math.max(droit(Math.max(elan('c'),elan('l')),.25,1.6),.45*Math.max(vif.G,vif.D)));
      // un poing devant le visage : le nez et les oreilles sont devinés, donc peu sûrs
      let d=9;for(const[e,w]of[[13,15],[14,16]]){const fx=x(w)+.25*(x(w)-x(e)),fy=y(w)+.25*(y(w)-y(e));d=Math.min(d,lon(fx-x(0),fy-y(0)),lon(x(w)-x(0),y(w)-y(0)))}
      const v=Math.max(borne((.75-d)/.25,0,1),borne((.7-Math.min(P[0].v,Math.max(P[7]?.v??1,P[8]?.v??1)))/.4,0,1));cache+=(v-cache)*(1-Math.exp(-dt/(v>cache?.05:.3)));
    },
    // facteur de lenteur pour ce qui se lit sur la tête et le buste : 1 si tout est clair, jusqu'à n fois plus lent
    lent(n){return 1+(n-1)*(1-vif.corps)*(.35+.65*cache)},
    // k : nom ; v : [x, y, z] visé ; qui : la partie du corps dont le mouvement fait foi
    filtrer(k,v,dt,qui){
      const o=F[k];if(!o)return F[k]=[...v];const g=vif[qui],tau=(a,b)=>a*Math.pow(b/a,g),q=1-Math.exp(-dt/tau(.13,.006)),z=1-Math.exp(-dt/tau(.38,.008));o[0]+=(v[0]-o[0])*q;o[1]+=(v[1]-o[1])*q;o[2]+=(v[2]-o[2])*z;return o;
    }
  };
}
