// Les adversaires. Chacun a sa façon de boxer : c'est elle qu'il faut comprendre pour gagner, pas seulement taper plus fort.
//  lecture : à quel point il remarque tes habitudes (0 rien, 1 tout). rythme : temps entre ses attaques. prep : temps pendant lequel on
//  voit venir son coup. force : ses dégâts. suite : chance d'enchaîner. ecart : distance qu'il aime. choix : ses coups préférés.
export const STYLES={
  cogneur:{nom:'Le cogneur',phrase:'Il frappe fort, mais on le voit venir. Esquive, puis punis.',couleur:'#E5533B',lecture:.45,rythme:1,prep:1.08,force:1.25,pv:1.1,garde:1.25,suite:.18,ecart:-.12,choix:{'direct-tete':.7,'crochet-tete':1.5,'direct-corps':.6,'crochet-corps':1.4}},
  contreur:{nom:'Le contreur',phrase:'Il attend ton erreur. Varie tes coups, il lit les habitudes.',couleur:'#7A5CE6',lecture:.95,rythme:1.02,prep:.9,force:1.12,pv:1.02,garde:.9,suite:.12,ecart:.08,choix:{'direct-tete':1.4,'crochet-tete':1.1,'direct-corps':.8,'crochet-corps':.7}},
  technicien:{nom:'Le technicien',phrase:'Rapide et mobile. Il touche peu fort, mais il enchaîne.',couleur:'#2EC4B6',lecture:.7,rythme:.85,prep:.86,force:.78,pv:1,garde:.75,suite:.42,ecart:.26,choix:{'direct-tete':1.7,'crochet-tete':.8,'direct-corps':1.3,'crochet-corps':.7}}
};
export const NOMS_STYLE=Object.keys(STYLES);
// Retient ce que fait le joueur. Le même coup de la même main, encore et encore : il le voit venir.
export function creerLecteur(){
  let l=[],rep=0;
  return{
    remise(){l=[];rep=0},get repete(){return rep},get coups(){return l.length},
    noter(t,cote,type){const d=l[l.length-1];rep=d&&d.cote===cote&&d.type===type&&t-d.t<4?rep+1:1;l.push({t,cote,type});if(l.length>12)l.shift();return rep},
    // chance qu'il esquive le coup qui part maintenant
    chance(lecture){const d=l[l.length-1];if(!d)return 0;const part=l.length>=7?l.filter(x=>x.type===d.type&&x.cote===d.cote).length/l.length:0;return Math.min(.92,lecture*([0,0,.12,.55,.8,.92][Math.min(rep,5)]+Math.max(0,part-.5)*.8))}
  };
}
// Ce que dit le coach entre deux rounds : une seule chose, la plus utile, d'après ce qui s'est vraiment passé.
// dernier : ce qu'il a dit au round d'avant ; si rien ne change, il insiste autrement.
// seul : le joueur n'a pas de joystick, on ne lui demande donc jamais d'avancer ni de reculer.
export const conseil=(r,dernier='',seul=false)=>{
  const c=[];const t=r.touches+r.bloques+r.loin+r.luiEsquive;
  c.push([r.luiEsquive*1.6+r.repete*.5,'Il te lit. Change de main, change de hauteur.']);
  c.push([r.teteNue*1.5,'Il te touche à la tête. Monte tes gants quand il arme son coup.']);
  c.push([r.corpsNu*1.6,'Il travaille ton ventre. Baisse les coudes quand il descend.']);
  c.push([seul?0:r.loin*1.2,'Tu frappes de trop loin. Avance, puis tape.']);
  c.push([r.pres*1.1,seul?'Tu es collé à lui. Passe à l’uppercut.':'Tu es collé à lui. Recule d’un pas pour tes directs, ou passe à l’uppercut.']);
  c.push([r.ample*1.5,'Tes coups sont trop larges, il les voit partir. Fais plus court.']);
  c.push([r.vide*2.2,'Tu t’essouffles. Moins de coups, mais des vrais.']);
  c.push([t>=8&&r.bloques>r.touches?r.bloques*.8:0,r.bloquesTete>r.bloques*.6?'Il garde haut. Descends au corps, il va ouvrir.':'Il se protège bien. Feinte d’abord, frappe ensuite.']);
  c.push([t<6?3:0,seul?'Tu ne frappes pas assez. Lâche tes coups.':'Tu ne frappes pas assez. Va le chercher.']);
  c.sort((a,b)=>b[0]-a[0]);const m=c[0];if(m[0]>=2&&m[1]===dernier)return c[1][0]>=2?'Toujours pareil, écoute-moi. '+c[1][1]:'Toujours pareil, écoute-moi. '+m[1];return m[0]>=2?m[1]:r.contres?'Très beaux contres. Continue comme ça.':'C’est bien. Garde ce rythme.';
};
