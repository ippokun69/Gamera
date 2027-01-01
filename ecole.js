// « Entraîner l'IA » : le jeu demande un coup ou un enchaînement, le joueur le fait plusieurs fois, et son personnage le joue comme en
// combat, avec le même moteur. Le jeu compare tout seul ce qu'il a demandé et ce qu'il a compris. Si le personnage a mal bougé, le
// joueur le signale tout de suite ; s'il s'est trompé lui-même, il refait. Chaque essai est noté avec les mesures (partie.js).
import {NOMS} from './coups.js?v=106.5';
const BLANC='#fff',GRIS='#C9D3E4',JAUNE='#FFD23F',VERT='#7BE07B',ROUGE='#FF7A6B',ENCRE='#1B2A41';
const T='direct-tete',DC='direct-corps',H='crochet-tete',HC='crochet-corps',U='uppercut',UC='uppercut-corps';
// a : main avant, r : main arrière. Elles s'échangent pour un gaucher.
export const PROGRAMMES={
  coups:{nom:'Coups un par un',fois:4,series:[['a',T],['r',T],['a',H],['r',H],['a',U],['r',U],['a',DC],['r',DC],['a',HC],['r',HC],['a',UC],['r',UC]].map(c=>[c]),
    aides:{[UC]:'Baisse-toi, puis remonte un peu le poing dans les côtes'}},
  combos:{nom:'Combinaisons',fois:4,series:[
    [['a',T],['r',T]],[['a',T],['a',T]],[['a',T],['a',T],['r',T]],[['a',T],['r',T],['a',H]],[['r',T],['a',H],['r',T]],
    [['a',T],['r',U]],[['a',H],['r',H]],[['a',HC],['a',H]],[['r',U],['a',H]],[['a',DC],['r',H]]]},
  // Avant la première partie d'arcade, environ 30 s : un geste de chaque, puis se protéger. vite : temps raccourcis, une seule fois chacun.
  echauffement:{nom:'Échauffement',fois:1,vite:true,series:[[['a',T]],[['r',T]],[['a',H]],[['r',H]],[['a',U]],[['r',U]],{defense:'garde'},{defense:'esquive'},[['a',T],['r',T]]],
    aides:{[T]:'Envoie le poing vers la caméra, puis reviens en garde',[H]:'Le poing part du côté et traverse',[U]:'Descends un peu, puis remonte le poing',garde:'Lève les deux gants devant ton visage',esquive:'Penche-toi franchement d’un côté'}}
};
export const dire=l=>l.map(([m,t],i)=>{const n=NOMS[t].toLowerCase().replace(' à la tête',l.length>1?'':' à la tête'),x=n.replace(/^(direct|crochet|uppercut)/,`$1 ${m==='G'?'gauche':'droit'}`);return i?x:x[0].toUpperCase()+x.slice(1)}).join(', ');
// ce qui a été compris, face à ce qui était demandé, coup par coup et dans l'ordre
const DEFENSES={garde:'Protège ta tête',esquive:'Esquive !'},titre=r=>r.defense?DEFENSES[r.defense]:dire(r.coups);
export const comparer=(voulu,vu)=>{
  const n=voulu.length,m=vu.length,D=Array.from({length:n+1},(_,i)=>Array.from({length:m+1},(_,j)=>i&&j?0:i*2+j*2)),cout=(a,b)=>a[0]===b[0]?a[1]===b[1]?0:1:3;
  for(let i=1;i<=n;i++)for(let j=1;j<=m;j++)D[i][j]=Math.min(D[i-1][j-1]+cout(voulu[i-1],vu[j-1]),D[i-1][j]+2,D[i][j-1]+2);
  const o=[];let i=n,j=m;while(i||j){if(i&&j&&D[i][j]===D[i-1][j-1]+cout(voulu[i-1],vu[j-1])){const c=cout(voulu[i-1],vu[j-1]);o.unshift({voulu:i-1,vu:j-1,quoi:c===0?'juste':c===1?'nom':'main'});i--;j--}else if(i&&D[i][j]===D[i-1][j]+2){o.unshift({voulu:i-1,vu:null,quoi:'rate'});i--}else{o.unshift({voulu:null,vu:j-1,quoi:'trop'});j--}}
  return o;
};
// « Entraînement libre » : rien n'est demandé, rien n'est compté. On voit le dernier coup joué et, sans caméra, le rythme des coups, à changer sur place.
// Rend la place de chaque rythme à l'écran, pour le doigt et la souris.
export const dessinerLibre=(c,[W,H],{coup=null,temps=0,rythmes=null,choisi='',aide='',ignores=[]})=>{
  const haut=H>W,K=haut?Math.min(H*.62,W*1.25):H,cx=W/2,cases=[],txt=(s,x,y,z,f)=>{c.font=`800 ${z}px 'Barlow Condensed',sans-serif`;c.lineWidth=z*.16;c.lineJoin='round';c.strokeStyle=ENCRE;c.strokeText(s,x,y);c.fillStyle=f;c.fillText(s,x,y)};
  c.save();c.textAlign='center';c.textBaseline='middle';
  if(rythmes){const serre=W<H*1.5,y0=H*(serre?.14:.07),n=serre?2:rythmes.length,w=Math.min(W*.92/n,K*.3),h=K*.062;rythmes.forEach((r,i)=>{const x=cx+(i%n-(n-1)/2)*w,y=y0+(i/n|0)*h*1.15,on=r.id===choisi;c.fillStyle=on?JAUNE:'rgba(12,17,36,.78)';c.beginPath();c.roundRect(x-w*.48,y-h/2,w*.96,h,h/2);c.fill();c.font=`800 ${h*.6}px 'Barlow Condensed',sans-serif`;c.fillStyle=on?ENCRE:BLANC;c.fillText(r.nom,x,y);cases.push({id:r.id,x:x-w/2,y:y-h/2,w,h})});
    if(aide)txt(aide,cx,y0+h*(serre?2.1:1.05),K*.032,GRIS)}
  if(coup){const y=H*(haut?.85:.88);txt(dire([coup]),cx,y,K*.06,BLANC);if(temps)txt(`touche ${Math.round(temps*1000)} ms après l’appui`,cx,y+K*.05,K*.034,GRIS)}
  // caméra : les derniers gestes qui n'ont rien donné, avec la raison
  ignores.forEach((t,i)=>{c.globalAlpha=1-i*.28;txt(t,cx,H*(haut?.8:.83)-i*K*.042,K*.034,GRIS)});
  c.restore();return cases;
};
export function creerEcole({c,taille,symbole,beep,parler=()=>{},apprendre=()=>{},noter=()=>{},defense=()=>null,fin}){
  const E={actif:false},phase=(p,d)=>{E.phase=p;E.t=0;E.duree=d};
  const rep=()=>E.reps[E.i],suivante=()=>{E.vus=[];E.res=null;E.signale=false;const r=rep(),neuf=E.i===0||E.reps[E.i-1].serie!==r.serie;E.defendu=false;phase('annonce',E.vite?1.5:neuf?2.6:1.1);if(neuf)parler(titre(r))};
  const conclure=()=>{
    const r=rep();E.res=comparer(r.coups,E.vus.map(x=>[x.bras,x.type]));E.bon=r.defense?E.defendu:E.res.every(x=>x.quoi==='juste');phase('bilan',E.vite?.8:E.bon?1.5:2.3);beep(E.bon?880:260,E.bon?.12:.16,'triangle',.06);
  };
  // un essai est rangé quand son bilan est passé : le joueur a eu le temps de signaler
  const ranger=annule=>{
    const r=rep(),s=E.bilan[r.serie];if(!r.defense)noter({t:[E.tGo,E.tFin],serie:r.serie,voulu:r.coups,vus:E.vus.map(x=>[x.bras,x.type,x.t,...(x.avant?[x.avant]:[])]),bon:E.bon,signale:E.signale,annule});
    if(annule)return;s.n++;if(E.bon&&!E.signale)s.bons++;if(E.signale)s.signales++;
    for(const x of E.res){if(x.quoi!=='juste')s.fautes[x.quoi]=(s.fautes[x.quoi]||0)+1;
      // le nom demandé est sûr : même main, à la bonne place. C'est la meilleure des leçons.
      if((x.quoi==='juste'||x.quoi==='nom')&&E.vus[x.vu].v)apprendre(E.vus[x.vu].v,r.coups[x.voulu][1])}
  };
  const avancer=()=>{E.i++;if(E.i>=E.reps.length){E.actif=false;fin();return}suivante()};
  return{
    E,
    // seulement : ne refaire que ces séries (les ratés de la dernière fois)
    commencer(prog,gaucher,seulement=null){
      const p=PROGRAMMES[prog],m={a:gaucher?'D':'G',r:gaucher?'G':'D'};E.prog=prog;E.bilan={};E.reps=[];
      E.vite=!!p.vite;E.aides=p.aides;p.series.forEach((s,k)=>{if(seulement&&!seulement.includes(k))return;const defense=s.defense||null,coups=(defense?[]:s).map(([q,t])=>[m[q],t]);E.bilan[k]={liste:coups,n:0,bons:0,signales:0,fautes:{}};for(let i=0;i<p.fois;i++)E.reps.push({serie:k,coups,defense,fois:i+1,sur:p.fois})});
      E.i=0;E.actif=true;suivante();phase('annonce',3.4);
    },
    arreter(){E.actif=false},
    // le personnage vient de jouer un coup ; v : le mouvement, pour apprendre
    joue(bras,type,v=null){if(!E.actif||E.phase!=='go')return;E.vus.push({bras,type,v,t:Math.round(performance.now())});E.der=E.t},
    renomme(bras,type,v=null){const x=E.vus.findLast(x=>x.bras===bras);if(x&&E.phase!=='annonce'){x.avant??=x.type;x.type=type;if(v)x.v=v}},
    get ecoute(){return E.actif&&!E.vite&&(E.phase==='bilan'||E.phase==='annonce'&&E.i>0&&E.t<.8)},
    signaler(){if(!E.actif||E.phase!=='bilan'||E.signale)return false;E.signale=true;E.t=0;E.duree=1.5;beep(520,.08,'triangle',.06);return true},
    // c'est le joueur qui s'est trompé : l'essai ne compte pas, on le refait
    refaire(){if(!E.actif||E.phase!=='bilan')return false;ranger(true);beep(400,.08,'triangle',.06);suivante();return true},
    maj(dt){
      if(!E.actif)return;E.t+=dt;const n=rep().coups.length;
      if(E.phase==='annonce'&&E.t>=E.duree){E.vus=[];E.der=null;E.tGo=Math.round(performance.now());phase('go',1.7+n*.75);beep(1050,.12,'square',.05)}
      else if(E.phase==='go'&&rep().defense){if(!E.defendu&&defense()===rep().defense){E.defendu=true;E.tFin=E.t}if(E.defendu&&E.t-E.tFin>.35||E.t>=3)conclure()}
      else if(E.phase==='go'){const fini=E.vus.length>=n&&E.t-E.der>.75||E.der!=null&&E.t-E.der>1.5;if(fini||E.t>=E.duree&&(E.der==null||E.t-E.der>.6)){E.tFin=Math.round(performance.now());conclure()}}
      else if(E.phase==='bilan'&&E.t>=E.duree){ranger(false);avancer()}
    },
    dessin(moyen){
      if(!E.actif)return;const[W,H]=taille(),haut=H>W,K=haut?Math.min(H*.62,W*1.25):H,cx=W/2,r=rep(),n=r.coups.length,txt=(s,x,y,z,f,g=800)=>{c.font=`${g} ${z}px 'Barlow Condensed',sans-serif`;c.lineWidth=z*.16;c.lineJoin='round';c.strokeStyle=ENCRE;c.strokeText(s,x,y);c.fillStyle=f;c.fillText(s,x,y)};
      c.textAlign='center';c.textBaseline='middle';const go=E.phase==='go',bilan=E.phase==='bilan',R=Math.min(K*.06,W*.8/(n*2.5+1)),y0=H*(haut?.13:.115);
      c.fillStyle='rgba(12,17,36,.78)';c.beginPath();const bw=Math.max(n*R*2.7+R,K*.62),bh=R*2.7+K*.105;c.roundRect(cx-bw/2,y0-R*1.35,bw,bh,K*.02);c.fill();
      r.coups.forEach(([m,t],i)=>{const x=cx+(i-(n-1)/2)*R*2.6,e=bilan&&E.res.find(q=>q.voulu===i),ok=e&&e.quoi==='juste';c.fillStyle=e?ok?VERT:ROUGE:go&&E.vus.length===i?JAUNE:BLANC;c.beginPath();c.arc(x,y0,R*1.15,0,7);c.fill();symbole(c,x,y0,R,t,m);txt(m,x,y0+R*1.6,K*.032,GRIS)});
      {const s=titre(r);txt(s,cx,r.defense?y0:y0+R*1.35+K*.062,Math.min(K*(r.defense?.07:.042),W*.9/Math.max(12,s.length)*2),r.defense?JAUNE:BLANC)}
      const aide=E.aides&&!bilan&&E.aides[r.defense||(n===1?r.coups[0][1]:'')];if(aide)txt(aide,cx,H*(haut?.8:.86),Math.min(K*.045,W*1.7/aide.length),BLANC,700);
      c.textAlign='left';txt(`${r.fois}/${r.sur}`,cx-bw/2+K*.012,y0-R*1.35+K*.03,K*.034,GRIS);c.textAlign='center';
      if(E.phase==='annonce'){if(E.t>E.duree-.7)txt('Prêt…',cx,H*.42,K*.09,BLANC)}
      else if(go)txt(E.vus.length?'':'Vas-y !',cx,H*.42,K*.13,JAUNE);
      else{
        const y=H*.42;if(r.defense||E.vite){txt(E.bon?'Bien !':r.defense?'On verra ça en combat':'Pas grave, on continue',cx,y,Math.min(K*.08,W*.09),E.bon?VERT:BLANC)}
        else if(E.signale){txt('Noté !',cx,y,K*.11,JAUNE);txt('Ce coup sera étudié',cx,y+K*.09,K*.045,BLANC,700)}
        else if(E.bon)txt('Bien compris',cx,y,K*.09,VERT);
        else{const f=E.res.find(x=>x.quoi!=='juste'),v=f.vu!=null?[[E.vus[f.vu].bras,E.vus[f.vu].type]]:null,d=f.voulu!=null?[r.coups[f.voulu]]:null;txt('Raté par le jeu',cx,y,K*.08,ROUGE);
          txt(f.quoi==='rate'?(E.vus.length?`${dire(d)} : pas vu`:'Il n’a rien vu'):f.quoi==='trop'?`En trop : ${dire(v)}`:`Il a compris : ${dire(v)}`,cx,y+K*.08,Math.min(K*.05,W*.05),BLANC,700)}
        if(E.vite)txt(moyen.passer||'',cx,H*(haut?.86:.93),Math.min(K*.03,W*.04),GRIS,700);else if(!E.signale){const z=Math.min(K*.034,W*.043);txt(moyen.mal,cx,H*(haut?.8:.86),z,BLANC,700);txt(moyen.moi,cx,H*(haut?.8:.86)+z*1.35,z,GRIS,700)}
      }
      // avancement
      const w=W*(haut?.8:.4),u=E.i/E.reps.length;c.fillStyle='rgba(12,17,36,.8)';c.fillRect(cx-w/2,H-K*.022,w,K*.009);c.fillStyle=JAUNE;c.fillRect(cx-w/2,H-K*.022,w*u,K*.009);c.textAlign='left';c.textBaseline='top';
    },
    // pour l'écran de fin : réussite de chaque série, la plus faible d'abord
    resultat(){const l=Object.entries(E.bilan||{}).filter(([,s])=>s.n).map(([k,s])=>({serie:+k,nom:dire(s.liste),n:s.n,bons:s.bons,signales:s.signales,fautes:s.fautes})).sort((a,b)=>a.bons/a.n-b.bons/b.n);return{l,essais:l.reduce((s,x)=>s+x.n,0),bons:l.reduce((s,x)=>s+x.bons,0),signales:l.reduce((s,x)=>s+x.signales,0),rates:l.filter(x=>x.bons<x.n).map(x=>x.serie)}}
  };
}
