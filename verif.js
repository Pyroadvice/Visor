/* verif.js — Verificación de funcionamiento y certificado de calibración.

   SON DOS DOCUMENTOS DISTINTOS Y NO SE PUEDEN MEZCLAR.

   El **certificado de calibración** dice qué salió del ajuste: focal, centro
   óptico, δ, δρ, error de ajuste, y en qué condiciones se tomó. Es la hoja de
   nacimiento del perfil. No demuestra que la cámara mida bien: demuestra que
   un ajuste convergió.

   La **verificación de funcionamiento** sí lo demuestra, y por eso es la que
   va al plan de calibraciones: con la cámara ya calibrada se miden puntos de
   altura conocida y se compara contra cinta. Es lo que un auditor pide, porque
   es lo único que contesta «¿esto mide bien hoy?».

   MÉTODO. Cuatro puntos de referencia repartidos por tramos de la distancia de
   observación — 20-50 %, 50-80 %, 80-100 % y 100-140 % —, cada uno medido con
   cinta y con el instrumento, y el error relativo de cada uno. Repartirlos así
   importa: un error de escala no se ve si todos los puntos están a la misma
   altura, porque un factor de escala equivocado sigue dando una recta.

   CRITERIO. Error ≤ 4 % en TODOS los puntos, no en la media. El 4 % no sale de
   ninguna norma: sale de dividir entre cinco la tolerancia más estrecha que se
   maneja en parámetros de funcionamiento, el ±20 % de los artículos de
   categoría T, para que el instrumento no se coma una parte apreciable de la
   tolerancia que tiene que juzgar. Es una **regla de buena práctica
   metrológica**, no una exigencia reglamentaria, y por eso `verifEma()` es un
   número que quien verifica puede cambiar y que queda escrito en el registro.

   ESTADO DEL EQUIPO. Un monitorizador de aluminio se abolla, se raya y se le
   agarrotan los mandos; un móvil, no: funciona o no funciona. Así que aquí no
   hay lista de inspección visual copiada de un equipo físico. Lo que sí puede
   invalidar una calibración en silencio son cuatro cosas concretas, y las
   cuatro se comprueban solas: que el objetivo abierto sea el calibrado, que el
   zoom siga siendo el mismo, que la imagen conserve la proporción con la que
   se calibró y que la calibración no sea de otra época. Lo demás —que la
   lente esté limpia, que la imagen tenga nitidez para marcar— no hace falta
   preguntarlo: si no se cumple, los cuatro puntos salen mal y el equipo sale
   NO APTO, que es como debe detectarse.

   Y CADA COMPROBACIÓN LLEVA SU CRITERIO ESCRITO. Una fila que solo dice
   «Mismo campo de visión» no se entiende: el lector no sabe qué se le exigió
   ni, por tanto, qué significa que esté marcada. Van en tres columnas —qué se
   comprueba, qué se exige, qué salió— y se nombran con palabras llanas, no con
   el nombre que tiene la variable por dentro.

   LO QUE NO SE PUDO COMPROBAR NO SE IMPRIME. Antes salía con un guion y la
   nota «no comprobable», lo cual es sincero pero inútil: una fila que no dice
   nada ocupa sitio y obliga a leerla para descubrir que no dice nada. Siguen
   devolviéndose con `ok:null` —el veredicto los necesita para no contarlos
   como fallo— y el registro las omite al imprimir.

   CONTRATO. La página pone `S`, `fmt()`, `perfil()`, `medidas()`, `dHoriz()`,
   `tiltUsado()`, `rollUsado()`, `nombreCamara()`, `camara()`.               */

const VERIF_RANGOS = [
  {id:"h1", min:0.20, max:0.50},
  {id:"h2", min:0.50, max:0.80},
  {id:"h3", min:0.80, max:1.00},
  {id:"h4", min:1.00, max:1.40}
];
const VERIF_KEY = "vpd.verif";

/* EL CRITERIO NO ES UNA CONSTANTE, ES UNA DECISIÓN DE QUIEN VERIFICA. El 4 %
   sale de dividir entre cinco el ±20 % de la categoría T, que es la tolerancia
   más estrecha en parámetros de funcionamiento. Pero un cliente que solo hace
   F4 tiene ±30 %, y entonces su criterio es 30/5 = 6 %: exigirle un 4 % sería
   pedirle más de lo que su propio control necesita. Así que la tolerancia de
   referencia y el divisor se escriben, y los dos quedan en el registro.

   Y SE ESCRIBE TAMBIÉN A QUÉ TOLERANCIA SE REFIERE (`tolRefNom`): «F4», «cat.
   T», lo que sea. Un registro que solo dice «± 30 % ÷ 5» obliga al lector a
   adivinar de dónde sale el 30 %; con el nombre delante —«tolerancia máxima F4
   (30 %) ÷ 5»— la procedencia del criterio se lee en la propia celda y no hace
   falta el párrafo que la explicaba debajo.

   LA PERIODICIDAD SE DEJA VACÍA A PROPÓSITO. No hay ninguna norma que diga
   cada cuánto se verifica una cámara: lo fija el plan de calibraciones de cada
   empresa. Mientras esté vacía, la antigüedad se informa pero no se juzga —
   igual que el margen exigido del cronómetro, que sin exigencia da la cifra y
   se calla el juicio. Poner doce meses por mi cuenta era inventarme un
   criterio y darle aspecto de requisito. */
