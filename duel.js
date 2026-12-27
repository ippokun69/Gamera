// Le combat en temps réel. Personne ne demande de coup : on frappe quand on veut, où l'on veut. Les zones de contact (zones.js)
// disent ce qui est touché. L'adversaire change de garde et s'adapte ; par moments il se découvre, et le bon coup fait très mal.
import {TYPES,NOMS,famille} from './coups.js?v=58';
const ENCRE='#1B2A41',JAUNE='#FFD23F',BLEU='#8FD3FF',DUREE=90,PV=100;
const TENUES=['#2EC4B6','#F6A03C','#8E5CE6','#7BC950','#E86FA8'];
// Force habituelle de chaque coup, en g, mesurée sur des séances réelles ; elle s'ajuste ensuite au joueur. En dessous de la part
// FAIBLE de cette force, le coup reste à mi-chemin : c'est une feinte.
const HABITUDE={'direct-tete':4.2,'direct-corps':2.5,'crochet-tete':4.1,'crochet-corps':5.4,uppercut:5.4},FAIBLE=.47;
const PUISSANCE={'direct-tete':5,'direct-corps':4.5,'crochet-tete':7.5,'crochet-corps':7,uppercut:9};
// Le meilleur coup contre chaque ouverture, et la garde que prend alors l'adversaire
const OUVERTURES=TYPES;
export function creerDuel({c,couleurs,symbole,taille,beep,fin,hasard=Math.random}){
  const B={},borne=(v,a,b)=>Math.max(a,Math.min(b,v));let cote_=null;
  const nouveau=()=>{B.pvMax=PV+(B.niveau-1)*25;B.pv=B.pvMin=B.pvMax;B.ko=0;B.garde='haute';B.gardeR=1.6;B.sonne=0;B.fatigue=0;B.ouverture=null;B.prochaine=4;B.recus={haute:0,cotes:0,basse:0}};
  const reset=()=>{Object.assign(B,{duel:true,t:0,temps:DUREE,score:0,serie:0,meilleure:0,reussis:0,rates:0,feintes:0,bloques:0,critiques:0,kos:0,notes:{parfait:0,bien:0,presque:0,touche:0},niveau:1,forceMax:0,cible:null,histoire:[],elan:{},frappe:null,poing:null,touche:0,toucheCote:0,toucheHaut:true,texte:null,effets:[],nombres:[],loin:false,der:{'-1':-9,'1':-9}});nouveau()};
  reset();
  const dire=(t,coul,r=.8)=>{B.texte={t,coul,r}};
  // ---------- l'adversaire se protège ----------
  const changerGarde=()=>{
    const l=['haute','cotes','basse'].filter(g=>g!==B.garde),peur=g=>.6+B.recus[g]*(.35+B.niveau*.12);let s=l.reduce((a,g)=>a+peur(g),0)*hasard(),g=l[0];for(const x of l){s-=peur(x);if(s<=0){g=x;break}}
    B.garde=g;for(const k in B.recus)B.recus[k]*=.6;B.gardeR=Math.max(.8,2.7-B.niveau*.22)*(.7+hasard()*.7);
  };
  const ouvrir=()=>{const l=OUVERTURES.filter(t=>t!==(B.der_||''));const type=l[hasard()*l.length|0],cote=hasard()<.5?-1:1;B.der_=type;const dur=Math.max(1.5,2.6-B.niveau*.15);B.ouverture={type,cote,t:0,dur};beep(660,.09,'triangle',.06);setTimeout(()=>beep(990,.12,'triangle',.06),80)};
  const maj=dt=>{
    B.t+=dt;B.touche=Math.max(0,B.touche-dt);if(B.poing&&(B.poing.t+=dt)>.3)B.poing=null;if(B.texte&&(B.texte.r-=dt)<=0)B.texte=null;
    for(const e of B.effets)e.t+=dt;B.effets=B.effets.filter(e=>e.t<.35);for(const n of B.nombres)n.t+=dt;B.nombres=B.nombres.filter(n=>n.t<.9);
    for(const k in B.elan)if((B.elan[k].t+=dt)>.55)delete B.elan[k];
    B.pvMin+=(B.pv-B.pvMin)*Math.min(1,dt*2.4);
    if(B.ko>0){B.ko-=dt;B.frappe=null;if(B.ko<=0){B.niveau++;nouveau()}return}
    if(B.frappe&&(B.frappe.t+=dt)>=B.frappe.vol)resoudre();
    B.temps-=dt;if(B.temps<=0){B.temps=0;fin();return}
    B.fatigue=Math.max(0,B.fatigue-dt*7);if(B.sonne>0){B.sonne-=dt;return}
    if(B.ouverture){B.ouverture.t+=dt;if(B.ouverture.t>B.ouverture.dur){B.ouverture=null;B.rates++;B.prochaine=3+hasard()*3;changerGarde()}return}
    if((B.prochaine-=dt)<=0&&!B.loin){ouvrir();return}
    if((B.gardeR-=dt)<=0)changerGarde();
  };
  // ---------- les coups du joueur ----------
  // arene : { frapper(cote,type,vol), contact(cote,type) } donnée par la scène 3D ; ressentir : vibration de la Joy-Con
  let arene=null,ressentir=()=>{},forces={...HABITUDE};try{const f=JSON.parse(localStorage.getItem('c3c-forces'));for(const t in forces)if(f&&f[t]>0)forces[t]=borne(f[t],HABITUDE[t]*.5,HABITUDE[t]*1.8)}catch(e){}
  // pic : la plus grande poussée sentie par la Joy-Con pendant ce coup, ou null sans Joy-Con. Vrai si le coup va jusqu'au bout.
  const entier=(type,pic)=>{if(pic==null)return true;const ok=pic>=forces[type]*FAIBLE;forces[type]=borne(forces[type]+(pic-forces[type])*(pic>forces[type]?.08:.04),HABITUDE[type]*.5,HABITUDE[type]*1.8);try{localStorage.setItem('c3c-forces',JSON.stringify(forces))}catch(e){}return ok};
  const partir=(cote,type,force,vol=.1,plein=true)=>{
    // deux fois le même coup de la même main en moins de 0,4 s : c'est le retour du bras, pas un nouveau coup
    if(B.ko>0||B.temps<=0||B.t-B.der[cote]<(B.dernier&&B.dernier.cote===cote&&B.dernier.type===type?.42:.27))return false;if(B.frappe)resoudre();
    B.der[cote]=B.t;B.frappe={cote,type,force,t:0,vol,plein};B.poing={cote,type,t:0};B.forceMax=Math.max(B.forceMax,B.elan[cote]?force:0);delete B.elan[cote];if(arene)arene.frapper(cote,type,vol,plein);return true;
  };
  const resoudre=()=>{
    const f=B.frappe;B.frappe=null;if(!f)return;
    // à mi-chemin, le gant ne touche pas : l'adversaire, lui, peut s'y laisser prendre et protéger cet endroit
    if(!f.plein){B.dernier={...f,quoi:'feinte'};B.feintes++;dire('Feinte',BLEU,.5);beep(240,.04,'sine',.03);if(B.sonne<=0&&!B.ouverture&&hasard()<.6){B.garde=f.type.endsWith('corps')?'basse':f.type.startsWith('direct')?'haute':'cotes';B.gardeR=.9+hasard()*.5}return}
    const r=arene?arene.contact(f.cote,f.type):{quoi:f.type.endsWith('corps')?'corps':'tete',point:null},puis=borne(.55+f.force*.115,.7,1.7),base=PUISSANCE[f.type]*puis;
    B.dernier={...f,quoi:r.quoi};const encaisse=x=>arene&&arene.encaisser&&arene.encaisser(f.cote,f.type,x,r.quoi);
    if(r.quoi==='loin'){B.serie=0;dire('Trop loin',BLEU,.6);beep(170,.06,'sine',.04);return}
    const nombre=(t,coul,k)=>B.nombres.push({p:r.point,t:0,txt:t,coul,k}),effet=(coul,k)=>B.effets.push({p:r.point,t:0,coul,k});
    if(r.quoi==='garde'){
      B.bloques++;B.serie=0;const d=base*.12;B.pv-=d;B.fatigue+=base*.35;effet('#C9D3E4',.6);nombre('Bloqué','#C9D3E4',.7);beep(140,.07,'square',.05);encaisse(f.force);B.touche=.09;B.toucheCote=f.cote;B.toucheHaut=!f.type.endsWith('corps');B.force=1.2;ressentir(f.cote,60,.35);
    }else{
      const o=B.ouverture,juste=o&&o.type===f.type&&o.cote===f.cote,moitie=o&&!juste&&famille(o.type)===famille(f.type);let d=base*(juste?2.8:moitie?1.5:1)*(B.sonne>0?1.35:1);
      B.serie++;B.meilleure=Math.max(B.meilleure,B.serie);B.reussis++;d*=1+Math.min(.4,(B.serie-1)*.05);B.pv-=d;B.fatigue+=d;B.score+=Math.round(d*(juste?2:1));
      encaisse(juste?f.force+7:f.force);B.touche=.3;B.toucheCote=f.cote;B.toucheHaut=r.quoi==='tete';B.toucheType=f.type;B.force=juste?8:2+f.force*.7;
      // il apprend : la garde qui aurait arrêté ce coup devient plus probable
      B.recus[r.quoi==='corps'?'basse':f.type.startsWith('direct')?'haute':'cotes']++;
      effet(juste?JAUNE:'#fff',juste?1.7:.8+f.force*.07);nombre(String(Math.round(d)),juste?JAUNE:'#fff',juste?1.7:1);
      beep(r.quoi==='tete'?270:180,.09,'square',.06+Math.min(.08,f.force*.01));
      if(juste){B.critiques++;B.ouverture=null;B.prochaine=4+hasard()*3;B.sonne=1.3;dire('Coup parfait !',JAUNE,1);[523,784].forEach((q,i)=>setTimeout(()=>beep(q,.12,'triangle',.07),i*70));ressentir(f.cote,170,.85)}
      else{ressentir(f.cote,90,.6);if(B.fatigue>34+B.niveau*4&&B.sonne<=0){B.fatigue=0;B.sonne=1.7;B.ouverture=null;dire('Il est sonné !','#9BE870',1)}else if(o&&!juste&&o.t>.25)o.t+=.5}
      if(B.pv<=0){B.pv=0;B.ko=2.6;B.kos++;B.score+=100;B.ouverture=null;dire('K.-O. !',JAUNE,2);[523,659,784].forEach((q,i)=>setTimeout(()=>beep(q,.15,'triangle',.08),i*120))}
    }
  };
  // La Joy-Con sent la frappe avant que l'image ait reconnu le geste : on retient sa force, le contact suit.
  const impact=(cote,force,seuil=3.2)=>{if(B.ko>0||force<seuil*.8)return false;if(arene&&B.t-B.der[cote]>.5&&B.t-B.der[-cote]>.2)arene.partir(cote);const e=B.elan[cote];B.elan[cote]={force:Math.max(force,e?e.force:0),t:0};return'parti'};
  const qualifier=()=>null;
  // L'image a reconnu un geste. marge : ce qu'il faut de certitude ; moins si la Joy-Con a senti une vraie frappe.
  const geste=(cote,x,marge=-.2,m=1,pic=null)=>{
    const e=B.elan[cote],type=x.type||x.proche;if(!type||x.net<marge-(e?.25:0)||x.pic<(e?3.8:4.6)*m)return null;
    // pendant qu'une main frappe, l'autre ne fait que suivre le corps : elle est ignorée un court instant, sauf si sa Joy-Con sent une vraie frappe (gauche-droite rapide)
    if(B.t-B.der[cote]<.27||(B.t-B.der[-cote]<.2&&!(pic!=null&&pic>=4)))return null;const f=Math.max(pic||0,e?e.force:0)||null;
    return partir(cote,type,f||borne(1.6+x.pic*.3,2,6),.1,entier(type,pic==null?null:f))?NOMS[type]:null;
  };
  const coup=(cote,type)=>partir(cote,type,4.5,.13);
  // ---------- dessin par-dessus la scène ----------
  const boite=(x,y,w,h,r)=>{c.beginPath();c.roundRect(x,y,w,h,r)},rond=(x,y,r,f)=>{c.fillStyle=f;c.beginPath();c.arc(x,y,r,0,7);c.fill()};
  const etoile=(x,y,r,f,n=10)=>{c.fillStyle=f;c.beginPath();for(let i=0;i<n*2;i++){const a=i*Math.PI/n,q=i%2?r*.5:r;c.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q)}c.closePath();c.fill()};
  // oeil : place un point 3D à l'écran ; ou un type de coup, pour montrer l'ouverture
  const dessin=(affichage=true,oeil=null)=>{
    const[W,H]=taille(),cx=W/2;c.clearRect(0,0,W,H);
    for(const e of B.effets){const p=e.p&&oeil&&oeil.point(e.p,W,H);if(!p)continue;const k=e.t/.35;c.globalAlpha=1-k*k;etoile(p.x,p.y,H*(.04+.08*k)*e.k,e.coul);etoile(p.x,p.y,H*(.02+.045*k)*e.k,'#fff');c.globalAlpha=1}
    c.lineJoin='round';c.textAlign='center';c.textBaseline='middle';
    for(const n of B.nombres){const p=n.p&&oeil&&oeil.point(n.p,W,H);if(!p)continue;const z=H*.05*n.k*(1+.35*Math.exp(-n.t*14)),y=p.y-H*(.05+.11*n.t);c.globalAlpha=Math.min(1,(.9-n.t)*3);c.font=`800 ${z}px 'Baloo 2',sans-serif`;c.lineWidth=z*.2;c.strokeStyle=ENCRE;c.strokeText(n.txt,p.x,y);c.fillStyle=n.coul;c.fillText(n.txt,p.x,y);c.globalAlpha=1}
    if(!affichage)return;
    // l'ouverture : un rond de la couleur du coup, à l'endroit découvert
    const o=B.ouverture;if(o&&B.ko<=0&&oeil){const p=oeil.zone(o.type,W,H);if(p){p.x+=o.cote*H*.2;const r=H*.058,reste=1-o.t/o.dur,puls=1+.08*Math.sin(B.t*14);rond(p.x,p.y,r*1.16*puls,'#fff');symbole(c,p.x,p.y,r*puls,o.type,o.cote<0?'G':'D');c.strokeStyle='#fff';c.lineWidth=H*.012;c.beginPath();c.arc(p.x,p.y,r*1.5,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.max(0,reste));c.stroke()}}
    // énergie de l'adversaire : la partie claire montre ce qu'il vient de perdre
    const s=Math.max(18,Math.min(W,H)*.045),lw=Math.min(W*.44,H*.8),ly=H*.05,lh=H*.032,x0=cx-lw/2;c.fillStyle='rgba(20,26,46,.85)';boite(x0-4,ly-4,lw+8,lh+8,lh);c.fill();
    const barre=(v,f)=>{if(v<=.004)return;c.save();boite(x0,ly,lw,lh,lh/2);c.clip();c.fillStyle=f;c.fillRect(x0,ly,lw*v,lh);c.restore()};barre(B.pvMin/B.pvMax,'#fff');barre(B.pv/B.pvMax,B.pv/B.pvMax>.5?'#7BC950':B.pv/B.pvMax>.22?'#F6A03C':'#EE4266');
    c.font=`800 ${s}px 'Baloo 2',sans-serif`;c.fillStyle='#fff';c.fillText(`${Math.floor(B.temps/60)}:${String(Math.ceil(B.temps%60)%60).padStart(2,'0')}`,cx,ly+lh+s*.95);
    c.textAlign='right';c.fillText(`Adversaire ${B.niveau}`,x0-s*.7,ly+lh*.6);c.textAlign='left';if(B.serie>1){c.fillStyle=JAUNE;c.fillText(`×${B.serie}`,x0+lw+s*.7,ly+lh*.6)}
    c.textAlign='center';
    if(B.texte){const z=H*(B.ko>0?.13:.07);c.font=`800 ${z}px 'Baloo 2',sans-serif`;c.lineWidth=z*.18;c.strokeStyle=ENCRE;const y=H*(B.ko>0?.42:.24);c.globalAlpha=Math.min(1,B.texte.r*4);c.strokeText(B.texte.t,cx,y);c.fillStyle=B.texte.coul;c.fillText(B.texte.t,cx,y);c.globalAlpha=1}
    c.textAlign='left';c.textBaseline='top';
  };
  return{B,reset,coup,geste,impact,qualifier,maj,dessin,couleurAdversaire:()=>TENUES[(B.niveau-1)%TENUES.length],brancher(a,r){arene=a;ressentir=r||ressentir},
    // la garde affichée : bras tombés quand il est sonné ou découvert
    get posture(){return B.ko>0||B.sonne>0?'ouverte':B.ouverture?'ouverte':B.garde}};
}
