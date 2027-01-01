/* ====================================================================
   AJUSTE DE CALIBRACIÓN · compartido por visor.html y basico.html

   Resuelve la óptica a partir de marcas de altura conocida sobre una
   vertical: focal, centro óptico, inclinación frontal de la toma y, de
   las columnas de esas mismas marcas, la inclinación lateral. De ahí
   salen δ y δρ, los dos ceros del inclinómetro.

   Está fuera de las páginas por el mismo motivo que modelo.js: las dos
   versiones calibran, y si cada una llevara su copia del ajuste podrían
   dar perfiles distintos de la misma cámara.

   Contrato con la página que lo use. Debe ofrecer:
     S.calib   {puntos:[{h,y,x}], d, hCam, sensor, sensorRoll, tipo,
                camaraId, uso, capId, t1}   t1, solo al ampliar: la primera
               toma ya calibrada (ver ajustaDos)
     S.src     {w,h}
     perfil()  perfil activo, necesario solo para tipo "phi"
     vacio(v)  cierto si el campo está sin rellenar
     fmt(v,n)  formato numérico, para las notas
   ==================================================================== */

/* δ y δρ son desalineaciones MECÁNICAS entre el acelerómetro y el sensor
   de imagen: décimas de grado. Un valor grande no es una desalineación,
   es una calibración mal cerrada. */
const DELTA_MAX = 3.0;
const deltaRaro = p => !!p && Math.abs(+p.delta||0) > DELTA_MAX;

/* ¿SE PUEDE FIAR UNO DEL AJUSTE? Un solo juicio para las dos páginas.
   El límite era 0,4 % del alto (7,7 px a 1920) y dejaba pasar como «correcto»
   un reajuste de δ con 5,7 px de error y una tendencia limpia de −7 a +10 px:
   la focal y el centro óptico del perfil no encajaban con aquella toma
   inclinada, y la δ que salió compensaba el desajuste solo a ese ángulo. Medido
   después en campo (diciembre de 2026): +1,7 % a −14° y −1,6 % a +30°. Una
   calibración completa buena da 0,4–0,6 px, así que el límite pasa a 0,15 % del
   alto, con un suelo de 1,5 px (2,9 px a 1920).

   Y si el que sale mal es un REAJUSTE SOLO DE δ, el mensaje no es «revisa las
   alturas» sino que la óptica del perfil no vale para esta toma: reajustar δ
   encima la esconde. */
function avisoAjuste(o, hImg){
  const lim = Math.max(1.5, 0.0015*(hImg||1920));
  if(!o) return null;
  if(o.tipo==="dos" && !(o.rms>lim) && !o.cuadra)
    return "Las dos tomas no cuadran entre sí: hay algún dato mal medido o mal escrito.";
  if(!(o.rms>lim)) return null;
  return o.tipo==="phi"
    ? "La focal y el centro óptico del perfil no encajan con esta toma (error "+fmt(o.rms,2)+" px). "
      +"Reajustar solo δ esconde el desajuste, que reaparecería al medir a otra inclinación: haz una calibración completa."
    : "Ajuste pobre (error "+fmt(o.rms,2)+" px): revisa las alturas escritas, la altura de la lente respecto a la "
      +"marca de altura 0, la distancia y que las marcas se vean nítidas.";
}

/* --------------------------------------------------- ajuste calibración */
function residuos(pts0, f, y0, phiDeg, d, hc){
  return pts0.map(p=>{
    const r=(+p.h-hc)/d;
    return y0 - f*Math.tan(Math.atan(r)-phiDeg*Math.PI/180) - p.y;
  });
}
const rmsDe = res => Math.sqrt(res.reduce((s,v)=>s+v*v,0)/res.length);