function verifCfg(){
  let C = {};
  try{ C = JSON.parse(localStorage.getItem(VERIF_KEY)||"{}") || {}; }catch(e){ C = {}; }
  /* `patRef` —la referencia del certificado del patrón— se quitó: para una
     verificación interna con cinta o láser, exigirla era inventarse un
     requisito. El patrón se identifica (qué equipo y cuál), que es lo que hace
     falta para saber con qué se midió. */
  return Object.assign({tolRef:20, tolRefNom:"", div:5, regla:"guarda", periodicidad:"",
                        patTipo:"", patIdent:"", hMaxRef:""}, C);
}
function verifCfgGuarda(C){ try{ localStorage.setItem(VERIF_KEY, JSON.stringify(C)); }catch(e){} }

/* El error máximo admisible que resulta del criterio escrito. */
function verifEma(){
  const C = verifCfg();
  const t = +C.tolRef, d = +C.div;
  return (isFinite(t) && t>0 && isFinite(d) && d>0) ? t/d : 4.0;
}

/* Los cuatro tramos traducidos a metros para la distancia de observación
   actual, que es lo que hay que replantear con la cinta antes de empezar. */
function verifTramos(d){
  if(!isFinite(d) || d<=0) return null;
  return VERIF_RANGOS.map(r=>({id:r.id, min:r.min*d, max:r.max*d, pct:[r.min*100, r.max*100]}));
}

/* En qué tramo cae una altura real. null si no cae en ninguno: no invalida el
   punto, pero el reparto deja de cubrir el rango y eso se dice. */
function verifTramoDe(hReal, d){
  const t = verifTramos(d); if(!t) return null;
  for(const r of t) if(hReal>=r.min && hReal<=r.max) return r.id;
  return null;
}

/* El estado del equipo, calculado, no preguntado. Cada entrada es
   {clave, texto, ok}. `ok:false` no es un suspenso automático del equipo: es
   una condición que invalida ESTA verificación, y se dice como tal. */
function verifEstado(){
  const p = perfil(), c = S.camaraId ? camara(S.camaraId) : null, L = [];
  const vivo = !!(S.src && S.src.kind==='live');
  /* `clave` es para el código; `titulo` y `criterio` son lo que lee una persona
     en el registro. Imprimir la clave dejaba filas como «antiguedad» en un
     documento de calidad, y un título sin criterio al lado —«Mismo campo de
     visión»— no dice qué se exigió ni qué significa que esté marcado. */
  const add = (clave, titulo, criterio, ok, texto) =>
    L.push({clave, titulo, criterio, ok, texto});

  add("perfil", "Calibración aplicada a la medida",
    "la medida debe hacerse con un perfil de calibración aplicado", !!p,
    p ? "calibración aplicada: "+p.name
      : "no hay calibración aplicada: la medida no tiene escala");

  if(p && c){
    add("objetivo", "La calibración es la de este objetivo",
      "el perfil aplicado debe ser el obtenido calibrando el objetivo con el que se mide",
      p.camaraId===c.id,
      p.camaraId===c.id ? "el perfil corresponde a la cámara en uso"
        : "el perfil aplicado NO es el de la cámara en uso: la escala no es la de este objetivo");
  }

  /* La lente que el navegador abrió de verdad. Es la comprobación que faltaba
     el día que una cascada a facingMode abrió otro objetivo y dio un 46 % de
     error de escala. */
  /* Solo se puede comprobar con la cámara abierta: desde una foto no hay
     lente que mirar. Decir «correcto» ahí sería dar por comprobado lo que no
     se ha comprobado, que en un registro es peor que no decir nada. */
  if(vivo){
    add("lente", "Objetivo abierto",
      "el navegador debe abrir el objetivo guardado para esta cámara, no otro",
      S.camDistinta!==true,
      S.camDistinta===true ? "el navegador abrió una lente distinta de la guardada"
                           : "la lente abierta es la guardada para esta cámara");
  } else add("lente", "Objetivo abierto",
    "el navegador debe abrir el objetivo guardado para esta cámara, no otro", null,
    "no comprobable: la medida no viene de la cámara en vivo");

  /* El zoom cambia el campo de visión, y con él la focal: una calibración con
     otro zoom no vale, aunque sea la misma lente. */
  /* El zoom se lee de la cámara abierta, así que fuera del directo no hay nada
     que comparar. Importa porque cambia el campo de visión y con él la focal:
     la misma lente con otro zoom es, para el modelo, otro objetivo. */
  if(c && c.zoom!==null && c.zoom!==undefined){
    const crit = "el aumento debe ser el mismo con el que se calibró (×"+fmt(c.zoom,2)+")";
    if(vivo && S.zoomActual){
      const dif = Math.abs(S.zoomActual - c.zoom) > 0.05;
      add("zoom", "Aumento (zoom) de la cámara", crit, !dif,
        dif ? "el zoom actual (×"+fmt(S.zoomActual,2)+") no es el guardado (×"+fmt(c.zoom,2)+")"
            : "×"+fmt(c.zoom,2)+", el mismo de la calibración");
    } else add("zoom", "Aumento (zoom) de la cámara", crit, null,
      "no comprobable: el zoom solo se lee de la cámara abierta");
  }

  /* Misma relación de aspecto = mismo campo de visión. Un cambio de resolución
     que la conserve no rompe nada, porque la focal se guarda relativa. */
  if(p && S.src && p.w && p.h){
    const aC = p.w/p.h, aE = S.src.w/S.src.h, ok = Math.abs(aC-aE) < 0.01;
    /* Lo que importa no es la resolución sino la PROPORCIÓN del fotograma: si
       cambia, el campo de visión es otro y la calibración no sirve. La misma
       escena a 1080×1920 o a 720×1280 es la misma calibración. */
    add("fotograma", "Proporción de la imagen",
      "la imagen debe guardar la misma proporción ancho:alto que al calibrar ("
        +p.w+"×"+p.h+"); otra proporción es otro encuadre y la calibración deja de valer", ok, ok
      ? "imagen "+S.src.w+"×"+S.src.h+" px, de la misma proporción que la de la calibración ("+p.w+"×"+p.h+")"
      : "la imagen ("+S.src.w+"×"+S.src.h+") no tiene la proporción de la calibración ("+p.w+"×"+p.h+"): "
        +"el encuadre abarca otra cosa y la calibración no vale");
  }

  if(p && p.datos && p.datos.fecha){
    const f = new Date(p.datos.fecha);
    const meses = (Date.now()-f.getTime())/(1000*60*60*24*30.44);
    const per = +verifCfg().periodicidad;
    const hay = isFinite(per) && per>0;
    /* Sin periodicidad en el plan no hay nada que exigir, así que devuelve
       `null` y la fila no se imprime: la fecha de la calibración ya consta en
       la identificación, y una fila que informa de la antigüedad sin juzgarla
       no es una comprobación. */
    add("antiguedad", "Antigüedad de la calibración",
      hay ? "la calibración no debe tener más de "+fmt(per,0)+" meses, según el plan de calibraciones"
          : "el plan de calibraciones no fija periodicidad: no se juzga",
      hay ? (isFinite(meses) && meses<=per) : null,
      !isFinite(meses) ? "la calibración no registra fecha"
        : "calibrada hace "+fmt(meses,1)+" meses"
          +(hay ? (meses<=per ? ", dentro de los "+fmt(per,0)+" del plan"
                              : ", por encima de los "+fmt(per,0)+" del plan")
                : "; sin periodicidad en el plan de calibraciones, no se juzga"));
  } else if(p){
    add("antiguedad", "Registro de la calibración",
      "el perfil debe conservar el registro del ajuste que lo generó", false,
      "el perfil no guarda registro de calibración: no se puede fechar");
  }
  return L;
}

