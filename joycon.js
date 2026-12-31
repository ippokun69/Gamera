// Joy-Con (Switch, première génération) par WebHID : accéléromètre et gyroscope de chaque main, boutons, vibration.
// Protocole : https://github.com/dekuNukem/Nintendo_Switch_Reverse_Engineering
const MARQUE=0x057e,GAUCHE=0x2006,DROITE=0x2007,lon=Math.hypot,attendre=ms=>new Promise(r=>setTimeout(r,ms));
const NEUTRE=[0,1,0x40,0x40];
// Une manette qui coupe : après trou ms de silence, l'image décide seule pour cette main ; la manette reprend après calme ms sans coupure.
// Mesuré sur une séance où la droite se taisait plus de la moitié du temps : 37 coups justes sur 54 deviennent 42, 10 en trop deviennent 4.
export const SIGNAL={trou:250,calme:2500};
const OUVRIR={fois:10,pause:600};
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
// masques : octet propre à la manette, puis octet partagé (moins, plus, sticks enfoncés)
const BOUTONS_D=[[1,'Y'],[2,'X'],[4,'B'],[8,'A'],[64,'R'],[128,'ZR'],[512,'plus'],[1024,'stick']],BOUTONS_G=[[1,'bas'],[2,'haut'],[4,'droite'],[8,'gauche'],[64,'L'],[128,'ZL'],[256,'moins'],[2048,'stick']];
// Mode simple (rapport 0x3f) : la manette y revient parfois toute seule. Elle n'envoie plus ses capteurs, mais ses boutons restent lisibles.
// Ils sont donnés comme si on la tenait couchée ; on les remet debout.
const SIMPLE_D=[[1,'A'],[2,'X'],[4,'B'],[8,'Y'],[512,'plus'],[2048,'stick']],SIMPLE_G=[[1,'gauche'],[2,'bas'],[4,'haut'],[8,'droite'],[256,'moins'],[1024,'stick']];
export function creerJoycons({surDonnee=()=>{},surImpact=()=>{},surRapport=()=>{},surEtat=()=>{},surBrut=()=>{},surJournal=()=>{},surBouton=()=>{}}){
  const M={G:null,D:null};
  // La page elle-même se fige parfois : les deux manettes semblent alors muettes, alors que leurs mesures attendent. Ce n'est pas une coupure.
  let bat=performance.now(),fige=-1e9;setInterval(()=>{const n=performance.now();if(n-bat>SIGNAL.trou*.6)fige=n;bat=n},50);const pageFigee=n=>n-bat>SIGNAL.trou*.6||n-fige<150;
  const envoyer=async(m,id,octets)=>{m.n=(m.n+1)&15;try{await m.app.sendReport(id,new Uint8Array([m.n,...octets]));m.echecs=0;return true}catch(e){m.echecs++;m.erreurs++;return false}};
  // Un ordre peut se perdre en Bluetooth : on attend la réponse de la manette, et on le répète si elle ne vient pas.
  const commande=async(m,c,...d)=>{
    for(let essai=0;essai<3;essai++){
      m.reponse=null;const parti=await envoyer(m,1,[...NEUTRE,...NEUTRE,c,...d]);
      if(parti)for(let k=0;k<10&&m.reponse!==c;k++)await attendre(25);else await attendre(120);
      if(m.reponse===c){await attendre(20);return true}
    }
    return false;
  };
  // Réglages : capteurs allumés, sensibilité, vibration, lumière, puis « envoie tes mesures en continu ».
  const regler=async m=>{
    const ok={capteurs:await commande(m,0x40,1),continu:await commande(m,0x03,0x30)};await commande(m,0x41,3,3,1,1);await commande(m,0x48,1);await commande(m,0x30,m.main==='G'?1:2);
    surJournal(m.main,`Réglages envoyés : capteurs ${ok.capteurs?'confirmés':'sans réponse'}, envoi continu ${ok.continu?'confirmé':'sans réponse'}`);
  };
  // Manette muette : on la relance toute seule, de moins en moins souvent.
  const relancer=async(m,force=false)=>{
    if(m.occupe||!m.pret||document.hidden&&!force)return;m.occupe=true;m.relances++;m.derniere=performance.now();
    surJournal(m.main,`Relance n° ${m.relances} : ${m.types[0x3f]&&performance.now()-m.vu3f<4000?'elle est restée en mode simple':'elle n’envoie plus rien'}`);
    try{if(force||m.echecs>2||m.relances%4===0){try{await m.app.close()}catch(e){}await m.app.open()}await regler(m)}catch(e){surJournal(m.main,'Impossible de rouvrir la manette : '+(e.message||e))}
    m.occupe=false;
  };
  setInterval(()=>{const n=performance.now();for(const c of['G','D']){const m=M[c];if(!m||!m.pret||m.occupe)continue;
    if(n-m.vu<1500){if(m.vides>150){m.vides=0;surJournal(c,'Capteurs éteints : rallumage');m.occupe=true;commande(m,0x40,1).then(()=>{m.occupe=false})}if(n-m.derniere>20000)m.relances=0;continue}
    if(n-m.derniere>Math.min(10000,2000*(1+m.relances)))relancer(m)}},700);
  const lire=(m,ev)=>{
    const v=ev.data,now=performance.now();m.types[ev.reportId]=(m.types[ev.reportId]||0)+1;surBrut(m.main,ev.reportId,v);
    if(ev.reportId===0x21&&v.byteLength>14)m.reponse=v.getUint8(13);
    if(ev.reportId===0x3f){
      m.vu3f=now;if(v.byteLength<3)return;const g=m.main==='G',b=v.getUint8(0)|v.getUint8(1)<<8,neufs=b&~(m.boutons3f||0),h=v.getUint8(2);m.boutons3f=b;
      const a=(h+(g?2:6))%8*Math.PI/4;m.manche3f=h<8?[Math.sin(a),Math.cos(a)]:null;
      for(const[k,nom]of g?SIMPLE_G:SIMPLE_D)if(neufs&k)surBouton(nom,m.main);return;
    }
    if(ev.reportId!==0x30||v.byteLength<48)return;
    if(!v.getInt16(12,true)&&!v.getInt16(14,true)&&!v.getInt16(16,true))m.vides++;else m.vides=0;
    // Joystick : deux valeurs de 12 bits. Le centre et la course sont appris tout seuls, ils changent d'une manette à l'autre.
    { const o=m.main==='G'?5:8,x=v.getUint8(o)|(v.getUint8(o+1)&15)<<8,y=v.getUint8(o+1)>>4|v.getUint8(o+2)<<4,j=m.manche;
      if(x>200&&x<3900&&y>200&&y<3900||j.n>=20){
        if(j.n<20){if(Math.abs(x-2048)<650&&Math.abs(y-2048)<650){j.cx+=(x-j.cx)/(j.n+1);j.cy+=(y-j.cy)/(j.n+1);j.n++}}
        else{const dx=x-j.cx,dy=y-j.cy;j.rx=Math.max(j.rx,Math.min(1700,Math.abs(dx)));j.ry=Math.max(j.ry,Math.min(1700,Math.abs(dy)));const a=dx/(j.rx*.94),b=dy/(j.ry*.94),l=lon(a,b),k=l<.2?0:Math.min(1,(l-.2)/.75)/l;j.x=a*k;j.y=b*k}
      }
    }
    // Boutons : on ne prévient qu'au moment où l'un d'eux s'enfonce.
    { const g=m.main==='G',b=v.getUint8(g?4:2)|v.getUint8(3)<<8,neufs=b&~(m.boutons??b);m.boutons=b;if(neufs)for(const[k,nom]of g?BOUTONS_G:BOUTONS_D)if(neufs&k)surBouton(nom,m.main) }
    m.vu=now;const recu=ev.timeStamp>0&&ev.timeStamp<=now&&now-ev.timeStamp<1000?ev.timeStamp:now;if(m.recus.length&&recu-m.recus[m.recus.length-1]>SIGNAL.trou&&!pageFigee(now)){m.coupe=now;m.coupures++}m.recus.push(recu);while(recu-m.recus[0]>2000)m.recus.shift();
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
      const g=a/m.un,f=Math.abs(g-1);m.g=g;m.fs.push([t,f]);if(m.fs.length>260)m.fs.splice(0,80);
      // Un coup : forte poussée. On garde le maximum jusqu'à ce que ça retombe, puis 220 ms de pause.
      if(m.coup){m.coup.force=Math.max(m.coup.force,f);m.coup.tour=Math.max(m.coup.tour,w);if(t-m.coup.t>70&&!m.coup.dit){m.coup.dit=true;surImpact(m.main,m.coup)}if(t-m.coup.t>220&&f<1.2)m.coup=null}
      else if(f>m.seuil)m.coup={t,force:f,tour:w};
    }
  };
  const brancher=async app=>{
    if(app.vendorId!==MARQUE||![GAUCHE,DROITE].includes(app.productId))return false;
    const main=app.productId===GAUCHE?'G':'D';if(M[main]&&M[main].app===app&&app.opened&&M[main].pret)return true;
    const m=M[main]={app,main,horloge:creerHorloge(),recus:[],suite:[],fs:[],n:0,vu:0,batterie:null,un:0,aPrec:0,calme:0,g:1,seuil:2.2,coup:null,pret:false,manche:{x:0,y:0,cx:0,cy:0,rx:950,ry:950,n:0},types:{},vu3f:0,vides:0,coupe:-1e9,coupures:0,reponse:null,echecs:0,erreurs:0,relances:0,derniere:performance.now(),occupe:false};
    try{if(!app.opened)await app.open()}catch(e){M[main]=null;surEtat();throw e}
    app.oninputreport=e=>lire(m,e);
    surJournal(main,'Manette ouverte : '+(app.productName||'Joy-Con'));await regler(m);m.derniere=performance.now();
    m.pret=true;surEtat();return true;
  };
  // Juste après sa connexion, une manette refuse parfois de s'ouvrir : on réessaie quelques secondes avant d'abandonner.
  const insister=async app=>{for(let k=0;;k++)try{return await brancher(app)}catch(e){if(k>=OUVRIR.fois)throw e;await attendre(OUVRIR.pause)}};
  if(possible()){navigator.hid.addEventListener('disconnect',e=>{for(const c of['G','D'])if(M[c]&&M[c].app===e.device){M[c]=null;surEtat()}});navigator.hid.addEventListener('connect',e=>{setTimeout(()=>insister(e.device).catch(()=>{}),400)})}
  return{
    M,
    relancer:c=>M[c]&&relancer(M[c],true),
    // Reprend les manettes déjà autorisées, sans fenêtre.
    async reprendre(){if(!possible())return;for(const a of await navigator.hid.getDevices())try{await brancher(a)}catch(e){}},
    // Ouvre la fenêtre de Chrome (il faut un clic du joueur).
    async demander(){const l=await navigator.hid.requestDevice({filters:[{vendorId:MARQUE,productId:GAUCHE},{vendorId:MARQUE,productId:DROITE}]});for(const a of l)await insister(a);return l.length},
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
    // vrai si cette main envoie ses mesures sans coupure, en ce moment et depuis un petit moment
    fiable(c){const n=performance.now();return this.actif(c)&&(n-M[c].vu<SIGNAL.trou||pageFigee(n))&&n-M[c].coupe>SIGNAL.calme},
    signal(c){const m=M[c];return m?{cadence:Math.round(this.cadence(c)),coupures:m.coupures,batterie:m.batterie}:null},
    actif:c=>!!(M[c]&&M[c].pret&&performance.now()-M[c].vu<1500),
    // plus grande poussée sentie par cette main depuis l'instant t0 (en g), ou null si la manette n'envoie pas assez
    pic(c,t0){if(!this.actif(c)||!M[c].un)return null;let p=0,n=0;for(let i=M[c].fs.length-1;i>=0&&M[c].fs[i][0]>=t0;i--){n++;p=Math.max(p,M[c].fs[i][1])}return n>=6?p:null},
    // boutons enfoncés en ce moment, par leur nom, et stick de cette main seule : pour s'en servir comme d'une manette (manette.js)
    tenus:c=>{const m=M[c],b=m&&m.boutons||0;return(c==='G'?BOUTONS_G:BOUTONS_D).filter(([k])=>b&k).map(x=>x[1])},
    stick:c=>M[c]?[M[c].manche.x,M[c].manche.y]:[0,0],
    // joystick : x vers la droite, y vers le haut, de -1 à 1. Celui des deux qui est poussé.
    joystick(){let r=[0,0],l=0;for(const c of['G','D'])if(this.actif(c)){const j=M[c].manche,n=lon(j.x,j.y);if(n>l){l=n;r=[j.x,j.y]}}else{const m=M[c];if(!l&&m&&m.manche3f&&performance.now()-m.vu3f<3000)r=m.manche3f}return r},
    async vibrer(c,ms=90,force=.6,f=160){const m=M[c];if(!m||!m.pret)return;const v=vibre(f,force);await envoyer(m,0x10,[...v,...v]);clearTimeout(m.fin);m.fin=setTimeout(()=>envoyer(m,0x10,[...NEUTRE,...NEUTRE]),ms)}
  };
}
