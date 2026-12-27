// Comment le joueur se défend, vu par la caméra : où sont ses poings, et si sa tête s'écarte de sa place habituelle.
// On ne cherche pas un geste parfait : seulement quelques signaux nets. Tout est mesuré en largeurs d'épaules.
const borne=(v,a,b)=>Math.max(a,Math.min(b,v));
export const SEUIL={cote:.42,bas:.42};
export function creerDefense(){
  let N=null,der=0,age=0,L=0;const D={garde:'haute',cote:0,bas:0,quoi:null,t:-1e9,sens:0,poings:0};
  return{
    D,remise(){N=null;age=0;L=0;Object.assign(D,{garde:'haute',cote:0,bas:0,quoi:null,t:-1e9,sens:0})},
    // P : les 33 points de l'image, déjà en miroir ; asp : largeur / hauteur de l'image ; frappe : un coup est en cours
    image(t,P,asp,frappe=false){
      const dt=borne((t-der)/1000,.005,.2);der=t;const g=P[11],d=P[12],nez=P[0];if(!g||!d||Math.min(g.v,d.v)<.4)return D;
      // l'écart des épaules à l'image varie quand on se tourne : on garde la plus grande valeur récente
      const l=Math.max(.02,Math.hypot((g.x-d.x)*asp,g.y-d.y));L=L?Math.max(l,L+(l-L)*Math.min(1,dt/6)):l;
      const x=(nez.x*.65+(g.x+d.x)/2*.35)*asp/L,y=(nez.y*.65+(g.y+d.y)/2*.35)/L;age+=dt;if(!N)N={x,y};
      let cx=x-N.x,cy=y-N.y;
      // sa place habituelle : apprise vite au début, puis lentement, et presque pas pendant une esquive
      const loin=Math.abs(cx)>.25||Math.abs(cy)>.25,k=1-Math.exp(-dt/(age<1.2?.25:loin?3.2:1.1));N.x+=(x-N.x)*k;N.y+=(y-N.y)*k;
      D.cote=cx;D.bas=cy;const avant=D.quoi;
      const q=cy>SEUIL.bas?'bas':cx<-SEUIL.cote?'gauche':cx>SEUIL.cote?'droite':null;
      D.quoi=frappe?null:q;if(D.quoi){if(D.quoi!==avant)D.debut=t;D.der=D.quoi;D.t=t}
      // les poings : devant le visage, devant le ventre, ou loin du corps
      const h=[[15,g],[16,d]].map(([i,e])=>P[i]&&P[i].v>.35?(P[i].y-(g.y+d.y)/2)/L:null).filter(v=>v!=null);
      if(h.length){const m=h.reduce((a,b)=>a+b)/h.length;D.poings+=(m-D.poings)*(1-Math.exp(-dt/.06));D.garde=D.poings>1.05?'ouverte':D.poings>(D.garde==='basse'?.45:.6)?'basse':'haute'}
      return D;
    }
  };
}
