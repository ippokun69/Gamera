// Chaque combat laisse une trace, pour être étudié : les points du corps (jamais l'image), chaque geste vu et ce que le jeu en a
// décidé, et le déroulé du combat. Tout reste sur l'appareil ; le joueur envoie lui-même le fichier s'il le veut.
const POINTS=[0,7,8,11,12,13,14,15,16,23,24],MONDE=[11,12,13,14,15,16],GARDEES=5,r3=v=>Math.round(v*1e3);
export function creerParties({coffre}){
  let P=null,t0=0,vuF=null,vuD=null,vuA=null;
  const lire=async()=>{const s=await coffre('readonly');return new Promise(ok=>{const r=s.get('parties');r.onsuccess=()=>ok(Array.isArray(r.result)?r.result:[]);r.onerror=()=>ok([])})};
  const ecrire=async l=>{const s=await coffre('readwrite');return new Promise((ok,non)=>{const r=s.put(l,'parties');r.onsuccess=()=>ok();r.onerror=()=>non(r.error)})};
  const T=()=>Math.round(performance.now()-t0);
  return{
    get active(){return!!P},
    commencer(infos){t0=performance.now();vuF=vuD=vuA=null;P={format:'gamera-partie-1',date:new Date().toISOString(),...infos,points:POINTS,images:[],gestes:[],evts:[],impacts:[]}},
    // t : l'heure de l'image de la caméra. Une image sans joueur est notée aussi : on saura quand le suivi l'a perdu.
    image(t,p){if(!P||P.images.length>9000)return;const f=[Math.round(t-t0)];if(p){for(const i of POINTS){const q=p.points[i];f.push(r3(q.x),r3(q.y),Math.round(q.v*100))}if(p.monde)for(const i of MONDE){const q=p.monde[i];f.push(r3(q.x),r3(q.y),r3(q.z))}}P.images.push(f)},
    // [décidé à, pic à, main, vitesse, note, étendue, autre main, coup deviné, rapide ?, joué ?, ouverture montrée]
    geste(x,vite,joue,ouv){if(P&&P.gestes.length<4000)P.gestes.push([T(),Math.round(x.g[0].t-t0),x.bras,+x.pic.toFixed(1),+(x.net||0).toFixed(2),+(x.etendue||0).toFixed(2),+(x.accompagne||0).toFixed(2),x.proche,vite?1:0,joue?1:0,...(ouv?[ouv]:[])])},
    impact(c,f){if(P)P.impacts.push([T(),c,+f.toFixed(1)])},
    suivre(B){if(!P)return;const f=B.frappe,d=B.dernier,a=B.derAtt;if(f&&f!==vuF){vuF=f;P.evts.push([T(),'coup',f.cote<0?'G':'D',f.type])}if(d&&d!==vuD){vuD=d;P.evts.push([T(),'resultat',d.cote<0?'G':'D',d.quoi])}if(a&&a!==vuA){vuA=a;P.evts.push([T(),'attaque',a.type,a.quoi])}},
    // renvoie l'étude rapide faite sur place, ou null si le combat était trop court
    async finir(bilan){
      const p=P;P=null;if(!p||p.images.length<60)return null;Object.assign(p,{bilan,duree:Math.round(performance.now()-t0)});
      const vifs=p.gestes.filter(g=>g[3]>=4.6),un=[];for(const g of vifs){const m=un.find(u=>u[2]===g[2]&&Math.abs(u[1]-g[1])<270);if(m){if(g[9])m[9]=1}else un.push([...g])}
      const joues=un.filter(g=>g[9]).length,perdues=p.images.filter(f=>f.length===1).length/p.images.length,ecarts=p.images.slice(1).map((f,i)=>f[0]-p.images[i][0]).sort((a,b)=>a-b);
      p.etude={vifs:un.length,joues,perdues:+perdues.toFixed(3),suivis:+(p.images.length*1000/Math.max(1,p.images.at(-1)[0]-p.images[0][0])).toFixed(1),pire:ecarts[Math.floor(ecarts.length*.97)]||0};
      try{const l=await lire();l.push(p);await ecrire(l.slice(-GARDEES))}catch(e){console.warn('[parties]',e)}
      return p.etude;
    },
    lire,vider:()=>ecrire([])
  };
}
