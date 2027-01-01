// Les données de l'animation : quel mouvement pour quelle intention, quand il touche, ce qui peut l'interrompre, et comment on passe de
// l'un à l'autre. Rien que des nombres et des noms : ajouter un mouvement ou un passage se fait ici, sans toucher au moteur (moteur.js).
// Les articulations elles-mêmes sont dans animations-boxe.js. Temps en secondes, longueurs en largeurs d'épaules.

// Intention → mouvement : [main avant, main arrière]
export const COUPS={'direct-tete':['direct-g','direct-d'],'direct-corps':['direct-g-corps','direct-d-corps'],'crochet-tete':['crochet-g','crochet-d'],'crochet-corps':['crochet-g-corps','crochet-d-corps'],uppercut:['uppercut-g','uppercut-d'],
  // le même mouvement qu'à la tête (choix de Mehmet) : le corps descend et le gant vise le ventre (acteur.js)
  'uppercut-corps':['uppercut-g','uppercut-d']};

// L'instant où le gant touche, dans chaque animation (les prises filmées touchent toutes à 0,5 s)
export const IMPACT={'direct-g':.24,'direct-d':.32,'crochet-g':.38,'crochet-d':.42,'uppercut-g':.4,'uppercut-d':.43,'direct-g-corps':.27,'direct-d-corps':.35,'crochet-g-corps':.41,'crochet-d-corps':.45};
for(const k of Object.keys(IMPACT))IMPACT['moi-'+k]=IMPACT['ancien-'+k]=.5;

// Un coup se joue en trois phases : l'élan, la frappe, le retour. elan : ce qu'on montre avant l'impact ; il est accéléré ou ralenti pour
// que le gant arrive à l'heure. frappe : le temps où le gant reste sur la cible.
const PHASES={direct:{elan:.15,frappe:.05},crochet:{elan:.21,frappe:.05},uppercut:{elan:.21,frappe:.05}};
export const phasesDe=id=>PHASES[Object.keys(PHASES).find(f=>id.includes(f))]||PHASES.crochet;
export const RYTHME={suite:1.12,marge:.06,feinte:.3}; // vitesse après l'impact ; fin coupée ; ce qu'on montre d'un coup retenu après l'impact

// Rythme des coups à la manette, au clavier et au doigt (réglage de l'atelier ; la caméra et la Joy-Con ne passent jamais par ici).
// REPERES : dans chaque animation, le poing fonce à partir du premier temps, la main est revenue au second.
export const REPERES={'direct-g':[.13,.45],'direct-d':[.17,.58],'crochet-g':[.25,.65],'crochet-d':[.25,.73],'uppercut-g':[.27,.67],'uppercut-d':[.27,.72],'direct-g-corps':[.15,.48],'direct-d-corps':[.18,.63],'crochet-g-corps':[.28,.8],'crochet-d-corps':[.27,.75]};
// elan, retour : durée par rapport à l'animation d'origine. autre, meme : attente après l'impact avant le coup suivant, selon la main.
// images : [appui → contact, attente après un coup de la même main], en soixantièmes de seconde (durées publiées pour UFC 3, voir l'étude).
// Sans rien de tout ça, c'est le rythme d'origine : un coup accéléré, sans attente.
export const RYTHMES=[{id:'jeu',nom:'Aujourd’hui'},{id:'vif',nom:'Plus lisible',elan:.67,retour:1,autre:.08,meme:.22},
  {id:'ufc',nom:'Comme UFC 3',autre:0,las:.067,images:{'direct-g':[12,22],'direct-d':[16,24],'crochet-g':[20,26],'crochet-d':[22,26],'uppercut-g':[20,26],'uppercut-d':[22,26],'direct-g-corps':[16,34],'direct-d-corps':[20,36],'crochet-g-corps':[20,36],'crochet-d-corps':[20,42]}},
  {id:'naturel',nom:'Naturel',elan:1,retour:1,autre:.14,meme:.3}];
// Retour du bras à la caméra (essai, atelier), en secondes à vitesse normale : part du chemin entre le retour d'aujourd'hui et celui du rythme
// « Comme UFC 3 ». L'impact, lui, ne change pas.
export const RETOURS=[{id:'jeu',nom:'Rapide',part:0},{id:'moyen',nom:'Un peu plus lent',part:.5},{id:'lent',nom:'Lent, comme UFC 3',part:1}];
// La vitesse de l'animation après l'impact pour ce retour. vit : la vitesse du geste du joueur (1 = normale).
export const vitesseRetour=(r,nom,vit=1)=>{const id=nom.replace(/^(moi|ancien)-/,''),I=IMPACT[id],q=REPERES[id];if(!r.part||!q)return vit;const c=q[1]-I,a=c/RYTHME.suite,u=RYTHMES.find(r=>r.id==='ufc').images[id][1]/60;return vit*a/(a+Math.max(0,u-a)*r.part)};
// Le rythme de départ, tant que le joueur n'en a pas choisi un (choix provisoire de Mehmet, 31 décembre 2026).
export const RYTHME_DEPART='ufc';
// Juste après un coup (moins de chaine secondes), l'élan est plus court : part gardée après l'autre main, après la même main.
// file : un appui trop tôt attend ce temps-là au plus, au lieu d'être perdu.
export const LIEN={chaine:.5,autre:.5,meme:.75,file:.75};
// Les durées d'un coup. lien : 'autre', 'meme' ou null ; las : fatigue de 0 à 1 ; vite : réglage de vitesse du joueur (1 = normal)
export const dureesDe=(r,nom,{lien=null,las=0,vite=1}={})=>{
  const id=nom.replace(/^(moi|ancien)-/,''),I=IMPACT[id],[p,q]=REPERES[id],d=IMPACT[nom]-I,t=r.images&&r.images[id],k=1/(vite*(t?1:1-.28*las)),elan=t?t[0]/60-(I-p)+r.las*las:p*r.elan*(lien?LIEN[lien]:1),retour=t?t[1]/60:(q-I)*r.retour;
  return{elan:elan*k,frappe:(I-p)*k,retour:retour*k,de:d,part:d+p,revenu:d+q,autre:r.autre,meme:t?t[1]/60:r.meme};
};

