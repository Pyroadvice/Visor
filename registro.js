/* registro.js — Los tres registros de los visores, en formato de hoja.

   POR QUÉ SE REHIZO. Los informes salían en markdown, con una sección por
   cada cosa y un párrafo explicando cada sección. Para leerlos una vez estaba
   bien; para archivarlos, no: «se incluye mucha información que no suele
   requerirse» y el resultado se perdía entre explicaciones. Se rehacen con el
   mismo criterio que el registro del cronómetro, que ya se acordó partiendo de
   un formato real de cliente: una hoja, todo en tablas, el texto corrido
   reducido a lo que no cabe en una celda, el presupuesto de incertidumbre
   OPCIONAL y al final, y logotipo y referencia del formato arriba.

   TRES DOCUMENTOS, QUE NO SON INTERCAMBIABLES:
     informeEnsayoHtml()   — qué altura alcanzó el artículo y si cumple.
     registroVerifHtml()   — si el equipo mide bien hoy. Va al plan de calibraciones.
     certificadoCalibHtml()— de dónde salen las constantes del perfil.

   Lo que vale para emitir —quién verifica, quién revisa, logotipo, referencia
   del formato— es común a los tres y se edita una vez (`uiEmisionV`). Se
   guarda, porque nadie quiere teclear su propio nombre en cada ensayo.

   CONTRATO. La página pone `S`, `fmt`, `fmtEtiq`, `perfil()`, `medidas()`,
   `dHoriz()`, `dEfectiva()`, `tiltLeido()`, `rollLeido()`, `tiltUsado()`,
   `rollUsado()`, `nombreCamara()`, `camara()`, y de `verif.js`
   `verificacion()`. */

const EMI_KEY = "vpd.emision";

function emiLee(){
  let E = {};
  try{ E = JSON.parse(localStorage.getItem(EMI_KEY)||"{}") || {}; }catch(e){ E = {}; }
  return Object.assign({local:"", operador:"", revisor:"", fechaVer:"", fechaRev:"",
                        formatoRef:"", logo:"", obs:"", incU:false,
                        aparato:"", aparatoSerie:"", fechaCal:""}, E);
}
function emiGuarda(E){ try{ localStorage.setItem(EMI_KEY, JSON.stringify(E)); }catch(e){} }

const regEsc = s => String(s==null?"":s)
  .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const regHoy = () => new Date().toISOString().slice(0,10);
const regFechaEs = f => { const d = f ? new Date(f+"T12:00:00") : new Date();
  return isFinite(d) ? d.toLocaleDateString("es-ES") : "—"; };

/* Casilla marcada o vacía, en caracteres: se imprime igual en cualquier
   impresora y se entiende fotocopiado, que es como acaban estas hojas. */
const regCaja = (m,t) => (m?"&#9746;":"&#9744;")+" "+regEsc(t);

function regCabecera(titulo){
  const E = emiLee();
  return `<div class="cab">
    <div class="logo">${E.logo?`<img src="${regEsc(E.logo)}" alt="logotipo">`:""}</div>
    <h3>${regEsc(titulo)}</h3>
    <div class="ref">${E.formatoRef?"Referencia del formato: "+regEsc(E.formatoRef):""}</div>
  </div>`;
}

function regFirmas(){
  const E = emiLee();
  const fv = E.fechaVer || regHoy(), fr = E.fechaRev || fv;
  return `<table class="fir"><tr>
    <td><div class="rot">Realizado por</div><div class="qui">${regEsc(E.operador||"")}</div>
        <div class="fec">Fecha: ${regEsc(regFechaEs(fv))}</div><div class="fir2">Firma:</div></td>
    <td><div class="rot">Revisado y aprobado por</div><div class="qui">${regEsc(E.revisor||"")}</div>
        <div class="fec">${E.revisor?"Fecha: "+regEsc(regFechaEs(fr)):"Fecha:"}</div>
        <div class="fir2">Firma:</div></td>
  </tr></table>
  <div class="verapp">Calculado con la aplicación Verificación de Alturas, versión ${regEsc(regVersionApp())}.</div>`;
}

/* LA VERSIÓN CON LA QUE SE CALCULÓ, EN CADA HOJA. La aplicación se publica
   y se recarga sola, así que sin esto un registro no dice con qué cálculo se
   hizo, y en una auditoría no habría forma de saberlo ni de repetirlo. Es la
   fecha del documento que se está usando: con la marca VIS_V los .js van en
   bloque con el HTML, de modo que esa fecha identifica también el modelo y el
   ajuste. Va en regFirmas() porque la llevan los tres registros. */
function regVersionApp(){
  const d = new Date(document.lastModified), z = n => String(n).padStart(2,"0");
  return isFinite(d) ? z(d.getDate())+"/"+z(d.getMonth()+1)+"/"+d.getFullYear()+" "+z(d.getHours())+":"+z(d.getMinutes())
                     : "desconocida";
}