/* La verificación en sí. Devuelve null si no hay nada que verificar. */
function verificacion(){
  const R = medidas(); if(!R) return null;
  const C = verifCfg(), ema = verifEma(), guarda = C.regla!=="simple";
  const d = dHoriz();
  const pts = R.filter(x => x.y!==null && x.hReal!==null && x.hReal!==undefined
                            && isFinite(+x.hReal) && +x.hReal!==0);
  if(!pts.length) return null;

  const filas = pts.map(x=>{
    const real = +x.hReal, med = x.dH;
    /* Error relativo a la altura real, en %, igual que el registro en papel:
       (medida − real)/real × 100. Positivo = el instrumento mide de más. */
    let err = (med - real)/real*100;
    /* Un error de 1e-15 no es un error: redondeado da «−0,00», que en un
       registro parece una cifra con signo y no lo es. */
    if(Math.abs(err) < 0.005) err = 0;
    const uRel = real!==0 ? x.U/Math.abs(real)*100 : null;   // U del punto, en % de la real
    return {lab:x.lab, real, med, err, uRel, tramo:verifTramoDe(real, d),
            fuera: Math.abs(err) > ema,
            /* Con banda de guarda, un error cerca del límite no decide por sí
               solo: hay que contar la incertidumbre de la propia medida. Con
               aceptación simple se compara el error pelado contra el límite y
               la U queda como información, que es lo que hace la mayoría de
               los planes de calibración. La elige quien verifica. */
            dudoso: guarda && uRel!==null && Math.abs(err) <= ema && Math.abs(err)+uRel > ema};
  });

  const tramos = verifTramos(d);
  const cubiertos = tramos ? tramos.filter(t=>filas.some(f=>f.tramo===t.id)).map(t=>t.id) : [];
  const estado = verifEstado();
  const estadoMal = estado.filter(e=>e.ok===false);

  const hayFuera = filas.some(f=>f.fuera);
  const hayDudoso = filas.some(f=>f.dudoso);
  const completa = tramos ? cubiertos.length===tramos.length : false;

  /* El veredicto no se despacha con un «apto». Tres cosas lo pueden impedir:
     que el estado invalide la verificación, que falten tramos por cubrir, o
     que el error esté tan cerca del límite que U no permita decidir. */
  let veredicto, motivo;
  if(estadoMal.length){ veredicto="NO CONCLUYENTE"; motivo="hay condiciones del equipo que invalidan esta verificación"; }
  else if(hayFuera){ veredicto="NO APTO"; motivo="al menos un punto supera el error máximo admisible"; }
  else if(!completa){ veredicto="NO CONCLUYENTE"; motivo="no se han cubierto los cuatro tramos de altura"; }
  else if(hayDudoso){ veredicto="NO CONCLUYENTE"; motivo="algún punto queda dentro del límite solo si se ignora su incertidumbre"; }
  else { veredicto="APTO"; motivo="todos los puntos dentro del error máximo admisible, con los cuatro tramos cubiertos"; }

  return {filas, tramos, cubiertos, completa, estado, estadoMal, veredicto, motivo, d, ema, cfg:C,
          conU: guarda};   /* con aceptación simple la U no decide, y entonces no se imprime */
}