function ajustaSoloPhi(pts0, d, hc, f, y0){
  const J = phi => rmsDe(residuos(pts0,f,y0,phi,d,hc));
  let a=-60, b=60; const gr=(Math.sqrt(5)-1)/2;
  let c=b-gr*(b-a), e=a+gr*(b-a);
  for (let i=0;i<120;i++){
    if (J(c)<J(e)) b=e; else a=c;
    c=b-gr*(b-a); e=a+gr*(b-a);
    if (b-a<1e-7) break;
  }
  const phi=(a+b)/2;
  return {phi, res:residuos(pts0,f,y0,phi,d,hc)};
}
function resuelve3(A,b){
  const n=3, M=[[0,0,0,0],[0,0,0,0],[0,0,0,0]];
  for(let i=0;i<n;i++){
    for(let j=0;j<n;j++){ let s=0; for(let k=0;k<A.length;k++) s+=A[k][i]*A[k][j]; M[i][j]=s; }
    let s=0; for(let k=0;k<A.length;k++) s+=A[k][i]*b[k]; M[i][3]=s;
  }
  for(let c=0;c<n;c++){
    let p=c; for(let r=c+1;r<n;r++) if(Math.abs(M[r][c])>Math.abs(M[p][c])) p=r;
    [M[c],M[p]]=[M[p],M[c]];
    if (Math.abs(M[c][c])<1e-12) return null;
    for(let r=0;r<n;r++){ if(r===c) continue; const k=M[r][c]/M[c][c];
      for(let j=c;j<=n;j++) M[r][j]-=k*M[c][j]; }
  }
  return [M[0][3]/M[0][0], M[1][3]/M[1][1], M[2][3]/M[2][2]];
}
/* Inclinación lateral real de la imagen, medida sobre las propias marcas.

   Las marcas de calibración están TODAS en una misma vertical de la pared. En
   la imagen deberían caer sobre una recta cuya inclinación tiene dos causas
   sumadas: la perspectiva, que es calculable, y la inclinación lateral, que no se conoce.
   Quitada la primera, lo que queda es la inclinación lateral del sensor de imagen en el
   momento de la toma, y comparado con lo que marcaba el inclinómetro da la
   DESALINEACIÓN DE BALANCEO, el equivalente lateral de δ.

   Convenio: con la imagen girada ρ, una vertical del mundo se desplaza hacia
   la izquierda al bajar por la imagen, luego pendiente dx/dy = −tan ρ.

   Lo que NO se puede hacer: dejar libre la columna del centro óptico. Sobre un
   tramo vertical corto la curva de perspectiva 1/(r·sen φ + cos φ) es casi una
   recta en y, así que si se le permite un término constante propio absorbe
   toda la inclinación y la inclinación lateral sale siempre cero. Se verificó con escena
   sintética: con ρ real de 0,75° el ajuste libre devolvía 0,000°.

   Con x₀ fijado en el centro del fotograma el sistema sí separa los dos
   efectos, y lo hace exactamente, con las marcas centradas o desviadas casi un
   metro, y con inclinaciones frontales de 0,5° o de 8°. El límite pasa a ser lo que se
   desconoce de x₀: un punto principal desplazado 30 px sobre 3000 sesga ρ en
   0,09°, y eso se calcula aquí perturbando x₀ un 1 % del ancho.             */
function ajustaRoll(pts,f,y0,x0,phi,w){
  const p=pts.filter(q=>q.x!==null&&q.x!==undefined&&isFinite(+q.x));
  if(p.length<3) return null;
  const dy=Math.max(...p.map(q=>q.y))-Math.min(...p.map(q=>q.y));
  if(dy<100) return null;
  const sp=Math.sin(phi*Math.PI/180), cp=Math.cos(phi*Math.PI/180);
  const g=q=>1/(Math.tan(Math.atan((y0-q.y)/f)+phi*Math.PI/180)*sp+cp);
  /* x − x₀ = f·A·g + s·(y − y₀) ; A tangente lateral, s pendiente del giro */
  const fit=xc=>{
    let a11=0,a12=0,a22=0,b1=0,b2=0;
    for(const q of p){
      const G=f*g(q), Y=q.y-y0, X=(+q.x)-xc;
      a11+=G*G; a12+=G*Y; a22+=Y*Y; b1+=G*X; b2+=Y*X;
    }
    const det=a11*a22-a12*a12;
    if(Math.abs(det)<1e-9) return null;
    const A=(b1*a22-a12*b2)/det, s=(a11*b2-a12*b1)/det;
    let rms=0;
    for(const q of p){ const e=((+q.x)-xc)-(f*A*g(q)+s*(q.y-y0)); rms+=e*e; }
    return {A, s, rms:Math.sqrt(rms/p.length)};
  };
  const o=fit(x0); if(!o) return null;
  const o2=fit(x0+0.01*w);
  const rho=-Math.atan(o.s)*180/Math.PI;
  /* Dos fuentes: lo que se desconoce de x₀ y el ruido al poner las cruces.
     La segunda es el error típico de la pendiente, rms/√Σ(y−ȳ)². */
  const uX0=o2 ? Math.abs(-Math.atan(o2.s)*180/Math.PI - rho) : 0;
  const ym=p.reduce((s,q)=>s+q.y,0)/p.length;
  const Syy=p.reduce((s,q)=>s+(q.y-ym)*(q.y-ym),0);
  const uN=Syy>0 ? o.rms/Math.sqrt(Syy)*180/Math.PI : 0;
  const u=Math.hypot(uX0,uN);
  /* inclinación total observada, extremo a extremo, para poder contrastar */
  const or=p.slice().sort((a,b)=>a.y-b.y);
  const pend=(or[or.length-1].x-or[0].x)/(or[or.length-1].y-or[0].y);
  return {rho, u, rms:o.rms, n:p.length, lat:o.A,
          total:-Math.atan(pend)*180/Math.PI,
          deriva:Math.max(...p.map(q=>+q.x))-Math.min(...p.map(q=>+q.x))};
}
/* Núcleo del ajuste óptico completo, aislado para poder repetirlo dejando una
   marca fuera. Devuelve null si el sistema no da un resultado físico. */
