// Page de test des Joy-Con : ce que chaque manette envoie vraiment, en direct, et pourquoi elle se tait.
import {creerJoycons,possible} from './joycon.js?v=105.92';
const $=i=>document.getElementById(i),attendre=ms=>new Promise(r=>setTimeout(r,ms)),NOMS={G:'Gauche',D:'Droite'},debut=performance.now();
// Boutons des rapports complets (0x30) : octet, bit, nom. En mode simple (0x3f), on sait seulement qu'un bouton est appuyé.
const TOUCHES={G:[[4,1,'Bas'],[4,2,'Haut'],[4,4,'Droite'],[4,8,'Gauche'],[4,0x40,'L'],[4,0x80,'ZL'],[4,0x20,'SL'],[4,0x10,'SR'],[3,1,'−'],[3,8,'Stick'],[3,0x20,'Capture']],D:[[2,1,'Y'],[2,2,'X'],[2,4,'B'],[2,8,'A'],[2,0x40,'R'],[2,0x80,'ZR'],[2,0x20,'SL'],[2,0x10,'SR'],[3,2,'+'],[3,4,'Stick'],[3,0x10,'Home']]};
const journal=[],vue={};let rapport=null,enTest=false;
const noter=(c,t)=>{const s=((performance.now()-debut)/1000).toFixed(1);journal.push({s:+s,main:c,t});if(journal.length>400)journal.shift();const l=document.createElement('li');l.textContent=`${s} s · ${c?NOMS[c]+' · ':''}${t}`;$('journal').prepend(l);while($('journal').children.length>200)$('journal').lastChild.remove()};
const dire=t=>{$('message').textContent=t};

for(const c of['G','D']){
  const s=document.createElement('section');s.className='carte';s.style.setProperty('--c',`var(--${c})`);
  s.innerHTML=`<h2>${NOMS[c]}</h2><p class="etat" role="status"><i></i><span>Pas connectée</span></p><p class="conseil">Clique sur « Ajouter une Joy-Con » et choisis-la dans la liste.</p>
<dl><div><dt>Mesures par s</dt><dd data-n="cad">–</dd></div><div><dt>Perdues</dt><dd data-n="perte">–</dd></div><div><dt>Plus long trou</dt><dd data-n="trou">–</dd></div><div><dt>Batterie</dt><dd data-n="pile">–</dd></div></dl>
<div class="zone"><canvas width="240" height="240" data-n="bulle" aria-label="Inclinaison de la manette"></canvas><canvas width="800" height="240" data-n="courbe" aria-label="Force ressentie pendant les 6 dernières secondes"></canvas></div>
<ul class="boutons">${TOUCHES[c].map(t=>`<li>${t[2]}</li>`).join('')}</ul>
<div class="actions"><button type="button" data-n="reveil" disabled>Réveiller</button><button type="button" data-n="vibre" disabled>Faire vibrer</button></div>`;
  $('cartes').append(s);const n=k=>s.querySelector(`[data-n=${k}]`);
  vue[c]={etat:s.querySelector('.etat span'),point:s.querySelector('.etat i'),conseil:s.querySelector('.conseil'),cad:n('cad'),perte:n('perte'),trou:n('trou'),pile:n('pile'),bulle:n('bulle'),courbe:n('courbe'),reveil:n('reveil'),vibre:n('vibre'),touches:[...s.querySelectorAll('.boutons li')],forces:[],acc:null,simple:0,impacts:0,max:0,dernier:''};
  vue[c].reveil.addEventListener('click',async()=>{noter(c,'Réveil demandé');vue[c].reveil.disabled=true;await joy.relancer(c);vue[c].reveil.disabled=false});
  vue[c].vibre.addEventListener('click',()=>{noter(c,'Vibration demandée');joy.vibrer(c,300,.7)});
}
const joy=creerJoycons({
  surJournal:noter,
  surBrut:(c,id,v)=>{
    const e=vue[c];
    if(id===0x3f){e.simple=performance.now();const b=v.byteLength>1&&(v.getUint8(0)||v.getUint8(1));if(b)e.touches.forEach(l=>l.classList.remove('on'));return}
    if(id!==0x30||v.byteLength<12)return;TOUCHES[c].forEach(([o,bit],i)=>e.touches[i].classList.toggle('on',!!(v.getUint8(o)&bit)));
  },
  surDonnee:(c,t,b)=>{const e=vue[c],k=b.join();if(k===e.dernier)return;e.dernier=k;const un=joy.M[c]&&joy.M[c].un||4096,g=Math.hypot(b[0],b[1],b[2])/un;e.acc=[b[0]/un,b[1]/un,b[2]/un];e.forces.push([performance.now(),g]);e.max=Math.max(e.max,g);while(e.forces.length&&performance.now()-e.forces[0][0]>6200)e.forces.shift()},
  surImpact:(c,x)=>{vue[c].impacts++;noter(c,`Coup senti : ${x.force.toFixed(1)} g`)},
  surEtat:()=>{for(const c of['G','D'])if(!joy.M[c]&&vue[c].la){vue[c].la=false;noter(c,'Déconnectée par Windows')}else if(joy.M[c])vue[c].la=true;$('bTest').disabled=enTest||!joy.M.G&&!joy.M.D}
});

