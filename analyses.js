// Les analyses gardées dans le navigateur : chacune a un nom et ses vidéos. Trois rayons : la fiche des analyses, les vidéos
// elles-mêmes, et le travail fait sur chacune (squelette, coups, morceaux jetés). Rien ne part de l'ordinateur.
const NOM='gamera-analyses',RAYONS=['analyses','videos','travaux'];
let prom=null;const base=()=>prom||(prom=new Promise((ok,non)=>{const r=indexedDB.open(NOM,1);r.onupgradeneeded=()=>{for(const n of RAYONS)r.result.createObjectStore(n)};r.onsuccess=()=>{r.result.onclose=()=>{prom=null};ok(r.result)};r.onerror=()=>{prom=null;non(r.error)}}));
// l'écriture n'est finie que quand la transaction l'est : c'est là qu'un disque plein se voit
const faire=async(rayon,mode,f)=>{const d=await base();return new Promise((ok,non)=>{const t=d.transaction(rayon,mode),q=f(t.objectStore(rayon));t.oncomplete=()=>ok(q.result);t.onerror=t.onabort=()=>non(t.error||new Error('mémoire'))})};
export const lire=(r,k)=>faire(r,'readonly',o=>o.get(k)),ecrire=(r,k,v)=>faire(r,'readwrite',o=>o.put(v,k)),effacer=(r,k)=>faire(r,'readwrite',o=>o.delete(k));
export const cles=r=>faire(r,'readonly',o=>o.getAllKeys());
export const lister=async()=>(await faire('analyses','readonly',o=>o.getAll())).sort((a,b)=>b.modifie-a.modifie);
export const numero=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
export const nouvelle=nom=>({id:numero(),nom,cree:Date.now(),modifie:Date.now(),videos:[]});
export const supprimer=async a=>{for(const v of a.videos){await effacer('videos',v.id);await effacer('travaux',v.id)}await effacer('analyses',a.id)};
// Reste-t-il de la place pour cette vidéo ? On laisse toujours un peu d'air.
export const tient=async octets=>{try{const e=await navigator.storage.estimate();return e.quota-e.usage>octets*1.1+2e8}catch(e){return octets<3e8}};
export const persister=()=>{try{navigator.storage.persist?.()}catch(e){}};
// Avant la version 97, un travail était rangé sous le nom de sa vidéo : chacun devient une analyse. L'ancienne mémoire n'est pas touchée.
export const reprendreAnciens=async()=>{
  if(localStorage.getItem('gamera-analyses-reprises'))return;
  const l=indexedDB.databases?await indexedDB.databases():[];
  if(l.some(d=>d.name==='gamera-analyse')){
    const d=await new Promise((ok,non)=>{const r=indexedDB.open('gamera-analyse');r.onsuccess=()=>ok(r.result);r.onerror=()=>non(r.error)});
    if(d.objectStoreNames.contains('travaux')){
      const q=f=>new Promise((ok,non)=>{const r=f(d.transaction('travaux').objectStore('travaux'));r.onsuccess=()=>ok(r.result);r.onerror=()=>non(r.error)}),deja=new Set((await lister()).flatMap(a=>a.videos.map(v=>v.cle)));
      for(const cle of await q(o=>o.getAllKeys())){if(deja.has(cle))continue;const t=await q(o=>o.get(cle)),nom=String(cle).replace(/\|\d+$/,''),a=nouvelle(nom.replace(/\.[^.]*$/,'')),v={id:numero(),cle,nom,coups:(t.C||[]).filter(c=>c.etat==='valide').length};a.videos.push(v);await ecrire('travaux',v.id,t);await ecrire('analyses',a.id,a)}
    }
    d.close();
  }
  localStorage.setItem('gamera-analyses-reprises','oui');
};
