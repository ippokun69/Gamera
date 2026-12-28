// Les sons du combat, fabriqués par le jeu : aucun fichier, donc rien à télécharger et aucun droit à demander.
// Un coup de poing = le claquement du cuir (bruit aigu, très court) + la chair (bruit grave) + un choc sourd (note qui tombe).
export function creerSons(contexte){
  let c=null,sortie=null,salle=null,bruit=null,foule=null,niveau=0,voulu=0,coeurT=0,souffleT=0,inspire=true;const R=Math.random,borne=(v,a,b)=>Math.max(a,Math.min(b,v));
  const reg={effets:true,voix:true};
  const ouvrir=()=>{
    const x=contexte();if(!x)return false;if(c===x)return true;c=x;
    const comp=c.createDynamicsCompressor();comp.threshold.value=-9;comp.ratio.value=6;comp.attack.value=.002;comp.release.value=.12;sortie=c.createGain();sortie.gain.value=.9;sortie.connect(comp).connect(c.destination);
    const n=c.sampleRate*2;bruit=c.createBuffer(1,n,c.sampleRate);{const d=bruit.getChannelData(0);for(let i=0;i<n;i++)d[i]=R()*2-1}
    // l'écho de la salle : du bruit qui s'éteint
    const m=c.sampleRate*1.1|0,ir=c.createBuffer(2,m,c.sampleRate);for(let k=0;k<2;k++){const d=ir.getChannelData(k);for(let i=0;i<m;i++)d[i]=(R()*2-1)*Math.pow(1-i/m,3.2)}
    salle=c.createConvolver();salle.buffer=ir;const g=c.createGain();g.gain.value=.16;salle.connect(g).connect(sortie);return true;
  };
  const vers=(pan,echo=1)=>{const g=c.createGain(),p=c.createStereoPanner?c.createStereoPanner():null;if(p){p.pan.value=borne(pan,-.8,.8);g.connect(p);p.connect(sortie);if(echo)p.connect(salle)}else{g.connect(sortie);if(echo)g.connect(salle)}return g};
  // souffle de bruit filtré : f0→f1 en hertz, d secondes
  const souffle=(s,t,type,f0,f1,q,d,v,att=.001)=>{const b=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();b.buffer=bruit;b.loop=true;f.type=type;f.Q.value=q;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(Math.max(30,f1),t+d);g.gain.setValueAtTime(.0001,t);v*=8;g.gain.exponentialRampToValueAtTime(Math.max(.0002,v),t+att);g.gain.setTargetAtTime(.0001,t+att,d*.3);b.connect(f).connect(g).connect(s);b.start(t,R()*1.5);b.stop(t+d*2.2+.02)};
  const note=(s,t,f0,f1,d,v,type='sine')=>{const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+d*.7);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v*1.15,t+.003);g.gain.setTargetAtTime(.0001,t+.003,d*.3);o.connect(g).connect(s);o.start(t);o.stop(t+d*2+.02)};
  const pret=()=>reg.effets&&ouvrir();
  // Le public : quatre bandes de bruit dont le volume bouge sans cesse, comme mille voix mélangées
  const lancerFoule=()=>{
    if(foule||!ouvrir())return;const g=c.createGain();g.gain.value=.0001;g.connect(sortie);const n=c.sampleRate*7|0,buf=c.createBuffer(2,n,c.sampleRate);
    for(let k=0;k<2;k++){const d=buf.getChannelData(k),B=[[260,1],[520,1.25],[950,.85],[1700,.4]].map(([f,v])=>{const w=2*Math.PI*f/c.sampleRate,r=1-w/3.2;return{a:2*r*Math.cos(w),b:-r*r,v:v*(1-r),x:0,y:0,e:.5,cible:.5,n:0}});
      for(let i=0;i<n;i++){const b=R()*2-1;let s=0;for(const q of B){if(--q.n<=0){q.cible=.25+R()*.75;q.n=c.sampleRate*(.05+R()*.16)|0}q.e+=(q.cible-q.e)*.0009;const y=b+q.a*q.x+q.b*q.y;q.y=q.x;q.x=y;s+=y*q.v*q.e}d[i]=s*.16}
      const f=c.sampleRate*.5|0;for(let i=0;i<f;i++){const u=i/f;d[i]=d[i]*Math.sqrt(u)+d[n-f+i]*Math.sqrt(1-u)}}
    const s=c.createBufferSource();s.buffer=buf;s.loop=true;s.loopEnd=6.5;s.connect(g);s.start();foule={s,g};
  };
  return{
    reg,
    // force : 0 à 1,5 ; quoi : tete, corps, garde
    coup(force=1,quoi='tete',pan=0){if(!pret())return;const t=c.currentTime,s=vers(pan),k=borne(force,.35,1.5);
      if(quoi==='garde'){souffle(s,t,'bandpass',950,420,1.1,.085,.95*k);souffle(s,t,'highpass',2600,2000,.7,.02,.16*k);note(s,t,150,80,.08,.22*k);return}
      if(quoi==='corps'){souffle(s,t,'lowpass',620,150,.8,.16,.95*k);souffle(s,t,'bandpass',1300,600,1,.05,.5*k);note(s,t,112,46,.2,.62*k);return}
      souffle(s,t,'bandpass',1900,650,.9,.06,.75*k);souffle(s,t,'highpass',3200,2400,.7,.018,.3*k);souffle(s,t,'lowpass',780,190,.8,.12,.75*k);note(s,t,155,58,.15,.55*k)},
    // un coup encaissé par le joueur : plus sourd, comme entendu de l'intérieur
    recu(quoi='tete',bloque=false,pan=0){if(!pret())return;const t=c.currentTime,s=vers(pan,0);if(bloque){souffle(s,t,'lowpass',900,260,.8,.1,.6);note(s,t,130,62,.12,.4);return}souffle(s,t,'lowpass',520,110,.7,.24,1);note(s,t,92,36,.32,.8);if(quoi==='tete')note(s,t+.02,2950,2900,.7,.022)},
    vent(pan=0,v=1){if(!pret())return;const t=c.currentTime;souffle(vers(pan,0),t,'bandpass',500,1500,1.6,.15,.13*v,.07)},
    // l'expiration du boxeur qui frappe
    effort(v=1){if(!pret())return;const t=c.currentTime,s=vers(0,0);souffle(s,t,'bandpass',1350,900,2.4,.13,.13*v,.018);souffle(s,t,'highpass',3800,3000,.7,.1,.045*v,.02)},
    cloche(n=1){if(!pret())return;for(let i=0;i<n;i++){const t=c.currentTime+i*.42,s=vers(0);[[620,.34,1.9],[1241,.2,1.5],[1764,.16,1.1],[2510,.1,.8],[3380,.07,.45]].forEach(([f,v,d])=>note(s,t,f,f*.999,d,v));souffle(s,t,'highpass',4200,3500,.7,.015,.2)}},
    // l'arcade : la basse d'un gros impact, la jauge pleine, et la rage qui part
    grave(k=1){if(!pret())return;const t=c.currentTime,s=vers(0);note(s,t,88,28,.42,.75*k);souffle(s,t,'lowpass',420,70,.7,.3,.8*k)},
    montee(){if(!pret())return;const t=c.currentTime,s=vers(0,0);[330,440,554,659].forEach((f,i)=>note(s,t+i*.07,f,f*1.01,.16,.13,'triangle'))},
    rage(){if(!pret())return;const t=c.currentTime,s=vers(0);souffle(s,t,'bandpass',180,2400,1.1,.55,.6,.3);note(s,t,55,165,.6,.4,'sawtooth');note(s,t+.3,110,34,.6,.8);souffle(s,t+.3,'lowpass',900,90,.7,.5,1)},
    // le public : base de 0 à 1 ; monter : une clameur qui retombe
    public(base){voulu=reg.effets?base:0;if(base>0)lancerFoule()},
    clameur(k=1){if(!pret()||!foule)return;niveau=Math.min(1.6,niveau+.55*k);const t=c.currentTime,s=vers(0);souffle(s,t,'bandpass',620,1050,1.3,.9+.8*k,.16*k,.22);souffle(s,t+.05,'bandpass',1200,1700,2,.7+.6*k,.07*k,.25)},
    // à appeler à chaque image ; danger : 0 à 1, le cœur s'entend quand l'énergie est basse
    maj(dt,danger=0,las=0){if(!c)return;niveau+=(voulu-niveau)*(1-Math.exp(-dt/(niveau>voulu?1.6:.7)));if(foule)foule.g.gain.setTargetAtTime(Math.max(.0001,niveau*.34),c.currentTime,.08);
      // le souffle court : on l'entend inspirer et expirer, de plus en plus vite
      if(las>.05&&reg.effets&&(souffleT-=dt)<=0){souffleT=(inspire?.42:.5)*(1.35-.55*las);const t=c.currentTime,s=vers(0,0);if(inspire)souffle(s,t,'bandpass',1100,2100,1.8,.26,.05*(.4+las),.12);else souffle(s,t,'bandpass',1500,650,1.5,.34,.085*(.4+las),.06);inspire=!inspire}
      if(danger>0&&reg.effets&&(coeurT-=dt)<=0){coeurT=.95-.35*danger;const t=c.currentTime,s=vers(0,0);note(s,t,62,40,.13,.38*danger);note(s,t+.17,54,36,.15,.28*danger)}},
    arreter(){voulu=niveau=0;if(foule&&c)foule.g.gain.setTargetAtTime(.0001,c.currentTime,.15);try{speechSynthesis.cancel()}catch(e){}},
    // la voix du coach : celle de l'ordinateur, en français
    parler(texte){if(!reg.voix||!reg.effets)return;try{const u=new SpeechSynthesisUtterance(texte),v=speechSynthesis.getVoices().filter(v=>/^fr/i.test(v.lang));u.lang='fr-FR';if(v.length)u.voice=v.find(x=>/natural|online|google|paul|henri/i.test(x.name))||v[0];u.rate=1.08;u.pitch=.9;speechSynthesis.cancel();speechSynthesis.speak(u)}catch(e){}}
  };
}