// La machine à états. de : l'état d'où l'on part ('*' : tous) ; quand : ce qui arrive ; vers : l'état suivant ; pont : durée du passage.
// Conditions, toutes facultatives :
//   apres : fenêtre d'annulation, le temps écoulé depuis l'impact du coup en cours    meme : la même main (true) ou l'autre (false)
//   ferme : l'intention est certaine (true) ou seulement devinée (false)              devine : l’état en cours était deviné
//   mini : certitude minimale                    plus : de combien elle doit dépasser celle en cours
//   part : le pont ne dure jamais plus que cette part du temps de vol
//   doux : durée du pont pour l'autre bras (LIBRES), qui n'est pas pressé et garde son élan
// La première ligne qui convient l'emporte ; si aucune ne convient, l'intention est refusée et le mouvement en cours continue.
export const PASSAGES=[
  {de:'depart',quand:'coup',meme:true,vers:'coup',pont:.1,part:.8,doux:.2},
  {de:'*',quand:'coup',vers:'coup',pont:.075,part:.75,doux:.2},
  {de:'garde',quand:'depart',ferme:true,vers:'depart',pont:.07},
  {de:'garde',quand:'depart',ferme:false,mini:.08,vers:'depart',pont:0},
  {de:'coup',quand:'depart',ferme:true,apres:.03,vers:'depart',pont:.07},
  {de:'coup',quand:'depart',ferme:false,meme:true,apres:.2,mini:.08,vers:'depart',pont:.12},
  {de:'coup',quand:'depart',ferme:false,meme:false,apres:.05,mini:.08,vers:'depart',pont:.12},
  {de:'depart',quand:'depart',ferme:true,meme:false,vers:'depart',pont:.07},
  {de:'depart',quand:'depart',ferme:false,meme:false,devine:true,mini:.08,plus:.3,vers:'depart',pont:.12},
  {de:'coup',quand:'fini',vers:'garde',pont:.16},
  {de:'depart',quand:'fini',vers:'garde',pont:0}
];
// Le départ : un coup dont on ne sait pas encore le nom. haut : jusqu'où va l'élan ; monte, retombe : en combien de temps ;
// attente : au bout de ce temps sans nom, une intention certaine devient un doute ; oubli : sans nouvelles, il revient en garde.
export const DEPART={haut:.62,ferme:.11,monte:.07,retombe:.13,attente:.62,oubli:.15,melange:.06,entree:.34,fin:.015};

// Les couches du corps, animées chacune à leur part : 1 = le mouvement entier, 0 = la garde. Le bassin et les hanches relient les deux.
export const COUCHES={haut:['c','cou','tete','crane','sG','sD','cG','cD','pG','pD','mG','mD'],lien:['bassin','hG','hD'],bas:['gG','gD','aG','aD','oG','oD']};
export const PARTS={coup:{haut:1,lien:1,bas:1},depart:{haut:1,lien:1,bas:1}};

// Le bras qui ne frappe pas. cote : -1 si la main gauche frappe (à droite dans le personnage, vu en miroir), 1 si c'est la droite.
export const LIBRES=cote=>{const k=cote<0?'G':'D';return['c'+k,'p'+k,'m'+k]};

// Où va le corps pour chaque esquive (la gauche du joueur est du côté des x positifs)
export const ESQUIVES={gauche:[.62,-.24,.12],droite:[-.62,-.24,.12],bas:[0,-.78,.16],recul:[0,-.06,-.62]};
// Un coup lancé pendant une esquive : le corps y reste jusqu'à ce temps après l'impact, en secondes.
export const TENUE=.12;
// Délai minimum à l'écran, d'un départ de coup au suivant, en secondes : reconnu trop tôt, un coup attend au lieu de couper celui d'avant.
// autre : après l'autre main ; meme : après la même main. attente : il n'attend jamais plus ; places : coups en attente au plus.
// Caméra et Joy-Con : plus l'écart est long, mieux chaque coup se lit, mais un enchaînement
// très rapide prend un peu de retard sur le joueur. Simulé sur 596 de ses coups : Posé en perd 1, Lourd 6. Le jeu prend « Posé » (combosVoulu dans jeu.js).
export const COMBOS=[{id:'vif',nom:'Vif',autre:.27,meme:.42,attente:.4,places:2},{id:'pose',nom:'Posé',autre:.36,meme:.5,attente:.45,places:2},{id:'lourd',nom:'Lourd',autre:.45,meme:.58,attente:.6,places:2}];
export const ECART=COMBOS[0];
// Enchaînements « Fidèle à ton rythme » (atelier, à la caméra) : le coup part à l'écran au moins regulier secondes après le geste. Le retard est un
// peu plus long, mais presque toujours le même : l'écart entre deux coups est alors celui du joueur. La reconnaissance n'en sait rien.
// Mesuré sur 606 coups enchaînés : écart déformé de 50 ms en moyenne au lieu de 74, pour un retard habituel de 250 ms au lieu de 140.
export const SUITE={regulier:.25};
