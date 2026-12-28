// Envoi direct : le joueur range lui-même ses mesures (des points et des noms de coups, jamais d'image) dans son dépôt GitHub privé.
// Sa clé reste dans son navigateur. Sans clé, rien ne part. Un dépôt public est toujours refusé.
const LIEU='gamera-envoi',API='https://api.github.com';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
export const branche=()=>{try{const c=JSON.parse(localStorage.getItem(LIEU));return c&&c.cle&&c.depot?c:null}catch(e){return null}};
export const debrancher=()=>{try{localStorage.removeItem(LIEU)}catch(e){}};
const dire=(t,choisir)=>Object.assign(new Error(t),{clair:true,choisir});
const appel=async(cle,chemin,corps)=>{
  let r;try{r=await fetch(API+chemin,{method:corps?'PUT':'GET',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(corps?120000:20000),headers:{Authorization:'Bearer '+cle,Accept:'application/vnd.github+json'},...(corps?{body:JSON.stringify(corps)}:{})})}
  catch(e){throw dire('Pas de réponse de GitHub. Vérifie ta connexion, puis réessaie.')}
  if(r.status===401)throw dire('GitHub refuse la clé : elle est fausse, annulée ou périmée. Refais-en une dans Atelier, « Envoi direct ».');
  return r;
};
// le dépôt doit exister, être ouvert par la clé, et être privé
const verifierDepot=async(cle,depot)=>{const r=await appel(cle,`/repos/${depot}`);if(!r.ok)throw dire(`La clé n’ouvre pas le dépôt « ${depot} ».`,true);const d=await r.json();if(d.private!==true)throw dire(`Le dépôt « ${depot} » est public : tout le monde verrait tes mesures. Je n’envoie rien.`)};
const enBase64=async texte=>{const l=new FileReader();return new Promise((ok,non)=>{l.onload=()=>ok(l.result.slice(l.result.indexOf(',')+1));l.onerror=()=>non(l.error);l.readAsDataURL(new Blob([texte]))})};
const poser=async(cle,depot,nom,texte,remplacer)=>{
  const contenu=await enBase64(texte);let fichier=nom;
  for(let essai=0;;essai++){
    const chemin=`/repos/${depot}/contents/recus/${encodeURIComponent(fichier)}`;let sha;
    if(remplacer){const v=await appel(cle,chemin);if(v.ok)sha=(await v.json()).sha}
    const r=await appel(cle,chemin,{message:`Reçu du jeu : ${fichier}`,content:contenu,...(sha?{sha}:{})});if(r.ok)return fichier;
    if(r.status===403||r.status===404)throw dire('La clé peut lire le dépôt, mais pas y écrire. Refais-la avec « Contents : Read and write ».');
    // 409 : un autre envoi au même moment. 422 : ce nom existe déjà
    if(essai<3&&(r.status===409||r.status===422||r.status>=500)){if(r.status===422&&!remplacer)fichier=nom.replace(/(\.\w+)$/,`-${essai+2}$1`);await pause(600*(essai+1));continue}
    throw dire(`GitHub n’a pas pris le fichier (réponse ${r.status}). Réessaie dans un moment.`);
  }
};
// Première fois : la clé est essayée pour de vrai avant d'être gardée.
export const brancher=async(cle,depot='')=>{
  cle=cle.trim();depot=depot.trim().replace(/^https:\/\/github\.com\//,'').replace(/\/+$|\.git$/g,'');
  if(/^ghp_/.test(cle))throw dire('Cette clé ouvre tous tes dépôts. Fais plutôt une clé « fine-grained », avec le bouton de l’étape 1.');
  if(!/^github_pat_\w{20,}$/.test(cle))throw dire('Ce n’est pas une clé complète : elle commence par « github_pat_ ». Copie-la en entier.');
  if(depot&&!/^[\w.-]+\/[\w.-]+$/.test(depot))throw dire('Écris le dépôt comme ceci : compte/nom-du-dépôt.',true);
  if(!depot){const r=await appel(cle,'/user/repos?visibility=private&per_page=100'),l=r.ok?(await r.json()).filter(d=>d.private===true):[];if(l.length!==1)throw dire(l.length?'Cette clé ouvre plusieurs dépôts. Écris le nom du bon.':'Je ne trouve pas le dépôt tout seul. Écris son nom.',true);depot=l[0].full_name}
  await verifierDepot(cle,depot);await poser(cle,depot,'essai.txt',`Envoi direct branché le ${new Date().toISOString().slice(0,16)}\n`,true);
  try{localStorage.setItem(LIEU,JSON.stringify({cle,depot}))}catch(e){throw dire('Le navigateur ne veut pas garder la clé. Sors de la navigation privée.')}
  return depot;
};
export const envoyer=async(nom,donnees)=>{const c=branche();if(!c)throw dire('Aucune clé.');await verifierDepot(c.cle,c.depot);return poser(c.cle,c.depot,nom,JSON.stringify(donnees))};
export const enClair=e=>e&&e.clair?e.message:'L’envoi n’a pas marché. Réessaie, ou télécharge le fichier.';
export const heureFichier=()=>{const d=new Date(),n=v=>String(v).padStart(2,'0');return`${d.getFullYear()}-${n(d.getMonth()+1)}-${n(d.getDate())}-${n(d.getHours())}-${n(d.getMinutes())}`};
