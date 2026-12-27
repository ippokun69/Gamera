// Joy-Con (Switch, première génération) par WebHID : accéléromètre et gyroscope de chaque main, boutons, vibration.
// Protocole : https://github.com/dekuNukem/Nintendo_Switch_Reverse_Engineering
const MARQUE=0x057e,GAUCHE=0x2006,DROITE=0x2007,lon=Math.hypot,attendre=ms=>new Promise(r=>setTimeout(r,ms));
const NEUTRE=[0,1,0x40,0x40];
const vibre=(f,a)=>{
  if(a<=0)return NEUTRE;const F=Math.round(Math.log2(Math.max(41,Math.min(1252,f))/10)*32),hf=(F-0x60)*4,lf=F-0x40;a=Math.min(.8,a);
  const A=a>.23?Math.round(Math.log2(a*8.7)*32):a>.12?Math.round(Math.log2(a*17)*16):1,la=(A>>1)+0x40;
  return[hf&255,(A*2&254)+(hf>>8&1),(lf&127)+(A&1?128:0),la&255];
};
// Quand le PC est occupé par l'image, les rapports attendent puis arrivent par paquets. On ne date donc pas une mesure à son
// arrivée : chaque manette a son horloge régulière, calée sur les rapports arrivés le plus vite.
export const creerHorloge=()=>{
  let n=0,e=null,per=15,n0=0,t0=null;
  return arrivee=>{
    n+=per;n0++;if(t0==null||e==null){t0=arrivee;n0=0}else if(n0>=400){const m=(arrivee-t0)/n0;if(m>10&&m<20)per+=(m-per)*.5;t0=arrivee;n0=0}
    const o=arrivee-n;if(e==null||Math.abs(o-e)>250){e=o;t0=null}else e+=(o-e)*(o<e?.2:.004);
    return{t:n+e,pas:per/3};
  };
};
export const possible=()=>'hid'in navigator;
export function creerJoycons({surDonnee=()=>{},surImpact=()=>{},surRapport=()=>{},surEtat=()=>{}}){
  const M={G:null,D:null};
  const envoyer=async(m,id,octets)=>{m.n=(m.n+1)&15;try{await m.app.sendReport(id,new Uint8Array([m.n,...octets]))}catch(e){}};
  const commande=async(m,c,...d)=>{await envoyer(m,1,[...NEUTRE,...NEUTRE,c,...d]);await attendre(90)};
  const lire=(m,ev)=>{
    if(ev.reportId!==0x30)return;const v=ev.data;if(v.byteLength<48)return;
    const now=performance.now();m.vu=now;const recu=ev.timeStamp>0&&ev.timeStamp<=now&&now-ev.timeStamp<1000?ev.timeStamp:now;m.recus.push(recu);while(recu-m.recus[0]>2000)m.recus.shift();
    // Horloge régulière seulement si presque tous les rapports arrivent ; sinon on se fie à l'heure d'arrivée.
    const hr=m.horloge(recu),h=m.recus.length>100?hr:{t:recu,pas:5};surRapport(m.main,recu,v.getUint8(0));
    { let pareil=true;for(let i=0;i<12;i+=2)if(v.getInt16(12+i,true)!==v.getInt16(24+i,true)||v.getInt16(12+i,true)!==v.getInt16(36+i,true)){pareil=false;break}
      m.suite.push([recu,v.getUint8(0),pareil]);if(m.suite.length>900)m.suite.splice(0,300) }m.batterie=Math.min(100,(v.getUint8(1)>>5)*25);
    for(let i=0;i<3;i++){
      const o=12+i*12,b=[0,2,4,6,8,10].map(k=>v.getInt16(o+k,true)),t=h.t-(2-i)*h.pas;
      const a=lon(b[0],b[1],b[2]),w=lon(b[3],b[4],b[5])*.061;
      // Au repos, la seule accélération est la pesanteur : elle donne l'échelle, quel que soit le réglage du capteur.
      if(w<25&&Math.abs(a-m.aPrec)<a*.03){m.calme++;if(m.calme>40&&a>500)m.un=m.un?m.un+(a-m.un)*.02:a}else m.calme=0;
      m.aPrec=a;surDonnee(m.main,t,b);if(!m.un)continue;
      const g=a/m.un,f=Math.abs(g-1);m.g=g;
      // Un coup : forte poussée. On garde le maximum jusqu'à ce que ça retombe, puis 220 ms de pause.
      if(m.coup){m.coup.force=Math.max(m.coup.force,f);m.coup.tour=Math.max(m.coup.tour,w);if(t-m.coup.t>70&&!m.coup.dit){m.coup.dit=true;surImpact(m.main,m.coup)}if(t-m.coup.t>220&&f<1.2)m.coup=null}
      else if(f>m.seuil)m.coup={t,force:f,tour:w};
    }
  };
  const brancher=async app=>{
    if(app.vendorId!==MARQUE||![GAUCHE,DROITE].includes(app.productId))return false;
    const main=app.productId===GAUCHE?'G':'D';if(M[main]&&M[main].app===app&&app.opened&&M[main].pret)return true;
    const m=M[main]={app,main,horloge:creerHorloge(),recus:[],suite:[],n:0,vu:0,batterie:null,un:0,aPrec:0,calme:0,g:1,seuil:2.2,coup:null,pret:false};
    try{if(!app.opened)await app.open()}catch(e){M[main]=null;surEtat();throw e}
    app.oninputreport=e=>lire(m,e);
    await commande(m,0x03,0x30);await commande(m,0x40,1);await commande(m,0x41,3,3,1,1);await commande(m,0x48,1);await commande(m,0x30,main==='G'?1:2);
    m.pret=true;surEtat();return true;
  };
  if(possible()){navigator.hid.addEventListener('disconnect',e=>{for(const c of['G','D'])if(M[c]&&M[c].app===e.device){M[c]=null;surEtat()}});navigator.hid.addEventListener('connect',e=>{setTimeout(()=>brancher(e.device).catch(()=>{}),400)})}
  return{
    M,
    // Reprend les manettes déjà autorisées, sans fenêtre.
    async reprendre(){if(!possible())return;for(const a of await navigator.hid.getDevices())try{await brancher(a)}catch(e){}},
    // Ouvre la fenêtre de Chrome (il faut un clic du joueur).
    async demander(){const l=await navigator.hid.requestDevice({filters:[{vendorId:MARQUE,productId:GAUCHE},{vendorId:MARQUE,productId:DROITE}]});for(const a of l)await brancher(a);return l.length},
    // Contrôle d'une manette depuis l'instant t0 : mesures par seconde, part perdue en route, plus long trou, batterie.
    // Chaque rapport porte un compteur : un saut plus grand que d'habitude veut dire que des rapports ne sont pas arrivés.
    bilan(c,t0){
      const m=M[c];if(!m)return null;const l=m.suite.filter(r=>r[0]>=t0),fin=performance.now(),duree=Math.max(.5,(fin-t0)/1000);
      if(l.length<4)return{cadence:l.length/duree,perte:1,trou:fin-t0,repete:false,batterie:m.batterie};
      const s=l.slice(1).map((r,i)=>[(r[1]-l[i][1]+256)%256,r[0]-l[i][0]]),nb={};for(const[k]of s)if(k)nb[k]=(nb[k]||0)+1;
      const pas=+Object.keys(nb).sort((a,b)=>nb[b]-nb[a])[0]||0,ms=s.map(x=>x[1]).sort((a,b)=>a-b),normal=Math.max(15,ms[ms.length>>1]);
      let perdus=0;for(const[k,d]of s)perdus+=d>700?d/normal-1:pas?Math.max(0,Math.round(k/pas)-1):0;
      const bords=(l[0][0]-t0)+(fin-l[l.length-1][0]);if(bords>300)perdus+=bords/normal;
      return{cadence:l.length/duree,perte:perdus/(perdus+l.length),trou:Math.max(ms[ms.length-1],fin-l[l.length-1][0]),repete:l.filter(r=>r[2]).length>l.length*.9,batterie:m.batterie};
    },
    // rapports reçus par seconde (une manette bien reçue en envoie environ 67)
    cadence:c=>{const m=M[c];if(!m)return 0;const n=performance.now();while(m.recus.length&&n-m.recus[0]>2000)m.recus.shift();return m.recus.length/2},
    actif:c=>!!(M[c]&&M[c].pret&&performance.now()-M[c].vu<1500),
    async vibrer(c,ms=90,force=.6,f=160){const m=M[c];if(!m||!m.pret)return;const v=vibre(f,force);await envoyer(m,0x10,[...v,...v]);clearTimeout(m.fin);m.fin=setTimeout(()=>envoyer(m,0x10,[...NEUTRE,...NEUTRE]),ms)}
  };
}