function regObs(){
  const E = emiLee();
  return `<h4>Observaciones</h4><table><tr><td>${regEsc(E.obs||"—")}</td></tr></table>`;
}

/* El equipo, en tres filas. Es lo que identifica con qué se midió, y va en los
   tres documentos porque sin ello ninguno es trazable.

   «CÁMARA» Y «PERFIL ÓPTICO» NO SE DISTINGUÍAN, y con razón: en la práctica el
   perfil se llama como el objetivo, así que salían dos filas que parecían la
   misma cosa dicha dos veces. Lo que identifica al equipo es el aparato y su
   objetivo; el perfil no es otra pieza, es la calibración de ese objetivo, y
   por eso va en una sola fila junto a su fecha.

   Y «FOTOGRAMA» ES LA RESOLUCIÓN DE LA IMAGEN, así que se llama así. El
   término venía del código. */
function regEquipo(){
  const p = perfil(), c = S.camaraId ? camara(S.camaraId) : null;
  const D = p && p.datos;
  const f = D && D.fecha ? new Date(D.fecha) : null;
  const E = emiLee();
  const fTxt = (f&&isFinite(f)) ? "de "+f.toLocaleDateString("es-ES") : "sin fecha registrada";
  return `<tr><th>Equipo</th><td>${regEsc(E.aparato||"—")}</td>
      <th>Nº de serie</th><td>${regEsc(E.aparatoSerie||"—")}</td></tr>
    <tr><th>Objetivo</th><td>${regEsc(c?c.nombre:(S.camaraId?nombreCamara(S.camaraId):"—"))}</td>
      <th>Resolución de imagen</th><td>${S.src?S.src.w+"×"+S.src.h+" px":"—"}</td></tr>
    <tr><th>Calibración aplicada</th><td colspan="3">${
      p ? regEsc(p.name)+" <span class='meta'>("+regEsc(fTxt)+")</span>" : "—"}</td></tr>`;
}

/* La nota de incertidumbre, opcional. Fuera de ella, en el cuerpo del registro
   solo va la U del resultado: el presupuesto completo interesa a quien audita
   el método, no a quien archiva el parte. */
function regNotaU(may){
  if(!emiLee().incU || !may || !may.comp) return "";
  const C = may.comp, fil = [
    ["Distancia de observación", C.cDist], ["Focal del perfil", C.cF],
    ["Inclinación frontal", C.cPhi], ["Marcado del origen", C.cPo],
    ["Marcado del punto", C.cPt], ["Separación lateral × inclinación lateral", C.cRoll]
  ].filter(x=>isFinite(x[1]));
  return `<div class="nota"><h5>Nota · Cálculo de la incertidumbre</h5>
  <p class="meta">Presupuesto declarado sobre la marca de mayor altura (${regEsc(may.lab||"—")},
  ${fmt(may.dH,2)} m), que es el caso más desfavorable. Valores en metros.</p>
  <table class="inc"><tr>${fil.map(x=>`<th>${regEsc(x[0])}<span></span></th>`).join("")}
    <th>u combinada<span></span></th><th>U<span>k = 2</span></th></tr>
  <tr>${fil.map(x=>`<td>${fmt(x[1],3)}</td>`).join("")}
    <td><b>${fmt(may.uc,3)}</b></td><td><b>${fmt(may.U,3)}</b></td></tr></table>
  <p class="meta">La altura se obtiene como fracción de la distancia de observación, de modo que el error
  relativo de esa distancia pasa íntegro al resultado. El presupuesto no cubre errores groseros —origen mal
  fijado, perfil que no corresponde al objetivo, punto de altura máxima sin nitidez— ni supone que el artículo
  se desvíe de la vertical del punto de disparo.</p></div>`;
}