/* ---------------------------------------------------------------------------
   LA PANTALLA DE VERIFICAR, compartida por las dos páginas.

   POR QUÉ HACÍA FALTA. El cálculo y el registro ya estaban, pero para hacer
   una verificación había que saberse el método de memoria: a qué distancia
   ponerse, qué alturas marcar, cuántas y por qué. La casilla de altura real
   existía desde el principio como diagnóstico de escala, y nada en pantalla
   decía que rellenándola cuatro veces, una por tramo, salía un registro de
   verificación. Una herramienta que solo funciona si ya te sabes el
   procedimiento no sirve para el que tiene que aplicarlo.

   NO CALCULA NADA, igual que `alta.js`: pinta lo que devuelven `verifTramos()`
   y `verificacion()`. Un panel con su propio criterio serían dos criterios que
   pueden discrepar, y el que decide el veredicto en pantalla no sería el mismo
   que firma el registro.

   Y EMITE LOS DOS VOCABULARIOS DE ESTILO (`nota`/`note`, `ver`/`verdict`,
   `bt`/`btns`), por lo de siempre: escribir solo el de una página la deja sin
   formato en la otra. `res` y `kv` no se usan, que solo existen en la completa.

   CONTRATO ADICIONAL de la página: `guarda()`, `pinta()`, y de `registro.js`
   `registroVerifHtml()` e `imprimeDoc()`.                                   */

const VCL_NOTA = "nota note";
const VCL_OK   = "ver v-ok verdict v-ok";
const VCL_NO   = "ver v-no verdict v-no";
const VCL_NA   = "ver v-na verdict v-na";
const VCL_BTS  = "bt btns";

/* Escape propio: `regEsc()` vive en registro.js, que se carga después, y este
   panel se pinta desde la página. Etiquetas y motivos los escribe el operario
   y pueden traer un `<`. */
const regEsc0 = s => String(s==null?"":s)
  .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");

/* Los títulos de apartado van con estilo en línea, no con `<h3>` o `<h2>`:
   la completa estiliza `h3` y la reducida `h2`, y ninguna de las dos `h4`.
   Otro vocabulario disjunto más. */
const vTit = t => `<div style="margin:13px 0 4px;font-weight:600;font-size:13px;
  letter-spacing:.2px;border-bottom:1px solid var(--line);padding-bottom:3px">${t}</div>`;

/* DÓNDE PONERSE, como ayuda y no como punto de partida. La verificación empieza
   por la distancia a la que uno se ha puesto, que es un dato que se mide; esto
   es lo otro, lo de antes de salir: si las referencias que hay son un edificio
   o un mástil, ¿a qué distancia conviene plantarse? Se lleva la referencia más
   alta al 120 % de la distancia, dentro del último tramo y no en su borde, y
   sale d = hMax/1,20. Entonces el tramo más bajo empieza en 0,20·d = hMax/6:
   hace falta además alguna referencia por debajo de la sexta parte de la más
   alta, y eso conviene saberlo antes de desplazarse, no al llegar. */
function verifDistSugerida(hMax){
  const h = +hMax;
  return (isFinite(h) && h>0) ? h/1.20 : null;
}

/* EL ORDEN DEL PANEL ES EL ORDEN DEL TRABAJO, y lo fijó el usuario: primero a
   qué distancia se ha puesto el equipo de la superficie de referencia —en
   oblicua o en horizontal, igual que para medir—, después con qué patrón se
   han medido las alturas reales, y solo entonces la aplicación dice qué tramos
   salen de esa distancia. Lo último es escribir las alturas reales y que el
   equipo mida las suyas. Empezar por otro sitio obliga a volver atrás. */
