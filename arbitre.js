// Quand les Joy-Con sont là, ce sont elles qui décident : une poussée sentie est un coup, l'image dit seulement lequel.
// Mesuré sur les séances de l'auteur : garde, buste penché, recul, accroupi et bras lents ne donnent presque jamais 2,2 g ;
// une frappe en donne 3 à 9. L'image, seule, en refusait une sur six, et davantage dans les enchaînements.
// La main part en moyenne 150 ms avant que l'image la voie à pleine vitesse : on lui laisse le temps de dire le nom.
// Le nom : l'image voit souvent l'élan avant la frappe, et un crochet passait alors pour un direct. Tant que le geste vu est mou et que la
// Joy-Con reste agitée, la vraie frappe n'est pas encore passée : on attend, pendant que le personnage joue un départ commun
// (moteur.js, état « depart »). Si le délai est dépassé, le coup part dans le doute, et peut encore changer de nom avant que le gant arrive.
// Mesuré sur 88 coups demandés, séances cachées au modèle : bon coup joué 73 % en version 100 (8 pas joués), 88 % ainsi (3 pas joués).
// corps : un nom « au corps » attend jusqu'à ce temps après la poussée, souvent la vraie frappe vers la tête n'est pas encore passée.
// Mesuré sur 390 coups demandés avec Joy-Con : noms faux 41 → 26, environ 10 ms de retard en moyenne.
// bas, net2 : bien baissé, et un geste déjà assez franc, le coup au corps est évident : il part sans attendre. Partie filmée du 1er janvier 2027 :
// retard des coups au corps 357 → 248 ms (médiane), un coup juste de moins sur 502 demandés.
export const REGLES={sur:2.2,net:2.75,refus:-2,avant:300,apres:520,delai:380,mou:7,plein:12,calme:1.8,fusion:430,rebond:720,part:.7,correction:260,plus:1.05,file:480,places:2,corps:450,bas:.42,net2:-.5};
// corriger(x) : les corrections de nom de la caméra (coups.js : dedans, hauteur), faites avant de lire le nom d'un geste.
export function creerArbitre(R=REGLES,corriger=()=>{}){
  const M={G:null,D:null},der={G:null,D:null},recents=[];let file=[],change=[];
  const proche=(x,i)=>x.bras===i.c&&x.g[0].t>i.t-R.avant&&x.g[0].t<i.t+R.apres&&x.pic>=3.5,franc=x=>x.pic>=3.8&&x.net>=(x.vite?-.65:-.95),nom=x=>{corriger(x);return x.type||x.proche};
  // un geste franc d'abord, puis le plus vif ; à vitesse presque égale, le plus récent, mieux connu
  const garder=(i,x)=>{const f=franc(x);if(!i.x||f&&!i.ok||f===i.ok&&x.pic>=i.x.pic*.97)i.x=x;if(f)i.ok=true};
  return{
    remise(){M.G=M.D=der.G=der.D=null;recents.length=0;file=[];change=[]},
    // La Joy-Con a senti une poussée. Renvoie 'coup', 'suite' (le même coup qui continue) ou 'rebond' (le bras qui revient).
    impact(c,t,force){
      if(force<R.sur)return'faible';const a=M[c],d=der[c];
      if(a){a.force=Math.max(a.force,force);return'suite'}
      if(d&&t-d.t<R.fusion){d.force=Math.max(d.force,force);return'suite'}
      if(d&&t-d.t<R.rebond&&force<d.force*R.part)return'rebond';
      const i=M[c]={c,t,force,x:null,ok:false};for(const x of recents)if(proche(x,i)&&(!d||x.g[0].t>d.pic+120))garder(i,x);return'coup';
    },
    // L'image a vu un geste. Renvoie vrai s'il appartient à une poussée : il ne doit pas compter une deuxième fois.
    geste(x,now){
      recents.push(x);while(recents.length&&now-recents[0].g[0].t>1200)recents.shift();
      const i=M[x.bras],d=der[x.bras];if(i&&proche(x,i)){garder(i,x);return true}
      if(!d)return false;const p=x.g[0].t;
      if(d.type&&now-d.dit<=R.correction&&p>d.t-R.avant&&x.pic>d.vif*R.plus){d.vif=x.pic;d.pic=p;if(nom(x)!==d.type){d.type=nom(x);change.push({bras:x.bras,type:d.type,x})}return true}
      return p>d.t-R.avant&&p<Math.max(d.t+R.fusion,d.pic+200);
    },
    // un coup vu par l'image seule vient d'être joué : une poussée tardive ne doit pas le doubler
    joue(c,t){der[c]={t:t-150,force:3,pic:t,vif:1e9,type:null,dit:-1e9}},
    // le geste que l'image propose pour le coup qui attend encore son nom
    vu:c=>M[c]&&M[c].x,
    // À chaque image : les coups décidés. Sans geste franc à l'image, le coup part quand même au bout du délai.
    // force(c) : ce que la Joy-Con sent en ce moment. Tant qu'elle est agitée et que le geste vu est mou, c'est l'élan : on attend la frappe.
    decider(now,force=()=>0){
      const o=[];for(const c of['G','D']){const i=M[c];if(!i)continue;const x=i.x,age=now-i.t;const sur=i.ok&&(x.pic>=R.plein||x.pic>=R.mou&&force(c)<R.calme);if(!(sur||age>R.delai))continue;if(x&&age<=R.corps&&!(x.place?.bas>R.bas&&x.net>=R.net2)&&(nom(x).endsWith('corps')||x.nomIA?.endsWith('corps')))continue;M[c]=null;if(age>900)continue;// le jeu était en pause
        // une poussée faible, entre la garde et la frappe : l'image doit être à peu près d'accord
        if(i.force<R.net&&!(x&&x.net>R.refus))continue;
        der[c]={t:i.t,force:i.force,pic:x?x.g[0].t:i.t+150,vif:x?x.pic:0,type:x?nom(x):null,dit:now};o.push({bras:c,type:x?nom(x):null,x,sur,force:i.force,t:i.t})}
      return o.sort((a,b)=>a.t-b.t);
    },
    // les coups dont le nom vient de changer
    corrections(){const l=change;change=[];return l},
    // La petite file d'attente : un coup reconnu trop tôt attend que l'animation d'avant ait touché, au lieu d'être perdu.
    ranger(p,now){if(file.length>=R.places)return false;file.push({...p,range:now});return true},
    servir(now,jouer){while(file.length){if(now-file[0].range>R.file){file.shift();continue}if(!jouer(file[0]))break;file.shift()}return file.length},
    renommer(bras,type){const p=file.filter(p=>p.bras===bras).at(-1);if(p)p.type=type;return!!p},
    get file(){return file.length}
  };
}