/* ------------------------------------------------- 1 · informe de ensayo */
function informeEnsayoHtml(){
  const R = medidas(), p = perfil(), M = S.med, E = emiLee();
  if(!R || !p) return `<div class="doc">${regCabecera("INFORME DE VERIFICACIÓN DE ALTURA")}
    <p>No hay medidas que informar.</p></div>`;
  const hechos = R.filter(x=>x.y!==null);
  if(!hechos.length) return `<div class="doc">${regCabecera("INFORME DE VERIFICACIÓN DE ALTURA")}
    <p>No hay ninguna marca fijada.</p></div>`;
  const may = hechos.reduce((a,b)=>b.dH>a.dH?b:a, hechos[0]);
  const dE = dEfectiva(), d = dHoriz();
  const hn = +M.hNom, tol = +M.tol;
  const hay = isFinite(hn) && hn>0 && isFinite(tol);
  const lo = hay ? hn*(1-tol/100) : null, hi = hay ? hn*(1+tol/100) : null;
  let ver = "—";
  if(hay){
    const a = may.dH-may.U, b = may.dH+may.U;
    ver = (a>=lo && b<=hi) ? "CONFORME" : ((b<lo || a>hi) ? "NO CONFORME" : "NO CONCLUYENTE");
  }
  const faltaAng = tiltUsado()===null || rollUsado()===null;
  const angTxt = (lec,apl) => (apl===null) ? "0,00° supuesto"
    : (lec===null?"—":fmt(lec,2)+"°")+" (eje "+fmt(apl,2)+"°)";

  return `<div class="doc">
  ${regCabecera("INFORME DE VERIFICACIÓN DE ALTURA")}
  <h4>1 · Identificación</h4>
  <table>
    <tr><th>Localización</th><td>${regEsc(E.local||"—")}</td>
        <th>Fecha del ensayo</th><td>${regEsc(regFechaEs(E.fechaVer))}</td></tr>
    <tr><th>Artículo o configuración</th><td>${regEsc(M.ensayoNom||"—")}</td>
        <th>Operario</th><td>${regEsc(E.operador||"—")}</td></tr>
    ${regEquipo()}
    <tr><th>RESULTADO</th><td colspan="3" class="res">${
      hay ? (ver==="CONFORME" ? regCaja(1,"CONFORME")+" &nbsp;&nbsp; "+regCaja(0,"NO CONFORME")
                              : regCaja(0,"CONFORME")+" &nbsp;&nbsp; "+regCaja(1,ver))
          : regCaja(0,"CONFORME")+" &nbsp;&nbsp; "+regCaja(0,"NO CONFORME")
            +" &nbsp; <span class='meta'>sin altura declarada</span>"}</td></tr>
  </table>

  <h4>2 · Condiciones y medidas</h4>
  <table>
    <tr><th>Distancia de observación</th><td>${fmt(d,2)} m${
        dE&&dE.modo==="obl"?" (deducida de "+fmt(dE.L,2)+" m inclinados)":""}</td>
      <th>u(distancia)</th><td>± ${fmt(+M.ud,2)} %</td></tr>
    <tr><th>Inclinación frontal</th><td>${regEsc(angTxt(tiltLeido(), tiltUsado()))}</td>
      <th>Inclinación lateral</th><td>${regEsc(angTxt(rollLeido(), rollUsado()))}</td></tr>
  </table>
  <table class="reg">
    <tr><th>Marca</th><th>Altura medida (m)</th><th>U, k = 2 (m)</th><th>U relativa</th>${
      hay?"<th>Resultado</th>":""}</tr>
    ${hechos.map(x=>{
      let v="—";
      if(hay){ const a=x.dH-x.U, b=x.dH+x.U;
        v = (a>=lo&&b<=hi)?"CONFORME":((b<lo||a>hi)?"NO CONF.":"NO CONCL."); }
      return `<tr><td>${regEsc(x.lab||"—")}</td><td class="n">${fmt(x.dH,2)}</td>
        <td class="n">± ${fmt(x.U,3)}</td>
        <td class="n">${x.dH!==0?fmt(x.U/Math.abs(x.dH)*100,2)+" %":"—"}</td>
        ${hay?`<td class="v">${v}</td>`:""}</tr>`;}).join("")}
  </table>
  ${faltaAng?`<p class="meta"><b>La inclinación no se midió ni se escribió: el cálculo ha supuesto 0,00°.</b>
    Una inclinación real no declarada pasa íntegra al resultado y no está recogida en la incertidumbre.</p>`:""}
  ${(sg=>`<p class="meta"><b>Medición desde un solo punto de observación.</b> El cálculo supone que el punto medido
    está a la misma distancia de la cámara que el punto de disparo. Si el artículo se desvía hacia la cámara o
    alejándose de ella, la altura se escala en la misma proporción${sg?` (a ${fmt(d,0)} m, 10 m hacia la cámara
    suponen un ${fmt(sg.mas,1)} % de más y 10 m alejándose, un ${fmt(sg.menos,1)} % de menos)`:""}. Ese sesgo no
    está recogido en la incertidumbre.</p>`)(typeof sesgoUnPunto==="function"?sesgoUnPunto(d,10):null)}

  <h4>3 · Criterio</h4>
  <table>
    <tr><th>Altura declarada</th><td>${hay?fmtEtiq(hn)+" m":"—"}</td>
      <th>Tolerancia</th><td>${hay?"± "+fmt(tol,0)+" %":"—"}</td></tr>
    <tr><th>Intervalo admisible</th><td>${hay?fmt(lo,2)+" a "+fmt(hi,2)+" m":"—"}</td>
      <th>Regla de decisión</th><td>intervalo medido ± U dentro del admisible</td></tr>
  </table>
  <p class="meta">Verificación interna de control de producción. No sustituye el dictamen de un organismo
  notificado ni el ensayo en laboratorio acreditado.</p>
  ${regObs()}
  ${regFirmas()}
  ${regNotaU(may)}
  </div>`;
}