// Un état clair et quoi faire, d'après ce que la manette envoie
const diagnostic=(c,b)=>{
  const m=joy.M[c],e=vue[c],n=performance.now();
  if(!m)return['#66739a','Pas connectée',e.la===false?'Windows a perdu la liaison. Appuie sur un bouton de la manette.':'Clique sur « Ajouter une Joy-Con » et choisis-la dans la liste.'];
  if(!m.pret||m.occupe)return['var(--moyen)','Réglage en cours…','J’envoie les ordres et j’attends la réponse.'];
  if(!b||b.cadence<1){
    if(m.echecs>0)return['var(--mal)','Injoignable','Windows la croit connectée, mais les ordres ne partent pas. Appuie sur un bouton, puis « Réveiller ». Sinon, refais l’appairage.'];
    if(n-e.simple<5000)return['var(--mal)','Mode simple : boutons seulement','La liaison marche, mais l’ordre d’envoi continu s’est perdu. Je réessaie tout seul.'];
    return['var(--mal)','Muette','Elle est ouverte mais n’envoie rien. Appuie sur un bouton : si la batterie est vide ou si elle dort, c’est ici que ça se voit.'];
  }
  if(m.vides>60)return['var(--mal)','Capteurs éteints','Les boutons arrivent, pas les mouvements. Je rallume les capteurs.'];
  if(b.perte>.35)return['var(--mal)','Signal faible','Beaucoup de mesures se perdent. Rapproche-la du PC, ou mets une clé Bluetooth devant avec une rallonge USB.'];
  if(b.perte>.12)return['var(--moyen)','Signal moyen','Jouable. Moins de distance ou moins d’appareils Bluetooth aideront.'];
  return['var(--bon)','Bon signal',b.cadence<45?'Manette lente d’origine, sans doute une autre marque. Ça suffit.':'Rien à faire.'];
};
const dessiner=c=>{
  const e=vue[c],n=performance.now(),k=e.courbe,x=k.getContext('2d'),W=k.width,H=k.height;x.clearRect(0,0,W,H);
  const y=g=>H-14-Math.min(8,g)/8*(H-28);x.font='20px sans-serif';x.fillStyle=x.strokeStyle='#5d6b97';x.lineWidth=1;for(const g of[1,4,8]){x.beginPath();x.moveTo(44,y(g));x.lineTo(W,y(g));x.stroke();x.fillText(g+' g',4,y(g)+7)}
  x.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue('--'+c);x.lineWidth=3;x.beginPath();let av=null;for(const[t,g]of e.forces){const X=W-(n-t)/6000*(W-44);if(X<44)continue;if(av==null||t-av>400)x.moveTo(X,y(g));else x.lineTo(X,y(g));av=t}x.stroke();
  const b=e.bulle.getContext('2d');b.clearRect(0,0,240,240);b.strokeStyle='#5d6b97';b.lineWidth=2;for(const r of[100,50]){b.beginPath();b.arc(120,120,r,0,7);b.stroke()}
  if(e.acc&&e.forces.length&&n-e.forces[e.forces.length-1][0]<600){const[p,q]=e.acc,l=Math.max(1,Math.hypot(p,q));b.fillStyle=x.strokeStyle;b.beginPath();b.arc(120+q/l*100,120-p/l*100,18,0,7);b.fill()}
};
let tMaj=0;const boucle=n=>{
  requestAnimationFrame(boucle);for(const c of['G','D'])dessiner(c);if(n-tMaj<400)return;tMaj=n;
  for(const c of['G','D']){
    const e=vue[c],m=joy.M[c],b=m?joy.bilan(c,performance.now()-3000):null,[f,t,s]=diagnostic(c,b);
    e.point.style.background=f;if(e.etat.textContent!==t){e.etat.textContent=t;if(m||e.vu)noter(c,t);e.vu=true}if(e.conseil.textContent!==s)e.conseil.textContent=s;
    const vit=b&&b.cadence>=1;e.cad.textContent=m?Math.round(b.cadence):'–';e.perte.textContent=vit?Math.round(b.perte*100)+' %':'–';e.trou.textContent=vit?Math.round(b.trou)+' ms':'–';e.pile.textContent=m&&m.batterie!=null?m.batterie+' %':'–';
    e.reveil.disabled=!m||!m.pret||m.occupe;e.vibre.disabled=!m||!m.pret;
  }
};requestAnimationFrame(boucle);