function uiVerif(){
  const C = verifCfg(), ema = verifEma();
  const dM = S.med.dModo||"horiz", dEf = dEfectiva(), d = dHoriz();
  const V = verificacion(), tr = verifTramos(d);
  const cubre = id => (V ? V.filas.find(f=>f.tramo===id) : null);
  /* QUÉ SE VERIFICA, en una línea y antes de todo. Lo preguntó el usuario —«¿se
     verifica un perfil, no?»— y la respuesta es que sí y que no: lo que se
     somete a prueba es el conjunto que va a medir, o sea un objetivo de un
     aparato con un perfil aplicado. El perfil es la pieza que lleva las
     constantes, y por eso la verificación se lanza desde su fila en la lista
     de perfiles; pero si se cambia de objetivo o de zoom, ese mismo perfil ya
     no describe lo que hay. No es un apartado, es la identificación: el
     procedimiento sigue empezando por la distancia. */
  const pV = perfil(), cV = S.camaraId ? camara(S.camaraId) : null;
  const E = (typeof emiLee==="function") ? emiLee() : {aparato:""};
  let h = `<div class="${VCL_NOTA}">Se verifica: <b>${pV?regEsc0(pV.name):"sin perfil aplicado"}</b>${
    cV?" · "+regEsc0(cV.nombre):""}${E.aparato?" · "+regEsc0(E.aparato):""}.</div>`;

  /* LO QUE HACE FALTA ANTES DE EMPEZAR. Sin imagen o sin origen fijado no hay
     nada que medir, y el panel se quedaba mudo: quien venía de pulsar
     «verificar» aterrizaba en la pantalla de medir y no veía más que la
     pantalla de medir. Esto no es un apartado del procedimiento, es la puerta
     de entrada; se dice y desaparece en cuanto está hecho. */
  const falta = [];
  if(!S.src) falta.push("abre la cámara —o carga la foto o el vídeo— apuntando a la superficie de referencia");
  else if(!S.marks.origen) falta.push("fija la <b>marca de origen</b> al pie de la superficie de referencia, "
    +"de donde se cuentan las alturas");
  if(falta.length) h += `<div class="${VCL_NA}" style="text-align:left;font-weight:500">
    Para empezar: ${falta.join("; ")}.</div>`;

  /* --- 1 · a qué distancia se ha puesto el equipo ----------------------- */
  h += vTit("1 · Distancia de observación");
  h += `<div class="row"><label>Distancia medida</label><select id="vfDM">
    <option value="horiz"${dM==="horiz"?" selected":""}>horizontal, al plano de la superficie de referencia</option>
    <option value="obl"${dM==="obl"?" selected":""}>oblicua, de la lente a la marca de origen</option>
  </select></div>
  <div class="row"><label>${dM==="obl"?"Oblicua lente→origen":"Distancia horizontal"}</label>
    <input type="number" step="0.01" id="vfD" value="${S.med.d}"><span class="u">m</span></div>`;
  if(dM==="obl") h += (dEf && dEf.exacta)
    ? `<div class="${VCL_NOTA}">Horizontal deducida de la marca de origen: <b>${fmt(dEf.d,2)} m</b>.
       Los tramos se calculan sobre ella, no sobre la oblicua.</div>`
    : `<div class="${VCL_NOTA}">Fija la marca de origen al pie de la superficie de referencia y la horizontal
       se deduce sola. Mientras no esté fijada, los tramos salen de la oblicua y quedan algo largos.</div>`;
  h += `<details><summary style="cursor:pointer;color:var(--dim);font-size:12.5px">
    ¿A qué distancia conviene ponerse?</summary>
    <div class="row"><label>Referencia más alta</label>
      <input type="number" step="0.1" id="vfHM" value="${C.hMaxRef==null?"":String(C.hMaxRef)}"
        placeholder="altura del punto más alto que puedas medir"><span class="u">m</span></div>`;
  const dSug = verifDistSugerida(C.hMaxRef);
  h += dSug
    ? `<div class="${VCL_NOTA}">Sitúate a <b>${fmt(dSug,1)} m</b>: los cuatro tramos caerán entre
       ${fmt(0.20*dSug,1)} y ${fmt(1.40*dSug,1)} m. Necesitarás también alguna referencia por debajo de
       <b>${fmt(+C.hMaxRef/6,1)} m</b>, que es donde empieza el primer tramo; si no la tienes, ese tramo se
       quedará sin cubrir.</div></details>`
    : `<div class="${VCL_NOTA}">Los tramos van del 20 % al 140 % de la distancia, así que la distancia la
       imponen las referencias que haya —un edificio, un mástil, una grúa—, no al revés. Escribe la más alta
       que puedas medir y sale dónde plantarse.</div></details>`;

  /* --- 2 · con qué se han medido las alturas reales --------------------- */
  h += vTit("2 · Equipo patrón (opcional)");
  h += `<div class="row"><label>Equipo</label><input id="vfPatT" value="${regEsc0(C.patTipo)}"
      placeholder="cinta métrica, medidor láser, flexómetro…"></div>
    <div class="row"><label>Identificación</label><input id="vfPatI" value="${regEsc0(C.patIdent)}"
      placeholder="código o nº de serie"></div>
    <div class="${VCL_NOTA}">Es lo que se usa para medir las alturas reales. Su incertidumbre debe ser
    inferior al 1 % de la medida tomada con él; la aplicación no lo comprueba. Si se deja en blanco, el
    registro lo da sin identificar.</div>`;

  /* --- 3 · tramos y medidas, en una sola tabla -------------------------
     ERAN DOS Y SON UNA. El plan —qué tramos salen de la distancia— y los
     resultados —qué se midió en cada uno— son la misma tabla leída en dos
     momentos: antes de marcar dice qué falta, después dice qué salió. En dos
     tablas separadas había que emparejar a ojo la fila de un tramo con la fila
     de su marca, y es la misma fila. Lo pidió el usuario y tiene razón: así la
     tabla de la pantalla es ya la del registro.

     Una fila por tramo. Si un tramo tiene más de una marca sale una fila por
     marca, con la etiqueta a la vista para distinguirlas; con una sola, la
     etiqueta no hace falta y no se imprime, que es justo por lo que la columna
     «marca» desapareció. Las marcas que caen fuera de los cuatro tramos van al
     final: cuentan para el criterio pero no cubren nada. */
  h += vTit("3 · Tramos, alturas y resultado");
  if(!tr) return h + `<div class="${VCL_NOTA}">Escribe la distancia de observación y aparecerán las alturas
    que hay que marcar.</div>`;
  const p = perfil(), tU = tiltUsado(), rU = rollUsado();
  const ang = (lec,apl) => apl===null ? "0,00° (supuesto, sin medir)"
    : (lec===null?"—":fmt(lec,2)+"°")+" → eje "+fmt(apl,2)+"°";
  /* De dónde sale la columna «medida»: del perfil de este objetivo y de las
     inclinaciones de la toma. Decirlo evita la pregunta de siempre —si la
     aplicación «sabe» la altura o la calcula— y deja a la vista que una
     inclinación sin medir ha entrado como 0,00°. */
  h += `<div class="${VCL_NOTA}">La columna «medida» la obtiene el equipo con las constantes del perfil
  <b>${p?regEsc0(p.name):"—"}</b> y las inclinaciones de la toma: frontal ${ang(tiltLeido(),tU)},
  lateral ${ang(rollLeido(),rU)}. La columna «real» la escribes tú, medida con el patrón.
  ${V?`Error máximo admisible <b>± ${fmt(ema,1)} %</b>${
    C.tolRefNom?" (tolerancia máxima "+regEsc0(C.tolRefNom)+")":""}.`:""}</div>`;

  const cm = v => isFinite(+v) ? fmt(+v*100,1) : "—";
  const conU = V ? V.conU : true;
  const celdaTramo = (t,lab) => `<td>${fmt(t.pct[0],0)}–${fmt(t.pct[1],0)} %<br>
    <span style="color:var(--dim)">(${fmt(t.min,1)} a ${fmt(t.max,1)} m)</span>${
    lab?`<br><span style="color:var(--dim)">${regEsc0(lab)}</span>`:""}</td>`;
  const celdasFila = f => `<td>${cm(f.real)}</td><td>${cm(f.med)}</td>
    <td style="color:${f.fuera?"var(--bad)":(f.dudoso?"var(--warn)":"var(--ok)")}">${
      (f.err>=0?"+":"")+fmt(f.err,2)} %</td>
    ${conU?`<td>${f.uRel===null?"—":"± "+fmt(f.uRel,2)+" %"}</td>`:""}
    <td>${f.fuera?"NO APTO":(f.dudoso?"NO CONCL.":"APTO")}</td>`;

  let cuerpo = "";
  for(const t of tr){
    const ms = V ? V.filas.filter(f=>f.tramo===t.id) : [];
    if(!ms.length){
      cuerpo += `<tr>${celdaTramo(t,null)}<td>—</td><td>—</td><td>—</td>${conU?"<td>—</td>":""}
        <td style="color:var(--dim)">sin cubrir</td></tr>`;
    } else ms.forEach(f=>{
      cuerpo += `<tr>${celdaTramo(t, ms.length>1 ? (f.lab||"sin etiqueta") : null)}${celdasFila(f)}</tr>`;
    });
  }
  (V ? V.filas.filter(f=>!f.tramo) : []).forEach(f=>{
    cuerpo += `<tr><td>fuera de los tramos<br>
      <span style="color:var(--dim)">${regEsc0(f.lab||"sin etiqueta")}</span></td>${celdasFila(f)}</tr>`;
  });
  h += `<table><tr><th>Tramo</th><th>Real (cm)</th><th>Medida (cm)</th><th>Error</th>${
    conU?"<th>U</th>":""}<th>Resultado</th></tr>${cuerpo}</table>`;

  if(!V) return h + `<div class="${VCL_NOTA}">Marca cada referencia como un punto más y escribe su
    <b>altura real</b>, la medida con el patrón, en la casilla de la marca. En cuanto haya una, aquí aparecen
    el error y el veredicto. El criterio se escribe en «Criterio de verificación».</div>` + vSalir();

  /* --- 4 · estado del equipo y resultado de la verificación ------------- */
  h += vTit("4 · Estado y resultado de la verificación");
  const vis = V.estado.filter(e=>e.ok!==null);
  h += `<div class="${VCL_NOTA}">${vis.length-V.estadoMal.length} de ${vis.length} comprobaciones de estado
    correctas.</div>`;
  if(V.estadoMal.length) h += `<div class="${VCL_NO}" style="text-align:left;font-weight:500">
    ${V.estadoMal.map(e=>"<b>"+regEsc0(e.titulo)+".</b> "+regEsc0(e.texto)).join("<br>")}</div>`;
  const cl = V.veredicto==="APTO" ? VCL_OK : (V.veredicto==="NO APTO" ? VCL_NO : VCL_NA);
  h += `<div class="${cl}">${V.veredicto}</div>
  <div class="${VCL_NOTA}" style="text-align:center">${regEsc0(V.motivo)}.</div>
  <div class="${VCL_BTS}" style="margin-top:8px">
    <button class="p" id="vfImp">Registro de verificación</button></div>` + vSalir();
  return h;
}