/* --------------------------------- 2 · registro de verificación del equipo */
function registroVerifHtml(){
  const V = verificacion(), E = emiLee();
  if(!V) return `<div class="doc">${regCabecera("REGISTRO DE VERIFICACIÓN DE EQUIPO DE MEDIDA DE ALTURAS")}
    <p>No hay puntos verificables: marca los puntos de referencia y escribe la altura real de cada uno.</p></div>`;
  return `<div class="doc">
  ${regCabecera("REGISTRO DE VERIFICACIÓN DE EQUIPO DE MEDIDA DE ALTURAS")}
  <h4>1 · Identificación</h4>
  <table>
    <tr><th>Localización</th><td>${regEsc(E.local||"—")}</td>
      <th>Fecha de verificación</th><td>${regEsc(regFechaEs(E.fechaVer))}</td></tr>
    ${regEquipo()}
    <tr><th>Distancia de observación</th><td>${fmt(V.d,2)} m</td>
      <th>Operario</th><td>${regEsc(E.operador||"—")}</td></tr>
    <tr><th>RESULTADO DE LA VERIFICACIÓN</th><td colspan="3" class="res">${
      V.veredicto==="APTO" ? regCaja(1,"APTO")+" &nbsp;&nbsp; "+regCaja(0,"NO APTO")
        : regCaja(0,"APTO")+" &nbsp;&nbsp; "+regCaja(1,V.veredicto)}</td></tr>
  </table>
  <h4>2 · Registros y cálculos</h4>
  <table>
    <tr><th>Patrón empleado</th><td>${regEsc(V.cfg.patTipo||"—")}</td>
      <th>Identificación del patrón</th><td>${regEsc(V.cfg.patIdent||"—")}</td></tr>
  </table>
  <table class="reg">
    <tr><th>Tramo de altura respecto a<br>la distancia de observación (%)</th>
      <th>Altura real<br>medida con el patrón (m)</th>
      <th>Altura indicada<br>por el equipo (m)</th><th>Error (%)</th>
      ${V.conU?"<th>U de la medida<br>k = 2 (%)</th>":""}<th>Resultado</th></tr>
    ${V.filas.map(f=>{
      const t = f.tramo ? V.tramos.find(x=>x.id===f.tramo) : null;
      return `<tr><td>${t ? fmt(t.pct[0],0)+"–"+fmt(t.pct[1],0)+" % ("
          +fmt(t.min,1)+" a "+fmt(t.max,1)+" m)" : "fuera de los tramos previstos"}</td>
        <td class="n">${fmt(f.real,2)}</td><td class="n">${fmt(f.med,2)}</td>
        <td class="n">${(f.err>=0?"+":"")+fmt(f.err,2)}</td>
        ${V.conU?`<td class="n">${f.uRel===null?"—":"± "+fmt(f.uRel,2)}</td>`:""}
        <td class="v">${f.fuera?"NO APTO":(f.dudoso?"NO CONCL.":"APTO")}</td></tr>`;}).join("")}
  </table>
  <p class="meta">La incertidumbre del patrón debe ser inferior al 1 % de la medida tomada con él; lo garantiza
  quien verifica al elegir el equipo.${V.conU?" La U de la medida es la del propio equipo de alturas, obtenida de "
  +"las constantes de su calibración —focal y su incertidumbre, centro óptico, desalineaciones— junto con la "
  +"distancia de observación y las inclinaciones de la toma.":""}</p>
  ${V.faltan&&V.faltan.length?`<p class="meta"><b>Tramos sin cubrir:</b> ${V.faltan.map(t=>
    fmt(t.pct[0],0)+"–"+fmt(t.pct[1],0)+" % ("+fmt(t.min,1)+" a "+fmt(t.max,1)+" m)").join(", ")}. El criterio
    pide cubrir ${V.nMin} de ${V.tramos.length}; se han cubierto ${V.cubiertos.length}. Un error de escala no
    se detecta si todos los puntos están a la misma altura, así que esta verificación alcanza solo al intervalo
    de alturas efectivamente comprobado.</p>`:""}

  <h4>3 · Criterio aplicado</h4>
  <table>
    <tr><th>Error máximo admisible</th><td>± ${fmt(V.ema,1)} %</td>
      <th>Procedencia</th><td>${regEsc(verifProcedencia(V.cfg))}</td></tr>
    <tr><th>Cómo se aplica</th><td colspan="3">${V.cfg.regla==="simple"
      ? "a cada punto por separado: su error no debe superar el error máximo admisible"
      : "a cada punto por separado; apto solo si su error más la U de la medida cabe en el límite"}</td></tr>
  </table>

  <h4>4 · Verificación de estado</h4>
  <table class="reg chk">
    <tr><th>Comprobación</th><th>Criterio</th><th>Resultado</th></tr>
    ${V.estado.filter(e=>e.ok!==null).map(e=>`<tr><td>${regEsc(e.titulo)}</td>
      <td>${regEsc(e.criterio||"—")}</td>
      <td class="v">${e.ok?"Apto":"No apto"}</td></tr>`).join("")}
  </table>
  ${V.estadoMal.length?`<p class="meta">${V.estadoMal.map(e=>regEsc(e.texto)).join("; ")}.</p>`:""}
  ${regObs()}
  ${regFirmas()}
  </div>`;
}

