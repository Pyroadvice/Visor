/* ====================================================================
   MODELO DE MEDIDA · compartido por visor.html y basico.html

   Aquí vive la física, y solo la física: cómo se convierte una fila de
   píxeles en una altura y qué incertidumbre lleva. Está fuera de las dos
   páginas a propósito: son dos herramientas para el mismo ensayo, y si
   cada una llevara su copia acabarían dando números distintos sin que
   nadie se enterara hasta tener que explicarlo en una auditoría.

   Contrato con la página que lo use. Debe ofrecer:
     S                   estado, con S.src {w,h}, S.med {d,dModo,ud,upx,uphi,hRef}
                         y S.marks {origen,puntos}. S.med.dModo vale "horiz"
                         (d es la horizontal) u "obl" (d es la oblicua
                         lente→origen); si falta, se supone "horiz"
     perfil()            perfil óptico activo {fRel,y0Rel,uF}
     tiltUsado()         ángulo del eje óptico, frontal, en grados o null
     rollUsado()         ángulo del eje óptico, lateral, en grados o null
     ROLL_AVISO          umbral de aviso de inclinación lateral
   ==================================================================== */

/* Incertidumbre de la inclinación lateral una vez corregida. Con el móvil
   casi vertical la lectura sale de atan2(gx,gy) y el redondeo del
   acelerómetro a 0,1 m/s² se traduce en 0,1/9,8 rad ≈ 0,6°. Sin ninguna
   lectura (foto de un tercero sin dato) se presupuesta el límite de aviso. */
const U_ROLL = 0.6;

/* Inclinación lateral y perspectiva.

   Dos efectos distintos hacen que una vertical del mundo NO caiga sobre una
   columna de la imagen, y conviene no confundirlos:

   1) BALANCEO (ρ). Si el móvil está girado sobre su eje óptico, toda la imagen
      gira ρ. Se corrige girando las coordenadas −ρ en torno al centro óptico,
      que es lo que hace yEf: devuelve la fila que tendría el punto con la
      imagen puesta a plomo. Así la inclinación lateral deja de ser un error que haya que
      presupuestar y pasa a ser una corrección.

   2) PERSPECTIVA (convergencia de verticales). Aun a plomo perfecto, una
      vertical del mundo solo se proyecta sobre una columna constante si pasa
      por el centro óptico. Fuera de él, la columna es
          x − x₀ = f·(a/d) / (r·sen φ + cos φ)
      es decir, se separa del centro al acercarse al horizonte. Sigue siendo
      una RECTA, pero inclinada. Es el efecto de las fachadas que convergen al
      fotografiarlas desde abajo, y no es un defecto del equipo.

   Ninguno de los dos altera la FILA de un punto por sí mismo: con inclinación frontal pura
   la fila depende solo de la altura y la distancia, no de la posición lateral.
   Por eso una vertical que no cuadre no invalida las alturas medidas.        */