function fitFull(pts,d,hc){
  const A=[], b=[];
  for (const p of pts){ const r=(+p.h-hc)/d; A.push([1,r,p.y*r]); b.push(p.y); }
  const sol = resuelve3(A,b); if(!sol) return null;
  const [a1,b1,c1]=sol, t=-c1;
  const f=(a1*t-b1)/(1+t*t), y0=a1-f*t, phi=Math.atan(t)*180/Math.PI;
  if (!isFinite(f)||f<=0) return null;
  const res = residuos(pts,f,y0,phi,d,hc);
  return {f, y0, phi, res, rms:rmsDe(res)};
}
/* MARCA SOSPECHOSA.

   Una sola marca mal puesta no se delata por su propio residuo: el ajuste
   reparte el error entre todas y la culpable puede acabar con un residuo
   menor que su vecina. Lo que sí la delata es cuánto mejora el ajuste al
   dejarla fuera. Se repite el ajuste tantas veces como marcas haya y se
   devuelve la que más lo mejora, solo si la mejora es grande; con una
   calibración sana, quitar cualquier marca apenas cambia nada.            */
/* UN AJUSTE YA BUENO NO TIENE CULPABLE. Con errores de décimas de píxel, quitar
   una marca casi siempre reduce el error a la mitad o menos: con cinco o siete
   marcas y tres o cuatro parámetros, lo que queda es puro ruido de marcado y
   cualquier subconjunto encaja mejor. Comprobado con escena sintética: marcas
   puestas con ±0,5 px dan un ajuste de 0,36 px y la regla del 50 % acusaba
   igualmente «la marca 3 desentona». Un operador nuevo lo lee como que lo ha
   hecho mal. Por debajo de este error no se busca culpable: una marca de verdad
   mal puesta (altura mal escrita, cruz en otra marca) da decenas de píxeles. */