/* ------------------------------------- 3 · certificado de calibración */
/* ---------------------------- 3 · registro de calibración del objetivo

   NO SE LLAMA CERTIFICADO. Un certificado lo emite un laboratorio acreditado;
   esto lo emite quien calibra su propio equipo. Llamarlo certificado invita a
   archivarlo como si acreditara trazabilidad al patrón nacional, que no es el
   caso.

   Y SE SEPARAN DOS COSAS QUE NO SON LA MISMA. Las condiciones son cómo se hizo
   la calibración —a qué distancia, a qué altura, con el móvil cómo de inclinado
   y con cuántas marcas— y las fija quien calibra. Los valores obtenidos son lo
   que salió del ajuste. δ y δρ están en medio: se obtienen, pero POR DIFERENCIA
   contra una condición, así que se dan con la cadena entera a la vista —lectura
   del inclinómetro, ángulo del ajuste, diferencia— y no sueltos, que es como
   parecían un parámetro que alguien hubiera tecleado. */
function registroCalibHtml(p){
  p = p || perfil();
  const E = emiLee();
  if(!p) return `<div class="doc">${regCabecera("REGISTRO DE CALIBRACIÓN DE OBJETIVO")}
    <p>No hay perfil óptico seleccionado.</p></div>`;
  const D = p.datos, T2 = D && D.toma2;      // calibración ampliada: dos tomas
  const fIso = D && D.fecha ? String(D.fecha).slice(0,10) : "";
  const fecha = E.fechaCal || fIso;
  const g = (v,n,u) => isFinite(+v) ? fmt(+v,n)+(u||"") : "—";
  /* La cadena del ángulo: lo que leyó el inclinómetro al capturar, lo que
     resolvió el ajuste, y su diferencia. */
  const cad = (lect, ajus, dlt) =>
    (lect===null||lect===undefined?"—":fmt(+lect,2)+"°") + " → " +
    (isFinite(+ajus)?fmt(+ajus,2)+"°":"—") + " = " +
    (isFinite(+dlt)?(+dlt>=0?"+":"")+fmt(+dlt,3)+"°":"—");

  return `<div class="doc">
  ${regCabecera("REGISTRO DE CALIBRACIÓN DE OBJETIVO")}
  <h4>1 · Identificación</h4>
  <table>
    <tr><th>Equipo</th><td>${regEsc(E.aparato||"—")}</td>
      <th>Nº de serie</th><td>${regEsc(E.aparatoSerie||"—")}</td></tr>
    <tr><th>Objetivo</th><td>${regEsc(p.camaraId?nombreCamara(p.camaraId):"perfil de archivo")}</td>
      <th>Perfil</th><td>${regEsc(p.name)}</td></tr>
    <tr><th>Uso</th><td>${regEsc(p.uso||"—")}</td>
      <th>Fecha de la calibración</th><td>${fecha?regEsc(regFechaEs(fecha)):"no registrada"}</td></tr>
  </table>
  ${D?"":`<p class="meta"><b>Este perfil no conserva el registro del ajuste</b>, así que no puede documentarse
    su procedencia. Recalíbralo antes de usarlo como instrumento de verificación.</p>`}

  <h4>2 · Condiciones de la calibración</h4>
  <table>
    <tr><th>Referencia empleada</th><td colspan="3">marcas de altura conocida sobre una vertical, medidas con
      equipo de medición de longitud</td></tr>
    ${T2?"":`<tr><th>Distancia lente → superficie</th><td>${D?g(D.d,1," cm"):"—"}</td>
      <th>Altura de la lente con respecto a la marca de altura 0</th><td>${D?g(D.hCam,1," cm"):"—"}</td></tr>
    <tr><th>Lectura del inclinómetro, frontal</th><td>${(D&&D.sensor!==null&&D.sensor!==undefined)?g(D.sensor,2,"°"):"no tomada"}</td>
      <th>Lectura del inclinómetro, lateral</th><td>${(D&&D.sensorRoll!==null&&D.sensorRoll!==undefined)?g(D.sensorRoll,2,"°"):"no tomada"}</td></tr>
    <tr><th>Marcas empleadas</th><td>${(D&&D.puntos)?D.puntos.length:"—"}</td>
      <th>Resolución de imagen</th><td>${(p.w&&p.h)?p.w+"×"+p.h+" px":"—"}</td></tr>`}
    ${T2?`<tr><th>Tomas</th><td>dos, a inclinaciones distintas</td>
      <th>Resolución de imagen</th><td>${(p.w&&p.h)?p.w+"×"+p.h+" px":"—"}</td></tr>`:""}
  </table>
  ${T2?`<table class="reg">
    <tr><th>Toma</th><th>Distancia lente → superficie</th><th>Altura de la lente con respecto a la marca de altura 0</th>
      <th>Inclinómetro, frontal</th><th>Inclinómetro, lateral</th><th>Marcas</th></tr>
    ${[["Primera",D],["Inclinada",T2]].map(([n,t])=>`<tr><td>${n}</td><td class="n">${g(t.d,1," cm")}</td>
      <td class="n">${g(t.hCam,1," cm")}</td><td class="n">${g(t.sensor,2,"°")}</td>
      <td class="n">${t.sensorRoll===null||t.sensorRoll===undefined?"no tomada":g(t.sensorRoll,2,"°")}</td>
      <td class="n">${t.puntos.length}</td></tr>`).join("")}
  </table>`:""}

  <h4>3 · Valores obtenidos</h4>
  <table class="reg">
    <tr><th>Magnitud</th><th>Qué es</th><th>Valor</th></tr>
    <tr><td>Focal relativa, fRel</td>
      <td>distancia imagen dividida por la altura del fotograma; convierte filas de píxel en ángulos</td>
      <td class="n">${g(p.fRel,5)}</td></tr>
    <tr><td>Centro óptico relativo, y0Rel</td>
      <td>fila del fotograma donde el eje óptico corta la imagen, en fracción de su altura</td>
      <td class="n">${g(p.y0Rel,5)}</td></tr>
    <tr><td>Desalineación frontal, δ</td>
      <td>lo que el eje óptico se desvía de lo que marca el inclinómetro, por el montaje del sensor:
        lectura → ajuste = diferencia</td>
      <td class="n">${T2 ? "común a las dos tomas: "+regEsc(fmt(+p.delta,3)+"°")
        : regEsc(cad(D?D.sensor:null, D?D.phi:null, p.delta))}</td></tr>
    <tr><td>Desalineación lateral, δρ</td>
      <td>lo mismo en el giro lateral de la imagen</td>
      <td class="n">${regEsc(cad(D?D.sensorRoll:null, D?D.rho:null, p.deltaRoll))}</td></tr>
    <tr><td>Error del ajuste, rms</td>
      <td>cuánto se separan las marcas de donde el modelo dice que deberían estar; mide si el ajuste describe
        bien la óptica, no si la medida será exacta</td>
      <td class="n">${D?g(D.rms,2," px"):"—"}</td></tr>
    <tr><td>Incertidumbre asignada a la focal</td>
      <td>lo que se declara que puede valer de más o de menos la focal, y que entra en la incertidumbre de
        cada altura medida</td>
      <td class="n">${g(p.uF,2," %")}</td></tr>
  </table>
  <p class="meta"><b>Este registro establece las constantes ópticas del objetivo; no acredita por sí solo que el
  equipo mida correctamente.</b> Eso lo establece el registro de verificación de funcionamiento. Verificación
  interna: no es un certificado de calibración trazable al patrón nacional.</p>

  <h4>4 · Validez</h4>
  <table>
    <tr><th>Resolución</th><td colspan="3">la focal se guarda relativa a la altura del fotograma: un cambio de
      resolución que conserve la proporción no invalida la calibración; un cambio de campo de visión —otro zoom,
      otra lente— sí.</td></tr>
    <tr><th>Enfoque</th><td colspan="3">la focal obtenida es la distancia imagen y depende de dónde estuviera
      enfocado al capturar: calibrar cerca para medir lejos desplaza la escala, y esa diferencia no está
      recogida en la incertidumbre declarada.</td></tr>
    <tr><th>Vigencia</th><td colspan="3">la fija el plan de calibraciones de quien la usa. La calibración deja
      de representar al equipo si cambia el objetivo, el zoom o el aparato.</td></tr>
  </table>
  ${regObs()}
  ${regFirmas()}
  </div>`;
}