function geom(){
  const p = perfil(), src = S.src;
  if (!src || !p) return null;
  const f = p.fRel*src.h, y0 = p.y0Rel*src.h, x0 = src.w/2;
  const phi = (tiltUsado() ?? 0)*Math.PI/180;
  const rho = (rollUsado() ?? 0)*Math.PI/180;
  const cR = Math.cos(rho), sR = Math.sin(rho);
  /* coordenadas a plomo (u lateral, v fila) ← imagen */
  const uDe = (y,x) => ((x==null?x0:x)-x0)*cR + (y-y0)*sR;
  const vDe = (y,x) => -((x==null?x0:x)-x0)*sR + (y-y0)*cR;
  const yEf = (y,x) => y0 + vDe(y,x);
  /* imagen ← coordenadas a plomo */
  const aImgR = (u,v) => ({x: x0 + u*cR - v*sR, y: y0 + u*sR + v*cR});
  const r  = (y,x) => Math.tan(Math.atan(-vDe(y,x)/f) + phi);
  const yDe = rr => y0 - f*Math.tan(Math.atan(rr) - phi);   // fila a plomo
  return {f, y0, x0, phi, rho, cR, sR, r, yDe, yEf, uDe, vDe, aImgR};
}
/* DOS FORMAS DE DAR LA DISTANCIA, y la de escribirla a mano no es la fácil.

   Lo que entra en el modelo es la horizontal PERPENDICULAR al plano de imagen:
   r = h/d solo vale si d es ese cateto. No es la oblicua desde la lente, y
   tampoco es la distancia en planta cuando el origen no está centrado en el
   fotograma. Las tres se confunden sobre el terreno, y las dos confusiones
   suman en cuadratura sobre la altura: a 8 m con la lente 1,5 m por encima del
   origen y este 3 m escorado, la oblicua sobra un 8,5 %.

   Pero la oblicua lente→origen es la única que se puede medir de verdad: es a
   lo que se apunta con la cinta o con el telémetro. Y basta, porque la propia
   marca de origen dice lo que falta: su fila da r₀, la tangente de su ángulo de
   elevación, y su columna da su escorado a₀/d. Entonces

       L² = d²·(1 + r₀² + (a₀/d)²)

   y d sale exacta, sin aproximación de ángulo pequeño. Verificado con escena
   sintética hasta la sexta cifra, incluido origen a 12 m de escorado y 15 m de
   distancia: oblicua 19,3466 m → 15,000000 m.

   Al CALIBRAR esto no sirve: allí φ es justo lo que resuelve el ajuste, así que
   r₀ no se conoce de antemano y la fórmula sería circular. La calibración sigue
   pidiendo la horizontal de la lente a la superficie de referencia, que es fácil
   de tomar en un taller con el suelo a nivel. */
function dObl(L, phiDeg, f, u0, v0){
  const ph  = phiDeg*Math.PI/180;
  const r0  = Math.tan(Math.atan(-v0/f) + ph);
  const lat = u0*(r0*Math.sin(ph) + Math.cos(ph))/f;
  return L/Math.sqrt(1 + r0*r0 + lat*lat);
}

/* La distancia con la que se mide, dicho de una vez para toda la página: qué se
   escribió, en qué modo, y qué horizontal resulta. `exacta` es falso mientras no
   haya origen marcado, porque entonces la oblicua se devuelve tal cual y solo
   vale para los avisos de encuadre y de ángulo, no para medir. */
function dEfectiva(){
  const L = +S.med.d;
  if (!isFinite(L) || L<=0) return null;
  if ((S.med.dModo||"horiz") !== "obl") return {d:L, modo:"horiz", exacta:true};
  const g = geom(), o = S.marks.origen;
  if (!g || !o) return {d:L, modo:"obl", L, exacta:false};
  const u0 = g.uDe(o.y,o.x), v0 = g.vDe(o.y,o.x);
  const ph = tiltUsado() ?? 0;
  const r0 = Math.tan(Math.atan(-v0/g.f) + ph*Math.PI/180);
  return {d: dObl(L,ph,g.f,u0,v0), modo:"obl", L, exacta:true,
          r0, lat: u0*(r0*Math.sin(ph*Math.PI/180)+Math.cos(ph*Math.PI/180))/g.f};
}

/* Atajo para todo lo que solo necesita el número: dibujo de referencias, ángulo
   vertical, encuadre. Devuelve 0 si no hay distancia, que es lo que esos sitios
   ya comprobaban. */
const dHoriz = () => { const e = dEfectiva(); return e ? e.d : 0; };

/* SESGO DEL PUNTO ÚNICO DE OBSERVACIÓN. Con una sola cámara se supone que el
   punto medido está a la misma distancia que el punto de disparo; si el
   artículo se ha acercado Δ a la cámara, la altura real es H·(d−Δ)/d y la
   medida sale un Δ/(d−Δ) de más; si se ha alejado, un Δ/(d+Δ) de menos. No es
   incertidumbre —no se sabe ni el sentido ni el tamaño—, así que no entra en
   la U: se dice. Devuelve los dos porcentajes para un desplazamiento Δ. */