/* Salir de la verificación. Mientras `S.verifAbre` está puesto, el guion va
   arriba del todo y por delante del ensayo; hace falta una puerta de salida
   que no sea recargar la página. No borra ninguna medida: solo deja de
   encabezar la pantalla, y el panel vuelve a su sitio plegado. */
const vSalir = () => S.verifAbre
  ? `<div class="${VCL_BTS}" style="margin-top:6px">
       <button id="vfSal">Salir de la verificación</button></div>` : "";

/* El panel plegado, que es como va en las dos páginas. El resumen lleva el
   veredicto: cerrado dice dónde estás, abierto dice qué hacer. Se abre solo en
   cuanto hay un punto con altura conocida, que es cuando la verificación está
   en marcha; mientras no lo haya, no estorba al que viene a medir un ensayo. */
function uiVerifPlegado(){
  const V = verificacion(), p = perfil();
  /* Se abre solo cuando ya hay una altura conocida escrita, o cuando se ha
     entrado expresamente desde la fila del perfil (`S.verifAbre`): entonces el
     operador viene a verificar y encontrarse el panel cerrado sería mandarle a
     buscar lo que acaba de pedir. */
  const abre = V || S.verifAbre;
  return `<details${abre?" open":""} id="vfDet">
    <summary style="cursor:pointer;color:var(--dim);font-size:13px">
    Verificación del equipo${p?" · "+regEsc0(p.name):""} — ${
      V ? regEsc0(V.veredicto) : "sin puntos de altura conocida"}</summary>
    ${uiVerif()}</details>`;
}

