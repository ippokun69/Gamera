// Chaque combat laisse une trace, pour être étudié : les points du corps (jamais l'image), chaque geste vu et ce que le jeu en a
// décidé, et le déroulé du combat. Tout reste sur l'appareil ; le joueur envoie lui-même le fichier s'il le veut.
const POINTS=[0,7,8,11,12,13,14,15,16,23,24],MONDE=[11,12,13,14,15,16],GARDEES=20,r3=v=>Math.round(v*1e3);
export function creerParties({coffre}){
  let P=null,t0=0,vuF=null,vuD=null,vuA=null;
  const lire=async()=>{const s=await coffre('readonly');return new Promise(ok=>{const r=s.get('parties');r.onsuccess=()=>ok(Array.isArray(r.result)?r.result:[]);r.onerror=()=>ok([])})};
  const ecrire=async l=>{const s=await coffre('readwrite');return new Promise((ok,non)=>{const r=s.put(l,'parties');r.onsuccess=()=>ok();r.onerror=()=>non(r.error)})};
  // les dernières parties avec caméra, et les dernières sans : les unes ne chassent pas les autres
  const ranger=async p=>{try{const l=await lire(),sans=x=>!!x.entree&&x.entree!=='cam',m=l.filter(x=>sans(x)===sans(p));l.push(p);const trop=new Set(m.slice(0,Math.max(0,m.length+1-GARDEES)));await ecrire(l.filter(x=>!trop.has(x)))}catch(e){console.warn('[parties]',e)}};
  const T=()=>Math.round(performance.now()-t0);
  return{
    get active(){return!!P},
    // mains : les points du poing en plus ; brut : les capteurs des Joy-Con, une mesure sur deux (« Entraîner l'IA »)
    commencer(infos,complet=false){t0=performance.now();vuF=vuD=vuA=null;P={format:'gamera-partie-1',date:new Date().toISOString(),...infos,points:complet?[...POINTS,17,18,19,20,21,22]:POINTS,...(complet?{demandes:[],imu:[],masques:[]}:{}),images:[],gestes:[],evts:[],impacts:[]}},
    // sans caméra : l'appui sur un bouton et ce que le jeu en a fait (1 parti, 2 mis en attente, 0 refusé) ; note : un réglage changé en route
    appui(cote,type,r){if(P&&P.evts.length<9000)P.evts.push([T(),'appui',cote<0?'G':'D',type,r])},
    // film : la vidéo du même combat, lancée au même instant : la seconde 12 du film est l'heure 12000 de la partie
    filmee(nom){if(P)P.film=nom},
    note(nom,v){if(P)P.evts.push([T(),nom,v])},
    // t : l'heure de l'image de la caméra. Une image sans joueur est notée aussi : on saura quand le suivi l'a perdu.
    image(t,p){if(!P||P.images.length>30000)return;const f=[Math.round(t-t0)];if(p){for(const i of P.points){const q=p.points[i];f.push(r3(q.x),r3(q.y),Math.round(q.v*100))}if(p.monde)for(const i of MONDE){const q=p.monde[i];f.push(r3(q.x),r3(q.y),r3(q.z))}}P.images.push(f)},
    // [décidé à, pic à, main, vitesse, note, étendue, autre main, coup deviné, rapide ?, joué ?, ouverture montrée]
    geste(x,vite,joue,ouv){if(P&&P.gestes.length<12000)P.gestes.push([T(),Math.round(x.g[0].t-t0),x.bras,+x.pic.toFixed(1),+(x.net||0).toFixed(2),+(x.etendue||0).toFixed(2),+(x.accompagne||0).toFixed(2),x.proche,vite?1:0,joue?1:0,...(ouv?[ouv]:[])])},
    // un coup décidé par la Joy-Con : [joué à, poussée à, main, nom]
    // un geste gardé un instant (creerAttente), puis joué
    differe(x){if(!P)return;const t=Math.round(x.g[0].t-t0),g=P.gestes.findLast(g=>g[1]===t&&g[2]===x.bras);if(g)g[9]=1},
    decide(p,type){if(!P)return;(P.decides=P.decides||[]).push([T(),Math.round(p.t-t0),p.bras,type]);if(p.x){const t=Math.round(p.x.g[0].t-t0),g=P.gestes.findLast(g=>g[1]===t&&g[2]===p.bras);if(g)g[9]=1}},
    demande(d){if(P&&P.demandes)P.demandes.push({...d,t:d.t.map(t=>Math.round(t-t0)),vus:d.vus.map(v=>[v[0],v[1],Math.round(v[2]-t0),...v.slice(3)])})},
    imu(c,t,b){if(P&&P.imu&&(P.pair=!P.pair)&&P.imu.length<120000)P.imu.push([Math.round(t-t0),c==='G'?0:1,...b])},
    masque(t,v){if(P&&P.masques)P.masques.push([Math.round(t-t0),v])},
    get complet(){return!!(P&&P.demandes)},
    impact(c,f){if(P)P.impacts.push([T(),c,+f.toFixed(1)])},
    suivre(B){if(!P)return;const f=B.frappe,d=B.dernier,a=B.derAtt;if(f&&f!==vuF){vuF=f;P.evts.push([T(),'coup',f.cote<0?'G':'D',f.type])}if(d&&d!==vuD){vuD=d;P.evts.push([T(),'resultat',d.cote<0?'G':'D',d.quoi])}if(a&&a!==vuA){vuA=a;P.evts.push([T(),'attaque',a.type,a.quoi])}},
    // renvoie l'étude rapide faite sur place, ou null si le combat était trop court
    async finir(bilan){
      const p=P;P=null;const sans=p&&p.entree!=='cam',coups=sans?p.evts.filter(e=>e[1]==='coup').length:0;if(!p||(sans?coups<5:p.images.length<60))return null;delete p.pair;Object.assign(p,{bilan,duree:Math.round(performance.now()-t0)});
      if(sans){p.etude={coups};await ranger(p);return p.etude}
      const vifs=p.gestes.filter(g=>g[3]>=4.6),un=[];for(const g of vifs){const m=un.find(u=>u[2]===g[2]&&Math.abs(u[1]-g[1])<270);if(m){if(g[9])m[9]=1}else un.push([...g])}
      const joues=un.filter(g=>g[9]).length,perdues=p.images.filter(f=>f.length===1).length/p.images.length,ecarts=p.images.slice(1).map((f,i)=>f[0]-p.images[i][0]).sort((a,b)=>a-b);
      p.etude={vifs:un.length,joues,perdues:+perdues.toFixed(3),suivis:+(p.images.length*1000/Math.max(1,p.images.at(-1)[0]-p.images[0][0])).toFixed(1),pire:ecarts[Math.floor(ecarts.length*.97)]||0};
      await ranger(p);
      return p.etude;
    },
    lire,vider:()=>ecrire([])
  };
}