function sesgoUnPunto(d, delta){
  if(!(d>0) || !(delta>0) || delta>=d) return null;
  return { delta, mas: delta/(d-delta)*100, menos: delta/(d+delta)*100 };
}

function medidas(){
  const g = geom(); if (!g || S.marks.origen===null) return null;
  const dE = dEfectiva(); if (!dE) return null;
  const p = perfil(), d = dE.d, yo = S.marks.origen.y, xo = S.marks.origen.x;
  const phi0 = tiltUsado() ?? 0;
  const roll = rollUsado();
  /* En modo oblicuo la d es deducida, así que cada término del presupuesto que
     mueve φ, la focal o la fila del origen tiene que mover TAMBIÉN la d; si no,
     se contabiliza media derivada. Pesa poco (0,005 % a 125 m, 0,12 % a 6,6 m),
     pero contarlo cuesta esta línea. */
  const dPar = (phiv,fv,dv0) => dE.modo==="obl"
    ? dObl(dE.L, phiv, fv, g.uDe(yo,xo), g.vDe(yo,xo)+dv0) : d;
  const con = (fv,y0v,phiv,dv,yov,ytv)=>{
    const rr = y => Math.tan(Math.atan((y0v-y)/fv) + phiv*Math.PI/180);
    return (rr(ytv)-rr(yov))*dv;
  };
  const yoE = g.yEf(yo,xo);
  const ro = g.r(yo,xo);
  return S.marks.puntos.map(q=>{
    if (q.y===null) return {lab:q.lab, y:null};
    const ytE = g.yEf(q.y,q.x);
    const rt = g.r(q.y,q.x), dr = rt-ro, dH = dr*d;
    const base = con(g.f,g.y0,phi0,d,yoE,ytE);
    const cDist = Math.abs(dH)*(+S.med.ud)/100;
    const fU    = g.f*(1+(+p.uF)/100);
    const cF    = Math.abs(con(fU,g.y0,phi0,dPar(phi0,fU,0),yoE,ytE)-base);
    const phiU  = phi0+(+S.med.uphi);
    const cPhi  = Math.abs(con(g.f,g.y0,phiU,dPar(phiU,g.f,0),yoE,ytE)-base);
    const upx   = +S.med.upx;
    const cPo   = Math.abs(con(g.f,g.y0,phi0,dPar(phi0,g.f,upx),yoE+upx,ytE)-base);
    const cPt   = Math.abs(con(g.f,g.y0,phi0,d,yoE,ytE+upx)-base);
    /* Inclinación lateral. El giro de la imagen YA se corrige en geom(), así que
       lo que queda aquí no es la inclinación lateral sino su INCERTIDUMBRE: un punto
       separado Δx del origen arrastra un error (Δx/f)·sen(u_ρ). Se anula
       exactamente cuando origen y punto quedan en la misma vertical, que
       sigue siendo la mejor práctica de campo. */
    const dx = (q.x===null||xo===null) ? null : (q.x-xo);
    const uRoll = roll===null ? U_ROLL_DESC : U_ROLL;
    const cRoll = dx===null ? 0
                : Math.abs(dx/g.f*Math.sin(uRoll*Math.PI/180))*d;
    const uc = Math.hypot(cDist,cF,cPhi,cPo,cPt,cRoll), U = 2*uc;
    return {lab:q.lab, y:q.y, x:q.x, hReal:q.hReal, dx, ro, rt, dr, dH, H:dH+(+S.med.hRef||0), uc, U,
            comp:{cDist,cF,cPhi,cPo,cPt,cRoll},
            relU: Math.abs(dH)>1e-9 ? 100*U/Math.abs(dH) : null};
  });
}