/* El nombre viejo sigue funcionando, pero lo que emite es el registro. */
const certificadoCalibHtml = registroCalibHtml;

/* ------------------------------------------------------------- emisión */
function uiEmisionV(){
  const E = emiLee();
  return `
  <div class="row"><label>Localización</label><input id="emLoc" value="${regEsc(E.local)}"
    placeholder="p. ej. campo de tiro de la fábrica"></div>
  <div class="row"><label>Fecha</label><input type="date" id="emFec" value="${regEsc(E.fechaVer||regHoy())}"></div>
  <div class="row"><label>Realizado por</label><input id="emOp" value="${regEsc(E.operador)}"
    placeholder="nombre del operario"></div>
  <div class="row"><label>Revisado y aprobado por</label><input id="emRev" value="${regEsc(E.revisor)}"
    placeholder="nombre o puesto; opcional"></div>
  <div class="row"><label>Fecha de revisión</label><input type="date" id="emFecR"
    value="${regEsc(E.fechaRev||E.fechaVer||regHoy())}"></div>
  <div class="row"><label>Referencia del formato</label><input id="emRef" value="${regEsc(E.formatoRef)}"
    placeholder="p. ej. F01.IV06.P06"></div>
  <div class="row"><label>Equipo (aparato)</label><input id="emApa" value="${regEsc(E.aparato)}"
    placeholder="marca y modelo del móvil"></div>
  <div class="row"><label>Nº de serie del equipo</label><input id="emApaS" value="${regEsc(E.aparatoSerie)}"
    placeholder="o código interno"></div>
  <div class="row"><label>Fecha de la calibración</label><input type="date" id="emFecC"
    value="${regEsc(E.fechaCal || ((perfil()&&perfil().datos&&perfil().datos.fecha)?String(perfil().datos.fecha).slice(0,10):""))}"></div>
  <div class="note nota" style="margin:2px 0 0">La fecha de calibración se propone con la del ajuste guardado.
  Cámbiala si el registro documenta una calibración hecha otro día.</div>
  <div class="row"><label>Logotipo</label>
    <label class="mini" style="flex:0 0 auto;padding:7px 10px;border:1px solid var(--line);border-radius:5px">
      ${E.logo?"Cambiar":"Cargar"}<input type="file" accept="image/*" id="emLogo" style="display:none"></label>
    ${E.logo?`<button class="mini" id="emLogoNo" style="flex:0 0 auto">quitar</button>
      <img src="${regEsc(E.logo)}" alt="logotipo" style="flex:0 0 auto;max-height:34px;max-width:110px;
      background:#fff;padding:3px;border-radius:4px">`:`<span class="u" style="width:auto">sin logotipo</span>`}</div>
  <div class="row"><label>Observaciones</label><input id="emObs" value="${regEsc(E.obs)}"
    placeholder="incidencias, condiciones del ensayo"></div>
  <div class="row"><label>Incertidumbre</label>
    <label style="flex:1 1 auto;display:flex;gap:8px;align-items:center">
      <input type="checkbox" id="emU"${E.incU?" checked":""} style="width:19px;height:19px;flex:0 0 auto">
      <span>Incluir la nota con el cálculo de la incertidumbre</span></label></div>`;
}

function ataEmisionV(){
  const on=(id,ev,fn)=>{ const x=document.querySelector("#"+id); if(x) x.addEventListener(ev,fn); };
  const campo=(id,k)=>on(id,"change",e=>{ const E=emiLee(); E[k]=e.target.value; emiGuarda(E); pinta(); });
  campo("emLoc","local"); campo("emFec","fechaVer"); campo("emOp","operador");
  campo("emRev","revisor"); campo("emFecR","fechaRev"); campo("emRef","formatoRef");
  campo("emObs","obs"); campo("emApa","aparato"); campo("emApaS","aparatoSerie");
  campo("emFecC","fechaCal");
  on("emU","change",e=>{ const E=emiLee(); E.incU=e.target.checked; emiGuarda(E); });
  on("emLogoNo","click",()=>{ const E=emiLee(); E.logo=""; emiGuarda(E); pinta(); });
  on("emLogo","change",e=>{
    const f=e.target.files&&e.target.files[0]; if(!f) return;
    const r=new FileReader();
    r.onload=()=>{ const E=emiLee(); E.logo=String(r.result||""); emiGuarda(E); pinta(); };
    r.readAsDataURL(f);
  });
}

/* Editor del criterio de verificación y del patrón. Va aparte del de emisión
   porque son cosas distintas: la emisión es quién firma, esto es con qué regla
   se juzga y con qué equipo se midió. Lo segundo cambia de cliente a cliente y
   tiene que constar en el registro. */
function uiCriterioV(){
  const C = verifCfg(), dir = C.modoEma==="directo";
  return `
  <div class="row"><label>Cómo se fija</label><select id="cvModo">
    <option value="tol"${dir?"":" selected"}>A partir de la tolerancia</option>
    <option value="directo"${dir?" selected":""}>Criterio particular</option></select></div>
  ${dir?`
  <div class="row"><label>Error máximo admisible</label>
    <input type="text" inputmode="decimal" id="cvEma" value="${regEsc(C.emaDir)}" placeholder="p. ej. 2"><span class="u">%</span></div>
  <div class="row"><label>Origen del criterio</label><input id="cvCrN" value="${regEsc(C.critNom)}"
    placeholder="opcional, p. ej. acordado con el cliente"></div>
  ${_vNum(C.emaDir)>0?"":`<div class="note nota" style="margin:2px 0 0">Sin un valor válido se aplica el de la
    tolerancia: ± ${fmt(verifEma(),2)} %.</div>`}`:`
  <div class="row"><label>Tolerancia del artículo</label>
    <input type="number" step="1" id="cvTol" value="${regEsc(C.tolRef)}"><span class="u">%</span></div>
  <div class="row"><label>De qué tolerancia</label><input id="cvTolN" value="${regEsc(C.tolRefNom)}"
    placeholder="p. ej. F4, categoría T"></div>
  <div class="row"><label>Dividida entre</label>
    <input type="number" step="1" id="cvDiv" value="${regEsc(C.div)}"></div>
  <div class="row"><label>Error máximo admisible</label>
    <input value="± ${fmt(verifEma(),2)} %" readonly style="opacity:.75"></div>`}
  <div class="row"><label>Tramos a cubrir</label>
    <input type="number" step="1" min="1" max="4" id="cvTrm" value="${regEsc(C.tramosMin)}">
    <span class="u">de 4</span></div>
  <div class="note nota" style="margin:2px 0 0">Los cuatro tramos existen para que un error de escala no pase
  inadvertido, y para eso lo que importa es el margen entre la altura más baja y la más alta. Exigir el de
  100–140 % obliga a tener una referencia por encima de la distancia de observación, y no siempre la hay; con
  tres quedan 20–100 %, una relación de 5:1. Los que falten constan igualmente en el registro.</div>
  <div class="row"><label>Recalibrar cada</label>
    <input type="number" step="1" id="cvPer" value="${regEsc(C.periodicidad)}"
      placeholder="vacío = no se juzga"><span class="u">meses</span></div>
  <div class="row"><label>Repetir la verificación cada</label>
    <input type="number" step="1" id="cvPerV" value="${regEsc(C.periodicidadVerif)}"
      placeholder="vacío = no se avisa"><span class="u">meses</span></div>`;
  /* SON DOS PLAZOS Y NO SE MEZCLAN. Uno es el de la calibración —el plan de
     calibraciones— y sale en el registro como «Antigüedad de la calibración».
     El otro es cada cuánto se repite la verificación, que el usuario pidió
     recomendar según el criterio del cliente y el uso del equipo: solo lo lee
     la lista de equipos, para avisar de que toca. Ninguna norma fija ninguno
     de los dos, así que vacíos informan y no juzgan. «Periodicidad del plan»
     a secas, al lado del otro, no decía de qué plan. */
  /* El patrón ya no se escribe aquí: va en el paso 2 de la pantalla de
     verificar, que es donde se usa. Aquí queda solo la regla con la que se
     juzga, que es otra cosa y se fija una vez por cliente. */
}

function ataCriterioV(){
  const on=(id,ev,fn)=>{ const x=document.querySelector("#"+id); if(x) x.addEventListener(ev,fn); };
  const campo=(id,k)=>on(id,"change",e=>{ const C=verifCfg(); C[k]=e.target.value; verifCfgGuarda(C); pinta(); });
  campo("cvTol","tolRef"); campo("cvTolN","tolRefNom"); campo("cvDiv","div");
  campo("cvModo","modoEma"); campo("cvEma","emaDir"); campo("cvCrN","critNom");
  campo("cvTrm","tramosMin");
  campo("cvPer","periodicidad");
  campo("cvPerV","periodicidadVerif");
}

/* Imprimir en ventana propia, no la página. Imprimir la página dependía de las
   reglas @media print y, en Chrome para Android, de dónde estuviera el
   desplazamiento: salía lo que se veía en vez del registro. Si el navegador
   bloquea la ventana, se avisa en vez de no hacer nada. */
function imprimeDoc(html, titulo){
  const w = window.open("", "_blank");
  if(!w){ alert("El navegador ha bloqueado la ventana de impresión. Permítela para este sitio."); return; }
  w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${regEsc(titulo||"Registro")}</title>
    <link rel="stylesheet" href="registro.css?v=${Date.now()}">
    </head><body>${html}</body></html>`);
  w.document.close();
  w.addEventListener("load", ()=>{ try{ w.focus(); w.print(); }catch(e){} });
}