function ataVerif(){
  const on=(id,ev,fn)=>{ const x=document.querySelector("#"+id); if(x) x.addEventListener(ev,fn); };
  const cfg=(id,k)=>on(id,"change",e=>{ const C=verifCfg(); C[k]=e.target.value; verifCfgGuarda(C); pinta(); });
  cfg("vfHM","hMaxRef"); cfg("vfPatT","patTipo"); cfg("vfPatI","patIdent");
  /* La distancia es la misma `S.med` que usa la pantalla de medir: el panel no
     guarda una distancia propia. Dos controles sobre el mismo dato, que se
     repintan juntos; una copia aparte acabaría verificando a una distancia y
     midiendo a otra. Los identificadores sí son propios (`vfD`, `vfDM`): un id
     repetido en la página solo ata el primero. */
  on("vfDM","change",e=>{ S.med.dModo=e.target.value; guarda(); pinta(); });
  on("vfD","change",e=>{ S.med.d=+e.target.value; guarda(); pinta(); });
  on("vfImp","click",()=>imprimeDoc(registroVerifHtml(),"Registro de verificación de equipo"));
  on("vfSal","click",()=>{ S.verifAbre=false; pinta(); });
}

/* ---------------------------------------------------------------------------
   LOS DOS DOCUMENTOS. Markdown, igual que el informe de ensayo, para que se
   puedan pegar en el sistema de calidad de quien los use sin depender de un
   formato propietario. */

const _vFila = (L,k,v)=>L.push("| "+k+" | "+v+" |");
const _vCab  = (L,...c)=>{ L.push("| "+c.join(" | ")+" |"); L.push("|"+c.map(()=>"---").join("|")+"|"); };

/* CERTIFICADO DE CALIBRACIÓN. Qué salió del ajuste y en qué condiciones. No
   dice que la cámara mida bien: dice de dónde salen sus constantes. */
function certificadoCalib(p){
  p = p || perfil();
  if(!p) return "No hay perfil óptico seleccionado.";
  const D = p.datos, L = [];
  L.push("# Certificado de calibración de objetivo","",
    "Calibración interna. Establece las constantes ópticas del objetivo; **no acredita por sí sola que el "
    +"equipo mida correctamente** — eso lo establece el registro de verificación de funcionamiento.","");
  L.push("## 1. Objetivo calibrado",""); _vCab(L,"Campo","Valor");
  _vFila(L,"Perfil", p.name);
  _vFila(L,"Cámara", p.camaraId ? nombreCamara(p.camaraId) : "sin cámara asociada (perfil de archivo)");
  _vFila(L,"Uso", p.uso||"—");
  _vFila(L,"Fotograma de la calibración", (p.w&&p.h) ? p.w+"×"+p.h+" px" : "—");
  if(!D){ L.push("","> Este perfil no conserva el registro del ajuste, así que no se puede certificar su "
    +"procedencia. Recalíbralo antes de usarlo como instrumento de verificación."); return L.join("\n"); }
  const f = D.fecha ? new Date(D.fecha) : null;
  _vFila(L,"Fecha de la calibración", (f&&isFinite(f)) ? f.toLocaleString("es-ES") : "no registrada");
  L.push("");
  L.push("## 2. Patrón y condiciones",""); _vCab(L,"Campo","Valor");
  _vFila(L,"Referencia empleada", "marcas de altura conocida sobre una vertical, medidas con cinta");
  _vFila(L,"Distancia lente → superficie", isFinite(+D.d) ? fmt(+D.d,1)+" cm" : "—");
  _vFila(L,"Altura de la lente sobre el origen de las marcas", isFinite(+D.hCam) ? fmt(+D.hCam,1)+" cm" : "—");
  _vFila(L,"Marcas empleadas en el ajuste", D.puntos ? D.puntos.length : "—");
  L.push("","> La incertidumbre del patrón debe ser menor del 1 % de cualquier medida tomada con él. Esta "
    +"aplicación no la conoce: la garantiza quien calibra, eligiendo el instrumento.","");
  L.push("## 3. Constantes obtenidas",""); _vCab(L,"Magnitud","Valor");
  _vFila(L,"Focal relativa a la altura del fotograma (fRel)", isFinite(+p.fRel)?fmt(+p.fRel,5):"—");
  _vFila(L,"Centro óptico relativo (y0Rel)", isFinite(+p.y0Rel)?fmt(+p.y0Rel,5):"—");
  _vFila(L,"Desalineación frontal δ", isFinite(+p.delta)?fmt(+p.delta,3)+"°":"—");
  _vFila(L,"Desalineación lateral δρ", isFinite(+p.deltaRoll)?fmt(+p.deltaRoll,3)+"°":"—");
  _vFila(L,"Incertidumbre asignada a la focal", isFinite(+p.uF)?fmt(+p.uF,2)+" %":"—");
  _vFila(L,"Error de ajuste (rms)", isFinite(+D.rms)?fmt(+D.rms,2)+" px":"—");
  L.push("");
  L.push("## 4. Validez","",
    "1. La focal se guarda relativa a la altura del fotograma: un cambio de resolución que conserve la relación",
    "   de aspecto no invalida esta calibración; un cambio de **campo de visión** —otro zoom, otra lente— sí.",
    "2. El **f** obtenido es la distancia imagen, y depende de la distancia de enfoque de la captura. Calibrar",
    "   cerca para medir lejos desplaza la escala en ≈f_lente/s: con una principal de 6 mm, 0,24 % calibrando",
    "   a 2,5 m. Si la calibración se tomó a corta distancia, esa diferencia no está en la u(f) declarada.",
    "3. Esta calibración no caduca por sí sola, pero deja de representar al equipo si cambia el objetivo, el",
    "   zoom o el aparato. Su vigencia la establece el plan de calibraciones de quien la usa.");
  return L.join("\n");
}