const SOSP_MIN_PX = 1.0;
function sospechosa(pts,d,hc,tipo,f0,y00,rmsBase){
  if(!(rmsBase >= SOSP_MIN_PX)) return null;
  const min = tipo==="phi" ? 3 : 4;            // uno más que el mínimo del ajuste
  const rms = sub => {
    const o = tipo==="phi" ? (()=>{ const r=ajustaSoloPhi(sub,d,hc,f0,y00);
                                    return r?{rms:rmsDe(r.res)}:null; })()
                           : fitFull(sub,d,hc);
    return o ? o.rms : null;
  };
  const sal = idx => ({idx, puntos:idx.map(i=>pts[i]), base:rmsBase,
                       i:idx[0], punto:pts[idx[0]]});   // i y punto, para una sola

  if (pts.length>=min+1){
    let mejor=null;
    for (let i=0;i<pts.length;i++){
      const r = rms(pts.filter((_,k)=>k!==i));
      if(r!==null && (!mejor || r<mejor.rms)) mejor={i, rms:r};
    }
    if(mejor && mejor.rms <= 0.5*rmsBase)
      return Object.assign(sal([mejor.i]), {rms:mejor.rms});
  }
  /* Una sola marca mala se encuentra dejando fuera una cada vez. Dos no:
     con la otra todavía dentro, el ajuste sigue siendo malo y ninguna
     parece culpable. Por eso, cuando ninguna sola explica el desastre, se
     prueban las parejas. Pasa más de lo que parece: al teclear las alturas
     de una fila de marcas es fácil saltarse una y correr las siguientes. */
  if (pts.length>=min+2){
    let mejor=null;
    for (let i=0;i<pts.length-1;i++)
      for (let j=i+1;j<pts.length;j++){
        const r = rms(pts.filter((_,k)=>k!==i&&k!==j));
        if(r!==null && (!mejor || r<mejor.rms)) mejor={i,j,rms:r};
      }
    if(mejor && mejor.rms <= 0.5*rmsBase)
      return Object.assign(sal([mejor.i,mejor.j]), {rms:mejor.rms});
  }
  return null;
}

/* Escala aparente entre marcas consecutivas, en píxeles por centímetro.

   Es el control más directo que hay y no depende del ajuste: sobre una
   pared vertical la escala cambia despacio y de forma monótona con la
   altura, así que una marca cuya escala se sale del resto delata una
   altura mal escrita o una cruz mal puesta, sin necesidad de ajustar.
   Devuelve también la mediana, que es con lo que se compara. */
function escalas(pts){
  const p = pts.filter(q=>q.y!==null && isFinite(+q.h)).slice()
               .sort((a,b)=>(+a.h)-(+b.h));
  if(p.length<2) return null;
  const e=[];
  for(let i=0;i<p.length-1;i++){
    const dh=(+p[i+1].h)-(+p[i].h), dy=p[i].y-p[i+1].y;
    e.push({de:+p[i].h, a:+p[i+1].h, dh, dy, s: dh?dy/dh:null});
  }
  const v=e.map(x=>x.s).filter(x=>x!==null&&isFinite(x)).sort((a,b)=>a-b);
  const med = v.length ? v[Math.floor(v.length/2)] : null;
  return {tramos:e, med};
}
/* DOS TOMAS A INCLINACIONES DISTINTAS (la calibración ampliada, opcional).

   Con una sola toma, el centro óptico y la altura de la lente son casi
   indistinguibles: un error en la altura se esconde en y₀ y δ, a esa
   inclinación todo cuadra, y aparece al medir a otra. Con dos inclinaciones ese
   error ya no tiene dónde esconderse: las dos tomas dejan de cuadrar.

   La óptica (f, y₀) y δ son comunes; cada toma lleva su inclinación, su
   distancia y su altura de lente, que se mueven al inclinar el trípode.

   LO MEDIDO EN CADA TOMA NO SE TOMA COMO EXACTO. Un error de 0,1° del
   inclinómetro son 3 px, seis veces el de marcar: si se fija, el ajuste lo
   reparte entre la focal y el centro y la calibración sale PEOR que con una
   toma (hasta un 4 % a 28°, con escena sintética). Por eso cada lectura lleva
   su holgura, declarada en DOS_U, y entra en el ajuste con ese peso.

   SI NO CUADRAN, SE DICE Y NO SE CORRIGE SOLO. La primera versión daba por
   hecho que el error era de la altura de la lente y la corregía. Pero 5 cm de
   error en la distancia de UNA toma dejan casi la misma huella que 8 cm en la
   altura de la lente, y corregir lo que no era empeoraba la calibración (de
   0,5 % a 2,8 % a 28°). Lo que sí se puede es calcular cuánto tendría que valer
   el error de cada dato para que cuadrase, y nombrar los que lo explican: en
   escena sintética el verdadero está en la lista en el 97 % de los casos o
   más. Quien calibra vuelve a medir esos y corrige el que esté mal. */
const DOS_U = {px:0.8, inc:0.1, h:0.5, d:0.3, lente:1};
const DOS_SALTO = 7;       // mejora de χ² a partir de la cual no cuadran (≈2 % de falsos avisos)
const DOS_MIN = 10;        // grados entre las dos tomas; por debajo no separan
const INCL_AMPLIA = 10;    // a partir de aquí, al medir, se recomienda ampliar
/* `suelto` = [índice, holgura]: el dato que se deja libre para ver si es el
   que explica que no cuadren. */
