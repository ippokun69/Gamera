// Comment le joueur se protège, vu par la caméra. Deux choses séparées :
//  - sa posture : tête, corps (tout, côté gauche, côté droit) ou bras relâchés. Le personnage la prend, et elle bloque ce qu'elle couvre.
//  - ses esquives : sa tête s'écarte franchement de sa place habituelle.
// Tout est mesuré en largeurs d'épaules. Les seuils viennent d'un vrai combat filmé.
const borne=(v,a,b)=>Math.max(a,Math.min(b,v));
export const SEUIL={cote:.42,bas:.42};
export const POSTURES=['tete','teteG','teteD','corps','corpsG','corpsD','relache'];
// Ce que couvre une posture face à une attaque. cote : le côté du joueur visé ('G', 'D', ou null si le coup arrive de face).
// Renvoie la part du coup qui passe : 1 rien n'est couvert, 0,08 parade parfaite.
export const couverture=(posture,corps,cote)=>{
  const zone=posture.startsWith('tete')?'tete':posture.startsWith('corps')?'corps':'',s=posture.slice(zone.length);
  if(zone!==(corps?'corps':'tete'))return 1;// Part des dégâts qui passe. Les deux mains protègent partout, mais un peu passe toujours. Un seul côté fermé : ce côté-là est
  // presque imperméable, l'autre est ouvert ; un coup droit au milieu passe à moitié.
  if(!s)return cote?.36:.28;if(!cote)return .5;return s===cote?.08:1;
};
export function creerDefense(){
  let N=null,der=0,age=0,L=0,cand='tete',tc=0;const y={G:.3,D:.1};
  const D={posture:'tete',cote:0,bas:0,quoi:null,t:-1e9,sens:0,lat:0,lisse:y};
  return{
    D,remise(){N=null;age=0;L=0;cand='tete';tc=0;Object.assign(D,{posture:'tete',cote:0,bas:0,quoi:null,t:-1e9,lat:0})},
    // P : les 33 points de l'image, déjà en miroir ; asp : largeur / hauteur de l'image ; frappe : un coup est en cours
    image(t,P,asp,frappe=false){
      const dt=borne((t-der)/1000,.005,.2);der=t;const g=P[11],d=P[12],nez=P[0];if(!g||!d||Math.min(g.v,d.v)<.4)return D;
      // l'écart des épaules à l'image varie quand on se tourne : on garde la plus grande valeur récente
      const l=Math.max(.02,Math.hypot((g.x-d.x)*asp,g.y-d.y));L=L?Math.max(l,L+(l-L)*Math.min(1,dt/6)):l;
      const ex=(g.x+d.x)/2,ey=(g.y+d.y)/2,x=(nez.x*.65+ex*.35)*asp/L,yy=(nez.y*.65+ey*.35)/L;age+=dt;
      const hg=P[23],hd=P[24],hv=hg&&hd&&Math.min(hg.v,hd.v)>.4,pen=hv?(ex-(hg.x+hd.x)/2)*asp/L:0;if(!N)N={x,y:yy,pen};
      let cx=x-N.x,cy=yy-N.y;
      // sa place habituelle : apprise vite au début, puis lentement, et presque pas pendant une esquive
      const loin=Math.abs(cx)>.25||Math.abs(cy)>.25,k=1-Math.exp(-dt/(age<1.2?.25:loin?3.2:1.1));N.x+=(x-N.x)*k;N.y+=(yy-N.y)*k;N.pen+=(pen-N.pen)*(1-Math.exp(-dt/(age<1.2?.25:9)));
      D.cote=cx;D.bas=cy;const avant=D.quoi;
      const q=cy>SEUIL.bas?'bas':cx<-SEUIL.cote?'gauche':cx>SEUIL.cote?'droite':null;
      D.quoi=frappe?null:q;if(D.quoi){if(D.quoi!==avant)D.debut=t;D.der=D.quoi;D.t=t}
      if(frappe||D.quoi==='bas')return D;
      // ---- la posture ---- hauteur de chaque poing sous les épaules (négatif : au-dessus), et décalage des deux mains
      let mx=0,n=0,ecart=0;const r=1-Math.exp(-dt/.05);
      for(const[c,i,e]of[['G',15,g],['D',16,d]]){const p=P[i];if(!p||p.v<.35)continue;y[c]+=((p.y-ey)/L-y[c])*r;const px=(p.x-ex)*asp/L;mx+=px;n++;ecart=Math.max(ecart,(c==='G'?-1:1)*px)}
      // côté : le buste penche et les mains suivent
      const lat=(pen-N.pen)*1.1+(n===2?(mx/2-.08)*.55:0);D.lat+=(lat-D.lat)*r;
      const m=(y.G+y.D)/2,h=Math.max(y.G,y.D),dif=y.G-y.D-.15,P_=D.posture,dansTete=P_.startsWith('tete'),cote=P_.slice(-1),s=c=>cote===c?.1:.32;
      let v;
      if(m>(P_==='relache'?1.22:1.36)||h>1.2&&ecart>.8)v='relache';
      else if(Math.abs(dif)>(/corps[GD]/.test(P_)?.38:.66)&&Math.min(y.G,y.D)<.55)v=dif>0?'corpsG':'corpsD';
      else{v=m<(dansTete?.72:.46)?'tete':'corps';if(D.lat<-s('G'))v+='G';else if(D.lat>s('D'))v+='D'}
      if(v!==cand){cand=v;tc=0}else tc+=dt;// une garde se tient : on attend qu'elle dure un peu avant de changer
      if(v!==P_&&tc>=(P_==='relache'?.05:.13))D.posture=v;
      return D;
    }
  };
}