/* REGISTRO DE VERIFICACIÓN DE FUNCIONAMIENTO. El que contesta «¿mide bien
   hoy?» y el que va al plan de calibraciones. */
function informeVerif(){
  const V = verificacion();
  if(!V) return "No hay puntos verificables: marca los puntos de referencia y escribe la altura real de cada uno.";
  const p = perfil(), L = [];
  L.push("# Registro de verificación de funcionamiento","",
    "Verificación interna de un equipo de medida de alturas por cámara calibrada. No sustituye a un organismo "
    +"notificado ni a un laboratorio de ensayo acreditado.","");

  L.push("## 1. Identificación",""); _vCab(L,"Campo","Valor");
  _vFila(L,"Fecha y hora", new Date().toLocaleString("es-ES"));
  _vFila(L,"Equipo verificado", S.camaraId ? nombreCamara(S.camaraId) : "—");
  _vFila(L,"Perfil óptico aplicado", p ? p.name : "—");
  _vFila(L,"Distancia de observación", fmt(V.d,3)+" m");
  _vFila(L,"Patrón empleado", "equipo de medición de longitud (cinta o flexómetro)");
  L.push("","> El patrón debe tener una incertidumbre menor del 1 % de cualquier medida obtenida con él. Esta "
    +"aplicación no lo comprueba: lo garantiza quien verifica.","");

  L.push("## 2. Estado del equipo","",
    "Un equipo electrónico no se abolla ni se le agarrotan los mandos: funciona o no funciona. Lo que sí puede "
    +"invalidar una calibración sin que se note son las condiciones de abajo, y se comprueban solas. La limpieza "
    +"de la lente y la nitidez no se preguntan aquí porque, si fallan, los puntos del apartado 3 salen mal.","");
  _vCab(L,"Comprobación","Criterio","Resultado");
  V.estado.filter(e=>e.ok!==null).forEach(e=>L.push("| "+[
    e.titulo, e.criterio||"—", e.ok?"Apto":"**No apto**"].join(" | ")+" |"));
  L.push("");

  L.push("## 3. Verificación de medidas","",
    "Puntos de altura conocida repartidos por tramos de la distancia de observación. El reparto importa: un "
    +"error de escala no se detecta si todos los puntos están a la misma altura.","");
  _vCab(L,"Punto","Tramo","Altura real (m)","Altura medida (m)","Error (%)","U del punto (%)");
  V.filas.forEach(f=>L.push("| "+[
    f.lab||"—",
    f.tramo || "fuera de tramo",
    fmt(f.real,3), fmt(f.med,3),
    (f.err>=0?"+":"")+fmt(f.err,2),
    f.uRel===null?"—":"± "+fmt(f.uRel,2)
  ].join(" | ")+" |"));
  L.push("");
  if(V.tramos){
    _vCab(L,"Tramo","Alturas que lo cubren","Cubierto");
    V.tramos.forEach(t=>_vFila(L, t.id+" ("+fmt(t.pct[0],0)+"–"+fmt(t.pct[1],0)+" % de la distancia)",
      fmt(t.min,2)+" a "+fmt(t.max,2)+" m | "+(V.cubiertos.includes(t.id)?"sí":"**no**")));
  }
  L.push("");

  L.push("## 4. Criterio de aceptación",""); _vCab(L,"Campo","Valor");
  _vFila(L,"Error máximo admisible", "± "+fmt(V.ema,1)+" %");
  _vFila(L,"Procedencia", "tolerancia máxima "+(V.cfg.tolRefNom?V.cfg.tolRefNom+" ":"")
    +"("+fmt(+V.cfg.tolRef,0)+" %) ÷ "+fmt(+V.cfg.div,0));
  _vFila(L,"Cómo se aplica", V.cfg.regla==="simple"
    ? "a cada punto por separado; se compara su error con el límite y no se le descuenta la U de la medida"
    : "a cada punto por separado; apto solo si su error más la U de la medida cabe en el límite");
  L.push("");

  L.push("## 5. Resultado","");
  const marca = V.veredicto==="APTO" ? "**APTO**" : (V.veredicto==="NO APTO" ? "**NO APTO**" : "**NO CONCLUYENTE**");
  L.push(marca+" — "+V.motivo+".","");
  if(V.estadoMal.length){
    L.push("Condiciones que invalidan la verificación:","");
    V.estadoMal.forEach(e=>L.push("- "+e.texto));
    L.push("");
  }
  const dud = V.filas.filter(f=>f.dudoso);
  if(dud.length){
    L.push("Puntos cuyo error queda dentro del límite solo si se ignora su incertidumbre; en estos casos la "
      +"decisión depende de la regla acordada, no del instrumento:","");
    dud.forEach(f=>L.push("- "+(f.lab||"—")+": error "+(f.err>=0?"+":"")+fmt(f.err,2)+" % con U de ± "
      +fmt(f.uRel,2)+" % sobre un límite de ± "+fmt(V.ema,1)+" %"));
    L.push("");
  }

  L.push("## 6. Validación","",
    "| Campo | Valor |","|---|---|",
    "| Verificado por |  |",
    "| Revisado y aprobado por (Resp. Calidad) |  |",
    "| Fecha de próxima verificación |  |",
    "| Estado asignado al equipo |  |","",
    "> Esta aplicación calcula y registra; la validación del resultado y el plazo hasta la siguiente "
    +"verificación los fija quien tiene la responsabilidad de calidad.");
  return L.join("\n");
}