function _dosResuelve(T, x0, suelto){
  const G=Math.PI/180, n=4+3*T.length;
  const x=[x0.f,x0.y0,x0.delta,0]; T.forEach(()=>x.push(0,0,0));
  const pr=[0,0,0,DOS_U.lente]; T.forEach(()=>pr.push(DOS_U.inc,DOS_U.h,DOS_U.d));
  if(suelto) pr[suelto[0]]=suelto[1];
  const px = (x,q,b) => q.p.map(m => x[1]
    - x[0]*Math.tan(Math.atan((+m.h-q.hc-x[3]-x[b+1])/(q.d+x[b+2])) - (q.s+x[2]+x[b])*G) - m.y);
  const res = x => { const r=[];
    T.forEach((q,i)=>px(x,q,4+3*i).forEach(v=>r.push(v/DOS_U.px)));
    for(let j=3;j<n;j++) r.push(x[j]/pr[j]);
    return r; };
  for(let it=0;it<12;it++){
    const r=res(x), J=[];
    for(let j=0;j<n;j++){
      const st = j<2 ? 0.1 : (j===2 || (j>3&&(j-4)%3===0)) ? 1e-4 : 0.01;
      const z=x.slice(); z[j]+=st; const rz=res(z); J.push(rz.map((v,i)=>(v-r[i])/st));
    }
    const M=J.map(a=>[...J.map(b=>a.reduce((s,v,k)=>s+v*b[k],0)),
      -a.reduce((s,v,k)=>s+v*r[k],0)]);      // Gauss-Jordan sobre [JᵀJ | −Jᵀr]
    for(let c=0;c<n;c++){
      let p=c; for(let k=c+1;k<n;k++) if(Math.abs(M[k][c])>Math.abs(M[p][c])) p=k;
      [M[c],M[p]]=[M[p],M[c]];
      const v=M[c][c]; if(!isFinite(v)||Math.abs(v)<1e-14) return null;
      M[c]=M[c].map(q=>q/v);
      for(let k=0;k<n;k++) if(k!==c){ const q=M[k][c]; if(q) M[k]=M[k].map((w,j)=>w-q*M[c][j]); }
    }
    for(let j=0;j<n;j++) x[j]+=M[j][n];
  }
  if(!x.every(isFinite) || !(x[0]>0)) return null;
  return {f:x[0], y0:x[1], delta:x[2], x, chi2:res(x).reduce((s,v)=>s+v*v,0),
    tomas:T.map((q,i)=>{ const b=4+3*i, re=px(x,q,b);
      return {phi:q.s+x[2]+x[b], res:re, rms:rmsDe(re)}; })};
}
/* `tomas`: [{puntos:[{h,y}], d, hCam, sensor}, …], con las filas en píxeles de
   la misma imagen. La primera es la calibración que se amplía. */