$('bAjouter').addEventListener('click',async()=>{
  if(!possible()){dire('Ce navigateur ne sait pas lire les Joy-Con. Utilise Chrome ou Edge sur PC.');return}
  try{const n=await joy.demander();dire(n?'':'Aucune manette choisie. Si la liste est vide, connecte d’abord les Joy-Con dans les paramètres Bluetooth de Windows.')}
  catch(x){dire('Impossible d’ouvrir la manette. Ferme Steam ou l’autre onglet du jeu, puis réessaie.');noter(null,'Erreur : '+(x.message||x))}
});
const photo=c=>{const m=joy.M[c];return m?{types:Object.fromEntries(Object.entries(m.types).map(([k,v])=>['0x'+(+k).toString(16),v])),relances:m.relances,erreurs:m.erreurs,batterie:m.batterie,nom:m.app.productName}:null};
$('bTest').addEventListener('click',async()=>{
  enTest=true;$('bTest').disabled=true;const r=rapport={format:'gamera-joycon-1',version:105.92,date:new Date().toISOString(),navigateur:navigator.userAgent,etapes:[],journal};
  for(const[id,t,s]of[['repos','Pose les deux Joy-Con sur la table, sans les toucher',5],['bouge','Prends-les et bouge doucement les deux mains',5],['coups','Donne des petits coups de poing, une main après l’autre',5],['loin','Va à ta place de jeu et mets-toi en garde',5]]){
    for(const c of['G','D']){vue[c].max=0;vue[c].impacts=0}const t0=performance.now();for(let k=s;k>0;k--){dire(`${t}… ${k}`);await attendre(1000)}
    r.etapes.push({id,...Object.fromEntries(['G','D'].map(c=>{const b=joy.M[c]?joy.bilan(c,t0):null;return[c,b&&{cadence:+b.cadence.toFixed(1),perte:+b.perte.toFixed(2),trou:Math.round(b.trou),max:+vue[c].max.toFixed(1),coups:vue[c].impacts}]}))});
  }
  r.manettes={G:photo('G'),D:photo('D')};enTest=false;$('bTest').disabled=false;$('bFichier').disabled=false;
  dire('Test terminé.\n'+['G','D'].map(c=>{const l=r.etapes.map(e=>e[c]).filter(Boolean);if(!l.length)return`${NOMS[c]} : pas connectée`;const cad=l.reduce((a,b)=>a+b.cadence,0)/l.length;if(cad<1)return`${NOMS[c]} : muette pendant tout le test`;const p=l.reduce((a,b)=>a+b.perte,0)/l.length;return`${NOMS[c]} : ${Math.round(cad)} mesures/s, ${Math.round(p*100)} % perdues, ${l.reduce((a,b)=>a+b.coups,0)} coups sentis`}).join('\n'));
});
$('bFichier').addEventListener('click',()=>{const a=document.createElement('a'),u=URL.createObjectURL(new Blob([JSON.stringify(rapport)],{type:'application/json'}));a.href=u;a.download=`gamera-joycon-${rapport.date.slice(0,16).replace(/[:T]/g,'-')}.json`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000)});
if(possible())joy.reprendre();else dire('Ce navigateur ne sait pas lire les Joy-Con. Utilise Chrome ou Edge sur PC.');
