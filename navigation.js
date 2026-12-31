// Menus à la manette et au clavier : les flèches ou le stick déplacent le choix, A valide, B revient.
// Gauche et droite sur une ligne de réglage changent sa valeur.
const REPOS=.35,POUSSE=.62;
// prefere : le bouton à encadrer d'abord, s'il y en a un de mieux que le bouton principal
export function creerNavigation({zone,retour,pause,prefere=()=>null,valider=()=>false,bip=()=>{},sentir=()=>{}}){
  let actuel=null,tenu=null,suivant=0,ouverte=0,avant=null;
  const visibles=z=>[...z.querySelectorAll('button,a[href],input[type=range]')].filter(e=>!e.disabled&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
  const montrer=e=>{if(actuel===e&&e&&e.classList.contains('foyer'))return;actuel?.classList.remove('foyer');actuel=e;if(!e)return;e.classList.add('foyer');e.focus({preventScroll:true});e.scrollIntoView({block:'nearest',inline:'nearest'})};
  const choix=()=>{const z=zone();if(!z)return null;const l=visibles(z);if(!l.length)return null;if(!actuel||!l.includes(actuel))montrer(l.includes(document.activeElement)?document.activeElement:l.find(e=>e===prefere())||l.find(e=>e.classList.contains('go'))||l[0]);return l};
  const aller=d=>{
    const avait=actuel,vu=actuel&&actuel.classList.contains('foyer'),l=choix();if(!l)return false;
    // cadre caché par la souris : il revient et bouge tout de suite, sinon le premier appui semble perdu
    if(!vu){montrer(actuel);if(avait!==actuel){bip(0);return true}}
    const[dx,dy]={gauche:[-1,0],droite:[1,0],haut:[0,-1],bas:[0,1]}[d],r=actuel.getBoundingClientRect(),X=r.left+r.width/2,Y=r.top+r.height/2;
    if(dx&&actuel.type==='range'){actuel.value=+actuel.value+dx*(+actuel.step||1);actuel.dispatchEvent(new Event('input',{bubbles:true}));return true}
    if(dx&&actuel.classList.contains('cycle')){actuel.click();sentir();return true}
    // dans les réglages, haut et bas suivent la liste, d'une colonne à l'autre, puis « Retour »
    const col=actuel.closest('.colonnes'),suite=col&&dy?l[l.indexOf(actuel)+dy]:null;if(suite){montrer(suite);bip(1);sentir();return true}
    let b=null,n=1e9;for(const e of l)if(e!==actuel){const q=e.getBoundingClientRect(),x=q.left+q.width/2-X,y=q.top+q.height/2-Y,devant=dx?x*dx:y*dy;if(devant<6)continue;
      // l'écart de côté est nul quand les deux boutons se font face
      const cote=dx?Math.max(0,q.top-r.bottom+4,r.top-q.bottom+4):Math.max(0,q.left-r.right,r.left-q.right);if(dx&&cote>0)continue;const s=devant+cote*2.5+(dx?0:Math.abs(q.left-r.left)*.05);if(s<n){n=s;b=e}}
    if(b){montrer(b);bip(1);sentir()}return true;
  };
  const agir=()=>{if(valider())return true;const vu=actuel&&actuel.classList.contains('foyer');if(!choix())return false;if(!vu&&!actuel)return false;actuel.click();sentir();return true};
  // souris : le cadre de la manette disparaît
  addEventListener('pointermove',()=>{if(actuel){actuel.classList.remove('foyer')}},{passive:true});
  return{
    aller,agir,montrer,choix,
    // un écran vient de s'ouvrir : on part de son bouton principal, et on ignore un court moment les boutons déjà serrés dans la main
    ecran(){actuel?.classList.remove('foyer');actuel=null;ouverte=performance.now()},
    // manette en main : le bouton choisi est encadré dès l'ouverture, sinon le premier appui semble perdu
    accueillir(){const a=document.activeElement;if(!actuel&&performance.now()-ouverte>120&&zone()&&!(a&&a.matches('input:not([type=range]),textarea,select')))choix()},
    bouton(nom){
      if(nom==='plus'||nom==='moins'){pause();return}
      const depuis=performance.now()-ouverte;if(depuis<(zone()?.id==='end'?600:250))return;
      if(nom==='A'||nom==='stick')agir();else if(nom==='B')retour();
      else if(['haut','bas','gauche','droite'].includes(nom))aller(nom);
    },
    stick(x,y){
      const n=performance.now(),l=Math.hypot(x,y);if(l<REPOS){tenu=null;return}if(l<POUSSE)return;
      const d=Math.abs(x)>Math.abs(y)?(x<0?'gauche':'droite'):(y>0?'haut':'bas');
      if(d!==tenu){tenu=d;suivant=n+420}else if(n<suivant)return;else suivant=n+170;
      if(zone())aller(d);
    }
  };
}
