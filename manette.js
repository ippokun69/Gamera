// Manette classique (boutons Xbox) par la Gamepad API du navigateur. Ici : les commandes (données) et la lecture. Aucune règle du jeu.
// Les Joy-Con passent par joycon.js, puis par creerPaire si le joueur les utilise comme une manette. Si le navigateur les montre aussi comme manettes, elles sont écartées, sinon un appui compterait deux fois.
const NOMS=['A','B','X','Y','LB','RB','LT','RT','vue','menu','L3','R3','haut','bas','gauche','droite'];
// Les coups. Un bouton seul, ou avec LB (au corps) ou RB (uppercut) maintenu. -1 : main gauche, 1 : main droite.
const FRAPPES={X:['direct',-1],Y:['direct',1],A:['crochet',-1],B:['crochet',1]};
export const COULEURS_BOUTON={A:'#3FAE49',B:'#E5343B',X:'#2E7DE6',Y:'#F2B705'};
// Deux Joy-Con utilisées comme une manette : chaque bouton garde la place qu'il a sur une manette Xbox, l'écran montre sa lettre.
const PLACES={Y:'X',X:'Y',B:'A',A:'B',L:'LB',R:'RB',ZL:'LT',ZR:'RT',plus:'menu',moins:'menu',haut:'haut',bas:'bas',gauche:'gauche',droite:'droite'};
export const LETTRES_JOYCON={X:'Y',Y:'X',A:'B',B:'A',LB:'L',RB:'R',LT:'ZL',RT:'ZR'};
const PAIRE='paire';// pas « joy-con » : estJoycon l'écarterait
export const REGLES={zone:.24,gachette:.35,pousse:.6,relache:.4,net:1.4};
// tenus : les boutons enfoncés en ce moment. LB et RB ensemble : l'uppercut au corps.
export const coupDe=(bouton,tenus)=>{
  const f=FRAPPES[bouton];if(!f)return null;const[g,cote]=f;
  if(g==='crochet'&&tenus.has('RB'))return{cote,type:tenus.has('LB')?'uppercut-corps':'uppercut'};
  return{cote,type:g+(tenus.has('LB')?'-corps':'-tete')};
};
// L'inverse, pour l'affichage : les boutons d'un coup, dans l'ordre où on les presse
export const boutonsDe=(type,cote)=>{
  const[g,ou]=type.split('-'),b=Object.keys(FRAPPES).find(k=>FRAPPES[k][0]===(g==='uppercut'?'crochet':g)&&FRAPPES[k][1]===cote);
  return g==='uppercut'?ou==='corps'?['LB','RB',b]:['RB',b]:ou==='corps'?['LB',b]:[b];
};
export const estJoycon=id=>/joy-?con/i.test(id)||/057e/i.test(id)&&/2006|2007|200e/i.test(id);
const stick=(x=0,y=0)=>{const l=Math.hypot(x,y);if(!(l>REGLES.zone))return[0,0];const k=Math.min(1,(l-REGLES.zone)/(.95-REGLES.zone))/l;return[x*k,-y*k]};// y vers le haut
// Rend une fausse manette standard, ou null. etat : {tenus, gauche, droit}, ou null si les deux Joy-Con ne sont pas là.
// Hors combat elle ne dit rien : dans les menus, ce sont les vraies lettres des Joy-Con qui comptent. Un bouton déjà serré
// quand le combat reprend n'agit pas avant d'être relâché.
export function creerPaire(vibrer=()=>{}){
  let joue=false,caches=new Set();const vibrationActuator={playEffect:async(_,o)=>vibrer(o.duration,o.strongMagnitude)};
  return(etat,enJeu)=>{
    if(!etat){joue=false;return null}
    const t=new Set([...etat.tenus].map(n=>PLACES[n]).filter(Boolean));if(enJeu&&!joue)caches=new Set(t);joue=enJeu;for(const n of caches)if(!t.has(n))caches.delete(n);
    const s=v=>enJeu?[v[0],-v[1]]:[0,0];
    return{id:PAIRE,index:PAIRE,connected:true,mapping:'standard',vibrationActuator,axes:[...s(etat.gauche),...s(etat.droit)],buttons:NOMS.map(n=>{const p=enJeu&&t.has(n)&&!caches.has(n);return{pressed:p,value:p?1:0}})};
  };
}
export function creerManette({source=()=>navigator.getGamepads?.()||[],surBouton=()=>{},surEtat=()=>{}}={}){
  let appareil=null,index=null;
  const M={presente:false,tenus:new Set(),gauche:[0,0],droit:[0,0],garde:null,
    // à appeler à chaque image
    lire(){
      let l=[];try{l=[...source()]}catch(e){}
      const p=l.filter(x=>x&&x.connected!==false&&x.mapping==='standard'&&!estJoycon(x.id||'')),neuve=q=>q.buttons.some(b=>b.pressed);
      // la manette suivie, sinon la première ; une autre prend la main dès qu'on appuie dessus et que la première ne fait rien
      let g=p.find(x=>x.index===index)||null;if(!g||!neuve(g)&&p.some(x=>x!==g&&neuve(x)))g=p.find(neuve)||g||p[0]||null;
      if(!g){if(M.presente){appareil=index=null;M.presente=false;M.tenus=new Set();M.gauche=[0,0];M.droit=[0,0];M.garde=null;surEtat()}return}
      const avant=M.tenus,t=new Set();g.buttons.forEach((b,i)=>{const n=NOMS[i];if(n&&(n==='LT'||n==='RT'?b.value>REGLES.gachette||b.pressed&&!(b.value>0):b.pressed))t.add(n)});
      const change=index!==g.index;appareil=g;index=g.index;M.tenus=t;M.gauche=stick(g.axes[0],g.axes[1]);M.droit=stick(g.axes[2],g.axes[3]);
      // deux gâchettes : la dernière serrée gagne
      const LT=t.has('LT'),RT=t.has('RT');M.garde=LT&&RT?(!avant.has('RT')?'corps':!avant.has('LT')?'tete':M.garde):LT?'tete':RT?'corps':null;
      // l'appui qui fait découvrir la manette ne commande rien
      if(change){M.presente=true;surEtat();return}
      for(const n of t)if(!avant.has(n))surBouton(n);
    },
    get paire(){return M.presente&&index===PAIRE},
    // dans les menus : les flèches, sinon le stick gauche
    menu(){const d=n=>M.tenus.has(n)?1:0,x=d('droite')-d('gauche'),y=d('haut')-d('bas');return x||y?[x,y]:M.gauche},
    vibrer(ms=90,force=.5){try{appareil?.vibrationActuator?.playEffect('dual-rumble',{duration:ms,strongMagnitude:Math.min(1,force),weakMagnitude:Math.min(1,force*.7)})?.catch?.(()=>{})}catch(e){}}
  };
  return M;
}
// Le stick droit fait les esquives : un coup sec suffit ; tenu, le personnage reste baissé ou penché. On peut changer de sens sans relâcher (net : il faut alors que le nouveau sens soit franc).
export function creerEsquiveStick(){
  let sens=null;
  return{remise(){sens=null},
    // rend {debut} au départ, {tenue} tant qu'elle dure, {fin} au relâchement, ou null
    image(t,[x,y]){
      const l=Math.hypot(x,y);
      if(sens){if(l<REGLES.relache){const s=sens;sens=null;return{fin:s}}const X=Math.abs(x),Y=Math.abs(y),d=l<REGLES.pousse?null:X>Y*REGLES.net?x<0?'gauche':'droite':Y>X*REGLES.net&&y<0?'bas':null;if(!d||d===sens)return{tenue:sens};sens=d;return{debut:d}}
      if(l<REGLES.pousse)return null;
      const d=Math.abs(x)>Math.abs(y)?x<0?'gauche':'droite':y<0?'bas':null;if(!d)return null;sens=d;return{debut:d};
    }};
}
