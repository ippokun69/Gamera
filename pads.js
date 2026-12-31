// Les deux joysticks dessinés sur l'écran du téléphone, quand on joue au doigt. Ici : les boutons et leur lecture, aucune règle du jeu.
// À gauche, l'esquive : en bas pour se baisser, sur les côtés pour se pencher. Elle suit les mêmes règles que le stick droit de la manette.
// À droite, la garde : le doigt posé protège la tête, tiré vers le bas il protège le ventre.
export const REGLES={rayon:.34,bas:.4};// rayon : la course du bouton, en part de la largeur du joystick ; bas : à partir d'où la garde descend
const ROND='<svg viewBox="0 0 100 100" aria-hidden="true">',FLECHE=(a,n='')=>`<path class="${n}" transform="rotate(${a} 50 50)" d="M50 93 41 82H59Z"/>`;
export function creerPads(){
  const P={esquive:[0,0],garde:null},tenus=[];let vu=false;
  const pad=(id,nom,dessin,lire)=>{
    const e=document.createElement('div');e.id=id;e.className='pad';e.hidden=true;e.setAttribute('role','img');e.setAttribute('aria-label',nom);e.innerHTML=`${ROND}${dessin}</svg><i></i><b>${nom}</b>`;document.body.append(e);
    const bouton=e.querySelector('i');let doigt=null;
    const lacher=()=>{doigt=null;bouton.style.transform='';e.classList.remove('tenu');lire(null)};
    const suivre=v=>{const z=e.getBoundingClientRect(),r=z.width*REGLES.rayon||1;let x=(v.clientX-z.left-z.width/2)/r,y=(v.clientY-z.top-z.height/2)/r;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}bouton.style.transform=`translate(${x*r}px,${y*r}px)`;lire([x,-y])};// y vers le haut, comme la manette
    e.addEventListener('pointerdown',v=>{v.preventDefault();if(doigt!==null)return;doigt=v.pointerId;try{e.setPointerCapture(doigt)}catch(x){}e.classList.add('tenu');suivre(v)});
    e.addEventListener('pointermove',v=>{if(v.pointerId===doigt)suivre(v)});
    for(const n of['pointerup','pointercancel','lostpointercapture'])e.addEventListener(n,v=>{if(v.pointerId===doigt)lacher()});
    tenus.push(lacher);return e;
  };
  const l=[pad('padEsquive','Esquive',FLECHE(0)+FLECHE(90)+FLECHE(-90),v=>{P.esquive=v||[0,0]}),
    pad('padGarde','Garde',FLECHE(0),v=>{P.garde=v?v[1]<-REGLES.bas?'corps':'tete':null})];
  P.montrer=oui=>{if(oui===vu)return;vu=oui;for(const e of l)e.hidden=!oui;if(!oui)for(const f of tenus)f()};
  P.contient=e=>!!e&&l.some(x=>x.contains(e));
  return P;
}