function ajustaDos(tomas){
  const T=tomas.map(t=>({p:t.puntos.filter(q=>q.y!==null&&q.y!==undefined&&isFinite(+q.h)),
                         d:+t.d, hc:+t.hCam, s:+t.sensor}));
  const o1=fitFull(T[0].p,T[0].d,T[0].hc); if(!o1) return null;
  const ini={f:o1.f, y0:o1.y0, delta:o1.phi-T[0].s};
  const o=_dosResuelve(T,ini); if(!o) return null;
  const todos=o.tomas.flatMap(t=>t.res);
  const H=[[3,15,"lente"],[5,15,"h1"],[6,15,"d1"],[8,15,"h2"],[9,15,"d2"],[7,5,"inc"]]
    .map(([i,u,k])=>{ const z=_dosResuelve(T,ini,[i,u]); return z&&{k, v:z.x[i], chi2:z.chi2}; })
    .filter(Boolean).sort((a,b)=>a.chi2-b.chi2);
  const cuadra = !H.length || o.chi2-H[0].chi2 <= DOS_SALTO;
  return Object.assign(o, {rms:rmsDe(todos), n:todos.length, cuadra,
    causas: cuadra ? [] : H.filter(z=>z.chi2<H[0].chi2+4).slice(0,4)});
}
/* Las causas, en palabras. `v` es lo que habría que SUMAR a lo escrito. */
function causasTxt(o){
  const cm=(v,mas,menos)=>"unos <b>"+fmt(Math.abs(v),0)+" cm "+(v>0?mas:menos)+"</b> que la escrita";
  const N={
    lente:v=>"<b>Altura de la lente, en las dos tomas</b>: la real sería "+cm(v,"mayor","menor")
      +". Pasa al medirla desde el suelo cuando la marca de altura 0 está a otro nivel.",
    h1:v=>"<b>Altura de la lente de la primera toma</b>: la real sería "+cm(v,"mayor","menor")+".",
    h2:v=>"<b>Altura de la lente de la toma inclinada</b>: la real sería "+cm(v,"mayor","menor")+".",
    d1:v=>"<b>Distancia de la primera toma</b>: la real sería "+cm(v,"mayor","menor")+".",
    d2:v=>"<b>Distancia de la toma inclinada</b>: la real sería "+cm(v,"mayor","menor")+".",
    inc:v=>"<b>Inclinación de una de las tomas</b>: unos "+fmt(Math.abs(v),1)+"° de diferencia. Pasa si el móvil se mueve al capturar; repite la toma."};
  return o.causas.map(c=>N[c.k](c.v));
}
/* Las inclinaciones a las que se calibró un perfil, tal como las leyó el
   inclinómetro. Vacío si no constan: sin ellas no se puede aconsejar nada. */
function inclCalib(p){
  const D=p&&p.datos, no=v=>v===null||v===undefined||v===""||!isFinite(+v);
  if(!D || no(D.sensor)) return [];
  return D.toma2 && !no(D.toma2.sensor) ? [+D.sensor,+D.toma2.sensor] : [+D.sensor];
}
/* Solo con UNA toma, y contando desde la inclinación de esa toma, no desde la
   vertical: el fallo que cubre la ampliación se anula al ángulo calibrado y
   crece al alejarse de él. */
function conviene2(p, lectura){
  const I=inclCalib(p);
  return I.length===1 && lectura!==null && lectura!==undefined && Math.abs(lectura-I[0])>INCL_AMPLIA;
}

function _ajustaAmpliada(pts){
  const C=S.calib, t1=C.t1, h=S.src.h;
  if(vacio(C.hCam)) return {err:"Falta la altura de la lente en esta toma: vuelve a medirla, porque al inclinar el móvil la lente se mueve."};
  if(vacio(C.sensor)) return {err:"Falta la inclinación frontal de esta toma."};
  if(Math.abs(t1.w/t1.h - S.src.w/h)>0.01) return {err:"Esta toma no tiene la misma proporción de imagen que la primera: no se pueden ajustar juntas."};
  const dif=Math.abs(+C.sensor-(+t1.sensor));
  if(dif<DOS_MIN) return {err:"Esta toma está a "+fmt(dif,1)+"° de la primera, y hacen falta al menos "+DOS_MIN
    +"° para que aporte algo. Inclina el móvil unos 20° y repítela."};
  const k=h/t1.h, p1=t1.puntos.map(q=>({h:+q.h, y:q.y*k, x:(q.x===null||q.x===undefined)?null:q.x*k}));
  const o=ajustaDos([{puntos:p1,d:t1.d,hCam:t1.hCam,sensor:t1.sensor},
                     {puntos:pts,d:C.d,hCam:C.hCam,sensor:C.sensor}]);
  if(!o) return {err:"Ajuste sin sentido físico. Revisa las alturas, la distancia y la altura de la lente."};
  /* La lateral sale de la primera toma, que es la que se hizo con el móvil a plomo. */
  const rl=ajustaRoll(p1,o.f,o.y0,S.src.w/2,o.tomas[0].phi,S.src.w);
  return Object.assign(o, {tipo:"dos", phi:o.tomas[1].phi, res:o.tomas[1].res, sosp:null, pts,
    fRel:o.f/h, y0Rel:o.y0/h, roll:rl, p1,
    deltaRoll:(rl && !vacio(t1.sensorRoll)) ? rl.rho-(+t1.sensorRoll) : null});
}

