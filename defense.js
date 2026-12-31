// Comment le joueur se protège, vu par la caméra. Deux choses séparées :
//  - sa posture : garde normale, garde renforcée, un côté de la tête, le ventre, un côté du corps, ou bras relâchés. Le personnage la prend, et elle bloque ce qu'elle couvre.
//  - ses esquives : sa tête s'écarte franchement de sa place habituelle.
// Tout est mesuré en largeurs d'épaules. Les seuils viennent d'un vrai combat filmé.
const borne=(v,a,b)=>Math.max(a,Math.min(b,v));
export const SEUIL={cote:.42,bas:.42,tenu:.3};
// de combien les mains doivent descendre sous leur place habituelle pour couvrir le ventre
const VENTRE=.22;
// garde : la garde normale, celle de base. tete : renforcée, les deux gants montés sur le visage. teteG / teteD : une main à la tempe.
// corps : les deux mains sur le ventre. corpsG / corpsD : le buste penché, le coude baissé sur les côtes. relache : bras tombés.
// Part des dégâts qui passe quand même. cote : le côté du joueur visé ('G', 'D', ou null si le coup arrive de face).
// Plus la protection est ciblée, plus elle est solide ; la garde normale n'arrête presque rien.
const PASSE={ // [de face, du bon côté, de l'autre côté] à la tête, puis au corps
  garde:[[.8,.8,.8],[.9,.9,.9]],
  tete:[[.32,.38,.38],[1,1,1]],
  cote:[[.42,.08,.75],[.95,.95,.95]],
  corps:[[1,1,1],[.42,.48,.48]],
  corpsCote:[[.85,.85,.85],[.38,.12,.68]],
  relache:[[1,1,1],[1,1,1]]
};
export const couverture=(posture,corps,cote)=>{
  const s=/[GD]$/.test(posture)?posture.slice(-1):null,p=PASSE[s?(posture.startsWith('tete')?'cote':'corpsCote'):posture]||PASSE.garde;
  return p[corps?1:0][!cote?0:!s||s===cote?1:2];
};
// Ce qui passe vraiment quand le coup arrive. ventre : les deux bras viennent d'être vus devant le ventre, même si la posture n'a pas
// encore eu le temps de changer.
export const passeAuContact=(posture,corps,cote,ventre=false)=>{const p=couverture(posture,corps,cote);return corps&&ventre?Math.min(p,couverture('corps',true,cote)):p};
export function creerDefense(){
  let N=null,der=0,age=0,L=0,cand='garde',tc=0,ref=.4;const y={G:.4,D:.4},ch={G:.7,D:.7};
  const D={posture:'garde',vraie:'garde',cote:0,bas:0,quoi:null,t:-1e9,sens:0,lat:0,lisse:y,tVentre:-1e9,derCote:0,baisse:false,tient:null};
  return{
    D,remise(){N=null;age=0;L=0;cand='garde';tc=0;ref=.4;Object.assign(D,{posture:'garde',vraie:'garde',cote:0,bas:0,quoi:null,t:-1e9,lat:0,tVentre:-1e9,derCote:0,baisse:false,tient:null})},
    // P : les 33 points de l'image, déjà en miroir ; asp : largeur / hauteur de l'image ; frappe : un coup est en cours
    image(t,P,asp,frappe=false){
      const dt=borne((t-der)/1000,.005,.2);der=t;const g=P[11],d=P[12],nez=P[0];if(!g||!d||Math.min(g.v,d.v)<.4)return D;
      // l'écart des épaules à l'image varie quand on se tourne : on garde la plus grande valeur récente
      const l=Math.max(.02,Math.hypot((g.x-d.x)*asp,g.y-d.y));L=L?Math.max(l,L+(l-L)*Math.min(1,dt/6)):l;
      const ex=(g.x+d.x)/2,ey=(g.y+d.y)/2,x=(nez.x*.65+ex*.35)*asp/L,yy=(nez.y*.65+ey*.35)/L;age+=dt;
      const hg=P[23],hd=P[24],hv=hg&&hd&&Math.min(hg.v,hd.v)>.4,pen=hv?(ex-(hg.x+hd.x)/2)*asp/L:0;if(!N)N={x,y:yy,pen};
      let cx=x-N.x,cy=yy-N.y;
      // sa place habituelle : apprise vite au début, puis lentement, et presque pas pendant une esquive
      const loin=Math.abs(cx)>.25||Math.abs(cy)>.25,k=1-Math.exp(-dt/(age<1.2?.25:loin?3.2:1.1));N.x+=(x-N.x)*k;N.y+=(yy-N.y)*(cy>SEUIL.bas?1-Math.exp(-dt/9):k);// baissé, il peut y rester et frapper de là : sa hauteur debout ne s'oublie que très lentement
      N.pen+=(pen-N.pen)*(1-Math.exp(-dt/(age<1.2?.25:9)));
      D.cote=cx;D.bas=cy;// tient : la position où son corps reste, même pendant ses coups. On en sort un peu plus tard qu'on y entre, pour ne pas hésiter.
      const T=D.tient;D.tient=cy>(T==='bas'?SEUIL.tenu:SEUIL.bas)?'bas':cx<-(T==='gauche'?SEUIL.tenu:SEUIL.cote)?'gauche':cx>(T==='droite'?SEUIL.tenu:SEUIL.cote)?'droite':null;D.baisse=D.tient==='bas';const avant=D.quoi;
      const q=cy>SEUIL.bas?'bas':cx<-SEUIL.cote?'gauche':cx>SEUIL.cote?'droite':null;
      D.quoi=frappe?null:q;if(D.quoi){if(D.quoi!==avant)D.debut=t;D.der=D.quoi;D.derCote=cx;D.t=t}
      // ---- les deux bras devant le ventre, à l'instant ---- jugé sans attendre, même juste après un geste vif : baisser les bras d'un
      // coup en est un. C'est ce qui compte quand l'attaque arrive. Le seuil suit la hauteur habituelle de ses mains.
      const mg=P[15],md=P[16];if(mg&&md&&Math.min(mg.v,md.v)>=.35){const a=(mg.y-ey)/L,b=(md.y-ey)/L,m=(a+b)/2,s=borne(ref+VENTRE,.7,.88);if(m>s&&Math.min(a,b)>s-.27&&!(m>1.45&&(md.x-mg.x)*asp/L>.85))D.tVentre=t}
      // ---- la posture ---- vraie : ce que l'image montre, même pendant un coup ; elle seule compte quand l'attaque arrive, pour qu'une garde
      // montée juste après un coup protège. posture : celle du personnage, gelée tant que son coup se joue. hauteur de chaque poing sous les épaules (négatif : au-dessus), écart des mains, coude contre la hanche
      let n=0;const px={G:-.2,D:.4},r=1-Math.exp(-dt/.05);
      for(const[c,i,e,h]of[['G',15,13,hg],['D',16,14,hd]]){const p=P[i],q=P[e];if(p&&p.v>=.35){y[c]+=((p.y-ey)/L-y[c])*r;px[c]=(p.x-ex)*asp/L;n++}if(q&&hv&&q.v>=.35)ch[c]+=((h.y-q.y)/L-ch[c])*r}
      const lat=pen-N.pen;D.lat+=(lat-D.lat)*r;
      const m=(y.G+y.D)/2,h=Math.max(y.G,y.D),b=Math.min(y.G,y.D),large=n===2?px.D-px.G:0,P_=D.vraie,est=p=>P_===p;
      // la hauteur habituelle de ses mains en garde, apprise en continu : la garde renforcée se juge par rapport à elle
      if(est('garde')&&Math.abs(D.lat)<.2&&m>-.1&&m<.8)ref+=(m-ref)*(1-Math.exp(-dt/5));
      const haut=borne(ref-.33,-.2,.12)+(est('tete')?.13:0),penche=c=>(c==='G'?-1:1)*D.lat>(est('corps'+c)?.2:.32)&&ch[c]<(est('corps'+c)?.78:.68);
      let v='garde';
      if(m>(est('relache')?1.3:1.45)&&(large>.85||b>1.5))v='relache';
      else if(m<haut&&h<.28)v='tete';
      // une seule main à la tempe, l'autre reste plus bas
      else if(y.G<(est('teteG')?0:-.14)&&y.D-y.G>(est('teteG')?.4:.6))v='teteG';
      else if(y.D<(est('teteD')?0:-.14)&&y.G-y.D>(est('teteD')?.4:.6))v='teteD';
      else if(penche('G'))v='corpsG';else if(penche('D'))v='corpsD';
      else if(m>(est('corps')?.78:.95)&&b>(est('corps')?.5:.68))v='corps';
      if(v!==cand){cand=v;tc=0}else tc+=dt;// une garde se tient : on attend qu'elle dure un peu avant de changer
      if(v!==P_&&tc>=(P_==='relache'?.05:v==='garde'?.16:.1))D.vraie=v;
      if(!frappe)D.posture=D.vraie;return D;
    }
  };
}
