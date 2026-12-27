// Deux caméras à la fois : la vraie profondeur des bras et des épaules, en direct.
// Aucun réglage : la place de la deuxième caméra se devine toute seule. Départ : le corps 3D approximatif que l'IA donne de chaque
// côté. Ensuite les mouvements du joueur l'affinent : un même point vu par les deux caméras doit être sur deux rayons qui se croisent.
// Avec deux rayons qui se croisent, on a la position du point en 3D, donc la vraie direction de chaque os.
// Repère de calcul : x vers la droite de l'image, y vers le bas, z vers le fond. Entrées non retournées (sans effet miroir).
const CORPS=[11,12,13,14,15,16,23,24],OSF={G:[[11,13],[13,15]],D:[[12,14],[14,16]]},borne=(v,a,b)=>Math.max(a,Math.min(b,v)),lon=Math.hypot,med=l=>{const m=[...l].sort((a,b)=>a-b);return m[m.length>>1]};
const mv=(M,v)=>M.map(r=>r[0]*v[0]+r[1]*v[1]+r[2]*v[2]),mtv=(M,v)=>[0,1,2].map(i=>M[0][i]*v[0]+M[1][i]*v[1]+M[2][i]*v[2]),mm=(A,B)=>A.map(r=>[0,1,2].map(j=>r[0]*B[0][j]+r[1]*B[1][j]+r[2]*B[2][j])),croix=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],pt=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const petite=w=>{const t=lon(...w);if(t<1e-9)return[[1,0,0],[0,1,0],[0,0,1]];const[x,y,z]=w.map(v=>v/t),c=Math.cos(t),s=Math.sin(t),k=1-c;return[[c+x*x*k,x*y*k-z*s,x*z*k+y*s],[y*x*k+z*s,c+y*y*k,y*z*k-x*s],[z*x*k-y*s,z*y*k+x*s,c+z*z*k]]};
export const RETARD=45; // départ : la deuxième image arrive un peu plus tard que la première. Ensuite, c'est mesuré en direct
const FOYER=1.15,TORSE=.5; // focale courante d'une webcam ou d'un téléphone, en hauteurs d'image ; longueur du torse en mètres
export function creerFusion(){
  let H=new Float64Array(9),poids=0,R0=null,R=null,Tr=null,q=[1,0,0,0],T0=[],couples=[],erreur=1,tA=0,tL=0,nA=0,ret=RETARD,mes=[];const h1=[],h2=[];const un=[],deux=[],t1=[],t2=[],cor={G:null,D:null};let tR=0,tf=0,vus=0;
  // rotation qui superpose les deux corps (méthode de Horn) : le quaternion dominant d'une matrice 4×4
  const tourner=()=>{
    const[a,b,c,d,e,f,g,h,i]=H,N=[[a+e+i,f-h,g-c,b-d],[f-h,a-e-i,b+d,c+g],[g-c,b+d,-a+e-i,f+h],[b-d,c+g,f+h,-a-e+i]],s=H.reduce((s,v)=>s+Math.abs(v),1e-9);
    for(let k=0;k<40;k++){const r=[0,0,0,0];for(let u=0;u<4;u++){r[u]=2*s*q[u];for(let v=0;v<4;v++)r[u]+=N[u][v]*q[v]}const l=lon(...r)||1;q=r.map(x=>x/l)}
    const[w,x,y,z]=q;R0=[[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]];
  };
  const taille=(l,P,asp)=>{const v=lon((P[11][0]+P[12][0]-P[23][0]-P[24][0])/2*asp,(P[11][1]+P[12][1]-P[23][1]-P[24][1])/2);l.push(v);if(l.length>31)l.shift();return med(l)};
  const rayon=(p,asp)=>[(p[0]-.5)*asp/FOYER,(p[1]-.5)/FOYER,1];
  const a_=(L,t)=>{let i=L.length-1;while(i>0&&L[i].t>t)i--;const a=L[i],b=L[Math.min(i+1,L.length-1)];if(!a||Math.abs(a.t-t)>140)return null;const u=b.t>a.t?borne((t-a.t)/(b.t-a.t),0,1):0,m=(x,y)=>x.map((p,k)=>p&&y[k]?p.map((v,j)=>v+(y[k][j]-v)*u):p);return{P:m(a.P,b.P),W:a.W&&b.W?m(a.W,b.W):null,s:a.s+(b.s-a.s)*u,asp:a.asp}};
  const centre=x=>{const Z=FOYER*TORSE/x.s,m=[0,1].map(k=>(x.P[11][k]+x.P[12][k]+x.P[23][k]+x.P[24][k])/4),r=rayon(m,x.asp);return r.map(v=>v*Z)};
  // écart entre les deux rayons d'un même point (distance à la ligne épipolaire, dans la deuxième image)
  const ecart=(R,T,c)=>{const l=croix(T,mv(R,c.a)),n=lon(l[0],l[1])||1e-9;return pt(l,c.b)/n};
  // Le décalage entre les deux caméras : on fait glisser les mouvements de haut en bas de l'une sur l'autre, le meilleur accord gagne.
  const decaler=t=>{
    const N=[0,13,14,15,16],pas=20,n=250,va=(h,d)=>{let i=0;const S=N.map(()=>new Float64Array(n)),t0=t-300-n*pas+d;for(let k=0;k<n;k++){const u=t0+k*pas;while(i<h.length-2&&h[i+1].t<u)i++;const a=h[i],b=h[i+1];if(!b||u<a.t||u>b.t+60||b.t-a.t>120){for(const s of S)s[k]=NaN;continue}const f=(u-a.t)/(b.t-a.t||1);N.forEach((_,j)=>{S[j][k]=a.y[j]+(b.y[j]-a.y[j])*f})}return S.map(s=>{const d=new Float64Array(n-4);for(let k=0;k<n-4;k++)d[k]=s[k+4]-s[k];return d})};
    const A=va(h1,0);let best=[-1,0];for(let d=-60;d<=280;d+=10){const B=va(h2,d);let ok=0,som=0;A.forEach((a,j)=>{const b=B[j];let x=0,y=0,z=0,m=0;for(let k=0;k<a.length;k++){const u=a[k],v=b[k];if(!(u===u&&v===v))continue;x+=u*u;y+=v*v;z+=u*v;m++}if(m>150&&x/m>1.5e-4){som+=z/Math.sqrt(x*y+1e-12);ok++}});if(ok>=2&&som/ok>best[0])best=[som/ok,d]}
    if(best[0]>.7){mes.push(best[1]);if(mes.length>9)mes.shift();const m=med(mes);if(mes.length===1||Math.abs(m-ret)>25&&mes.length>2){if(Math.abs(m-ret)>25){couples=[];T0=[]}ret=m}}
  };
  const affiner=()=>{
    if(!R0||T0.length<20||couples.length<160)return;const Td=[0,1,2].map(k=>med(T0.map(t=>t[k])));if(!R){R=R0;Tr=Td}
    const essai=(Ra,Ta)=>{const d=lon(...Ta);let r=Ra,t=Ta.map(v=>v/d),lam=1e-3,co=null;const cout=(r,t)=>{let s=0;for(const c of couples){const e=ecart(r,t,c)/.012;s+=Math.log(1+e*e)}
        // rappel : rester proche de l'estimation par le corps 3D, qui ne se trompe que de quelques degrés
        const D=mm(r,[0,1,2].map(i=>[0,1,2].map(j=>R0[j][i]))),g=Math.acos(borne((D[0][0]+D[1][1]+D[2][2]-1)/2,-1,1));return s/couples.length+Math.max(0,g-.3)**2*8+Math.max(0,1-pt(t,Td)/lon(...Td)-.12)*4};co=cout(r,t);
      for(let it=0;it<12;it++){
        const u=croix(t,Math.abs(t[1])<.8?[0,1,0]:[1,0,0]).map((v,i,a)=>v/lon(...a)),w=croix(t,u),bouge=p=>{const r2=mm(petite([p[0],p[1],p[2]]),r),t2=t.map((v,i)=>v+u[i]*p[3]+w[i]*p[4]),l=lon(...t2);return[r2,t2.map(v=>v/l)]};
        const h=1e-4,V=[0,1,2,3,4].map(k=>bouge([0,1,2,3,4].map(j=>j===k?h:0))),J=[0,1,2,3,4].map(()=>new Float64Array(5)),g=new Float64Array(5);
        for(const c of couples){const e=ecart(r,t,c),p=1/(1+(e/.012)**2),d=V.map(([a,b])=>(ecart(a,b,c)-e)/h);for(let i=0;i<5;i++){g[i]+=p*d[i]*e;for(let j=0;j<5;j++)J[i][j]+=p*d[i]*d[j]}}
        const M=J.map((l,i)=>[...l.map((v,j)=>i===j?v*(1+lam)+1e-6:v),-g[i]]);for(let i=0;i<5;i++){let k=i;for(let j=i+1;j<5;j++)if(Math.abs(M[j][i])>Math.abs(M[k][i]))k=j;[M[i],M[k]]=[M[k],M[i]];const v=M[i][i]||1e-9;for(let j=i;j<6;j++)M[i][j]/=v;for(let k2=0;k2<5;k2++)if(k2!==i){const f=M[k2][i];for(let j=i;j<6;j++)M[k2][j]-=f*M[i][j]}}
        const[r2,t2]=bouge(M.map(l=>borne(l[5],-.15,.15))),c2=cout(r2,t2);if(c2<co){const fin=co-c2<1e-4;r=r2;t=t2;co=c2;lam*=.4;if(fin)break}else lam*=8;
      }return{R:r,T:t.map(v=>v*d),co}};
    const x=essai(R,Tr),y=essai(R0,Td),z=x.co<=y.co+.01?x:y;R=z.R;const d=lon(...Td);Tr=z.T.map(v=>v/lon(...z.T)*d);erreur=med(couples.map(c=>Math.abs(ecart(R,Tr,c))));
  };
  // le point 3D le plus proche des deux rayons, dans le repère de la première caméra
  const croiser=(a,b,i)=>{if(Math.min(a.P[i][2],b.P[i][2])<.5)return null;const u=rayon(a.P[i],a.asp),v=mtv(R,rayon(b.P[i],b.asp)),C=mtv(R,Tr).map(x=>-x),uu=pt(u,u),vv=pt(v,v),uv=pt(u,v),D=uu*vv-uv*uv;if(D<.02*uu*vv)return null;const uc=pt(u,C),vc=pt(v,C),s=(uc*vv-vc*uv)/D,k=(uc*uv-vc*uu)/D;if(s<=0)return null;const X=u.map((x,j)=>x*s),Y=v.map((x,j)=>C[j]+x*k);return lon(X[0]-Y[0],X[1]-Y[1],X[2]-Y[2])>.16?null:X.map((x,j)=>(x+Y[j])/2)};
  const dir=v=>{const l=lon(...v)||1;return v.map(x=>-x/l)}; // dans le repère du jeu : en miroir, y vers le haut, z vers la caméra
  return{
    get prete(){return!!R&&erreur<.03&&(mes.length>0||poids>90)&&Math.abs(this.angle)>18},get angle(){return R?Math.atan2(R[0][2],R[2][2])*57.3:R0?Math.atan2(R0[0][2],R0[2][2])*57.3:0},get erreur(){return erreur},get active(){return performance.now()-vus<400},
    get retard(){return ret},get mesures(){return mes.length},
    remise(){h1.length=h2.length=0;mes=[];ret=RETARD;tL=0;nA=0;H=new Float64Array(9);poids=0;R0=R=Tr=null;q=[1,0,0,0];T0=[];couples=[];erreur=1;tA=0;un.length=deux.length=t1.length=t2.length=0;cor.G=cor.D=null},
    // P : 33 points [x, y, visibilité] ; W : les mêmes en 3D [x, y, z]
    autre(t,P,W,asp){h2.push({t,y:[0,13,14,15,16].map(i=>P[i][1]/(t2.length?med(t2):.3))});while(t-h2[0].t>6500)h2.shift();deux.push({t,P,W,asp,s:taille(t2,P,asp)});if(deux.length>40)deux.shift();vus=performance.now()},
    // renvoie, pour l'image t de la première caméra, les directions corrigées. seul : ce que la première caméra croit seule
    principale(t,P,W,asp,seul){
      const dt=borne((t-tf)/1000,.005,.2);tf=t;un.push({t,P,W,asp,s:taille(t1,P,asp),seul});if(un.length>40)un.shift();h1.push({t,y:[0,13,14,15,16].map(i=>P[i][1]/(t1.length?med(t1):.3))});while(t-h1[0].t>6500)h1.shift();if(t-tL>1500&&h1[0].t<t-5400&&h2.length&&h2[0].t<t-5400){tL=t;decaler(t)}
      const d=deux[deux.length-1];if(!d||t-d.t>400)return null;
      const T=Math.min(t,d.t-ret),a=a_(un,T),b=a_(deux,T+ret);if(!a||!b)return null; // les deux vues au même instant réel, il y a un court moment
      if(t-tR>100&&a.W&&b.W){
        tR=t;const I=CORPS.filter(i=>a.W[i]&&b.W[i]&&Math.min(a.P[i][2],b.P[i][2])>.65);
        if(I.length>=5){const c=X=>[0,1,2].map(k=>I.reduce((s,i)=>s+X[i][k],0)/I.length),ca=c(a.W),cb=c(b.W);for(let k=0;k<9;k++)H[k]*=.997;for(const i of I)for(let u=0;u<3;u++)for(let v=0;v<3;v++)H[u*3+v]+=(a.W[i][u]-ca[u])*(b.W[i][v]-cb[v]);poids++;if(poids%4===0)tourner();
          if(R0){const c1=mv(R0,centre(a)),c2=centre(b);T0.push(c2.map((v,k)=>v-c1[k]));if(T0.length>150)T0.shift()}}
        for(const i of[0,...CORPS])if(Math.min(a.P[i][2],b.P[i][2])>.75){const c={a:rayon(a.P[i],a.asp),b:rayon(b.P[i],b.asp)};if(couples.length<600)couples.push(c);else couples[Math.random()*600|0]=c}
        if(t-tA>(this.prete?(nA<8?3000:12000):1200)){tA=t;affiner();if(this.prete)nA++}
      }
      if(!this.prete)return null;
      let k=un.length-1;while(k>0&&un[k].t>T)k--;const s0=un[k].seul,X={},x=i=>i in X?X[i]:X[i]=croiser(a,b,i),r={G:null,D:null,epaules:null},f=1-Math.exp(-dt/.06),os=(i,j)=>x(i)&&x(j)?x(j).map((v,n)=>v-x(i)[n]):null;
      // On corrige l'image présente avec l'écart vu juste avant : pas de retard sur les gestes rapides.
      for(const c of['G','D']){const o=OSF[c].map(([i,j])=>os(i,j)),v=s0&&s0[c],C=cor[c]||(cor[c]=[[0,0,0],[0,0,0]]);
        for(const i of[0,1]){const l=o[i]?lon(...o[i]):0,e=v&&l>.12&&l<.45?dir(o[i]).map((u,j)=>u-v[i][j]):[0,0,0];C[i]=C[i].map((y,j)=>y+(e[j]-y)*f)}
        if(seul&&seul[c])r[c]=seul[c].map((v,i)=>{const u=v.map((y,j)=>y+C[i][j]),l=lon(...u)||1;return u.map(y=>y/l)})}
      const ep=os(12,11);if(ep)r.epaules=Math.atan2(ep[2],Math.max(.03,Math.abs(ep[0])));
      return r;
    }
  };
}