function ajusta(){
  const pts0 = S.calib.puntos.filter(p=>p.y!==null && isFinite(+p.h));
  const min = S.calib.tipo==="phi" ? 2 : 3;
  if (pts0.length<min) return {err:"Hacen falta al menos "+min+" puntos fijados (mejor 5)."};
  const d=+S.calib.d, hc=+S.calib.hCam;
  if (!d) return {err:"Falta la distancia horizontal."};
  if (!S.src) return {err:"Carga primero la imagen."};
  if (S.calib.t1) return _ajustaAmpliada(pts0);

  if (S.calib.tipo==="phi"){
    const p=perfil(), f=p.fRel*S.src.h, y0=p.y0Rel*S.src.h;
    const o = ajustaSoloPhi(pts0,d,hc,f,y0);
    const rl = ajustaRoll(pts0,f,y0,S.src.w/2,o.phi,S.src.w);
    const rmsB=rmsDe(o.res);
    return {tipo:"phi", f, y0, phi:o.phi, res:o.res, rms:rmsB, n:pts0.length,
            sosp: sospechosa(pts0,d,hc,"phi",f,y0,rmsB), pts:pts0,
            fRel:p.fRel, y0Rel:p.y0Rel, delta: vacio(S.calib.sensor) ? null : o.phi-(+S.calib.sensor),
            roll:rl, deltaRoll: (rl && !vacio(S.calib.sensorRoll)) ? rl.rho-(+S.calib.sensorRoll) : null};
  }
  const F = fitFull(pts0,d,hc);
  if (!F) return {err:"Ajuste sin sentido físico. Revisa las alturas, que sean distintas, y la distancia."};
  const {f,y0,phi,res} = F, hImg=S.src.h;
  const rl = ajustaRoll(pts0,f,y0,S.src.w/2,phi,S.src.w);
  return {tipo:"full", f, y0, phi, rms:F.rms, res, n:pts0.length,
          sosp: sospechosa(pts0,d,hc,"full",f,y0,F.rms), pts:pts0,
          fRel:f/hImg, y0Rel:y0/hImg, delta: vacio(S.calib.sensor) ? null : phi-(+S.calib.sensor),
          roll:rl, deltaRoll: (rl && !vacio(S.calib.sensorRoll)) ? rl.rho-(+S.calib.sensorRoll) : null};
}

function registroCalib(o){
  const r = _registroToma(o);
  if(o.tipo!=="dos") return r;
  /* En la ampliada, el registro principal es la PRIMERA toma y la inclinada va
     en `toma2`, con sus propias condiciones. Así lo que ya lee `datos` sigue
     leyendo una toma coherente, y desde aquí se puede volver a ampliar. */
  const t1=S.calib.t1, a=o.tomas[0], b=o.tomas[1];
  return Object.assign({}, r, {d:+t1.d, hCam:+t1.hCam, sensor:+t1.sensor,
    sensorRoll:vacio(t1.sensorRoll)?null:+t1.sensorRoll, capId:t1.capId||"", puntos:o.p1,
    phi:a.phi, res:a.res.slice(), fecha1:t1.fecha||null,
    toma2:{d:r.d, hCam:r.hCam, sensor:r.sensor, sensorRoll:r.sensorRoll, puntos:r.puntos,
           phi:b.phi, rms:b.rms, res:b.res.slice()}});
}
function _registroToma(o){
  return { fecha:new Date().toISOString(), d:+S.calib.d, hCam:+S.calib.hCam,
           sensor:vacio(S.calib.sensor)?null:+S.calib.sensor,
           sensorRoll:vacio(S.calib.sensorRoll)?null:+S.calib.sensorRoll,
           capId:S.calib.capId||"", tipo:S.calib.tipo,
           puntos:S.calib.puntos.filter(q=>q.y!==null&&isFinite(+q.h))
                  .map(q=>({h:+q.h, y:+q.y, x:(q.x===null||q.x===undefined)?null:+q.x})),
           f:o.f, y0:o.y0, phi:o.phi, rms:o.rms, res:o.res.slice(),
           rho:o.roll?o.roll.rho:null, rhoRms:o.roll?o.roll.rms:null,
           deltaRoll:(o.deltaRoll===null||o.deltaRoll===undefined)?null:o.deltaRoll };
}
