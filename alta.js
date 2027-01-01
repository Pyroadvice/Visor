/* alta.js — Asistente de alta de cámara, compartido por visor.html y basico.html

   POR QUÉ EXISTE. Dejar una cámara lista exigía recorrer tres pestañas sin que
   nada dijera en qué orden: Cámaras para detectar y añadir, Calibrar para
   capturar, marcar, ajustar y guardar, y el resultado aparecía en Perfiles, una
   cuarta pantalla donde no habías estado. Peor: la lista de cámaras ponía «sin
   calibrar» y la única acción de la fila era «borrar», así que decía lo que
   faltaba y no dejaba hacerlo. Aquí el alta es un solo recorrido que empieza en
   «no tengo nada» y termina en «esta cámara mide».

   QUÉ NO HACE. No calcula. El marcado y el ajuste siguen siendo los de
   `calib.js` y la pantalla de calibrar de cada página: el asistente los
   conduce, no los reimplementa. Duplicar el ajuste para el asistente sería
   tener dos calibraciones que pueden discrepar, que es justo lo que este
   proyecto evita teniendo un solo `modelo.js`.

   CONTRATO. La página que lo usa pone: `S`, `fmt()`, `camara()`,
   `perfilDeCamara()`, `nombreCamara()`, `abreCamara()`, `esVivo()`, `guarda()`,
   `pinta()`, y dos ganchos de navegación propios, porque las dos páginas se
   mueven distinto (`S.modo` en la completa, `S.vista`/`S.sub` en la reducida):

     altaIr(destino)   "paso"  → repinta donde esté el asistente
                       "calib" → lleva a la pantalla de calibrar
                       "medir" → lleva a medir
     altaCierraCam()   cierra la cámara si la página la tiene abierta

   Los pasos 3 y 4 ocurren en la pantalla de calibrar de la página, con
   `altaBanda()` encima diciendo dónde estás. `guardaCalib()` de cada página
   llama a `altaTrasGuardar()` cuando el asistente está en marcha.           */

/* Las dos páginas tienen vocabularios de estilo disjuntos: `nota` y `ver v-no`
   en la reducida, `note` y `verdict v-no` en la completa, y `res`/`kv` solo
   existen en la completa. Un archivo compartido que escriba el de una sale sin
   formato en la otra, que fue lo que pasó con la banda. Se emiten los dos
   nombres: cada página estiliza el que conoce e ignora el que no. */
const CL_NOTA = "nota note";
const CL_MAL  = "ver v-no verdict v-no";

const ALTA_PASOS = [
  "Elegir el objetivo",
  "Apuntar a la superficie de referencia",
  "Marcar las alturas",
  "Calibrar",
  "Lista para medir"
];

function altaEstado(){
  if(!S.alta) S.alta = {on:false, paso:1, devId:"", nombre:"", zoom:"", camaraId:""};
  return S.alta;
}
const altaEnMarcha = () => altaEstado().on;

/* AMPLIAR UNA CALIBRACIÓN (`S.alta.amp`): el mismo recorrido desde el paso 2,
   para añadir a una cámara ya calibrada una segunda toma con el móvil inclinado.
   Parte siempre de la calibración GUARDADA, así que abandonarlo a medias no
   pierde nada. La página que lo ofrece pone `ampliaCalib(camaraId)`, que
   prepara `S.calib.t1`, y `altaSuelta()`, que lo olvida; sin esos ganchos —la
   completa— no aparece. */
const altaAmplia = () => !!(altaEstado().on && altaEstado().amp);
const altaPuedeAmpliar = p => typeof ampliaCalib==="function" && !!p && (p.uso||"foto")==="vivo"
  && p.w>0 && !!(p.datos && p.datos.puntos && p.datos.puntos.length>=3) && inclCalib(p).length===1;
const altaOlvida = () => { if(typeof altaSuelta==="function") altaSuelta(); };

function altaEmpieza(){
  altaOlvida();
  S.alta = {on:true, paso:1, devId:"", nombre:"", zoom:"", camaraId:""};
  altaIr("paso");
}

/* Cancelar no borra la cámara ya creada: si el asistente murió en el paso 3,
   el objetivo con su nombre y su zoom sigue siendo trabajo hecho y se queda en
   la lista, marcado «sin calibrar», que es la verdad. Borrarlo por haber
   cancelado obligaría a teclearlo otra vez. */
function altaCancela(){
  const c = altaEstado().camaraId;
  altaPrevCierra();
  altaOlvida();
  S.alta = {on:false, paso:1, devId:"", nombre:"", zoom:"", camaraId:""};
  guarda();
  if(typeof altaCierraCam==="function") altaCierraCam();
  altaIr(c ? "camaras" : "camaras");
}

/* La banda de progreso. Sale en todos los pasos, incluidos los que ocurren en
   la pantalla de calibrar, porque si no, en mitad del marcado no hay forma de
   saber que estás dentro de un recorrido ni cuánto queda. */
function altaBanda(){
  const a = altaEstado(); if(!a.on) return "";
  const p = a.paso;
  if(a.amp && p<5){
    const P=["Inclinar y capturar","Marcar las alturas","Calibrar"], i=Math.max(0,p-2);
    return `<div class="${CL_NOTA}" style="border-left:3px solid var(--ac);padding-left:10px">
    <b>Ampliar la calibración · paso ${i+1} de ${P.length}: ${P[i]}</b>
    · <b>${nombreCamara(a.camaraId)}</b>
    <button class="mini" id="altaCan" style="float:right">Cancelar</button></div>`;
  }
  return `<div class="${CL_NOTA}" style="border-left:3px solid var(--ac);padding-left:10px">
    <b>Alta de cámara · paso ${p} de ${ALTA_PASOS.length}: ${ALTA_PASOS[p-1]}</b>
    ${a.camaraId?` · <b>${nombreCamara(a.camaraId)}</b>`:""}
    <br><span style="color:var(--dim)">${ALTA_PASOS.map((t,i)=>
      (i+1===p?"<b>"+(i+1)+"</b>":(i+1<p?"✓":(i+1)))).join(" — ")}</span>
    <button class="mini" id="altaCan" style="float:right">Cancelar</button></div>`;
}

/* ------------------------------------------------- paso 1: el objetivo */
/* VISTA PREVIA DEL PASO 1. El navegador nombra las lentes como quiere —«camera2
   0, facing back», «camera2 2»— y con eso no se sabe cuál es la gran angular y
   cuál el tele. Lo pidió el usuario: «al seleccionarla, que se vea la imagen
   que toma, si no, no se sabe qué cámara es». Así que al elegir en el
   desplegable se abre esa lente en un <video> propio del paso.

   Es un flujo aparte del de medir, y por eso se cierra siempre antes de que
   nadie abra otro: al pasar al paso 2, al cancelar, al salir del paso 1 y al
   principio de abreCamara() de cada página. Con dos flujos vivos Android
   devuelve NotReadableError y la cascada acaba en la frontal.

   DÓNDE SE VE. Si la página pone el gancho `altaVistaPrevia(devId)`, la lente
   se abre en el visor principal de arriba, el mismo de medir, y no en un vídeo
   aparte: lo pidió el usuario para la reducida. Además ese flujo es el que
   sigue abierto en el paso 2, así que no hay que cerrar y volver a abrir la
   lente entre «elegir» y «apuntar». Sin gancho —la completa— se usa el
   <video> propio del paso.

   El ZOOM se decide aquí, viéndolo. Antes era una casilla donde escribir un
   número sin saber si el objetivo lo admitía ni qué daba; ahora, si la pista
   declara `zoom` en sus capacidades, sale un deslizador con su rango que se
   aplica en directo, y si no lo declara se dice que esa lente va tal cual. */
let _altaPrev = null, _altaPrevCap = null, _altaPrevErr = "";
/* Cada apertura lleva su turno: si mientras abre se elige otra lente, se
   cancela o se sigue, la vieja no escribe su error ni repinta. Ese error ajeno
   es el «AbortError» que salió en un iPhone con la cámara ya funcionando. */
let _altaTurno = 0;
function altaPrevCierra(){
  _altaTurno++;
  /* Solo cierra el vídeo propio del paso. En la reducida la vista previa es el
     flujo de la página, que se queda abierto para el paso 2 (y que cierra la
     propia página al cancelar o al abrir otra lente). */
  if(_altaPrev){ try{ _altaPrev.getTracks().forEach(t=>t.stop()); }catch(e){}
    _altaPrev = null; _altaPrevCap = null; }
}
const altaPrevEnPagina = () => typeof altaVistaPrevia === "function";
function altaPrevPista(){
  if(altaPrevEnPagina()){
    const v = document.querySelector("#vid"), s = v && v.srcObject;
    return (s && s.getVideoTracks && esVivo()) ? s.getVideoTracks()[0] : null;
  }
  return _altaPrev ? _altaPrev.getVideoTracks()[0] : null;
}
async function altaPrevAbre(devId){
  altaPrevCierra(); _altaPrevErr = ""; _altaPrevCap = null;
  const turno = _altaTurno, vale = () => turno===_altaTurno;
  if(!devId){ if(altaPrevEnPagina() && typeof altaCierraCam==="function") altaCierraCam(); return true; }
  try{
    let t;
    if(altaPrevEnPagina()){
      t = await altaVistaPrevia(devId);
      if(!t || !vale()) return false;
    } else {
      const st = await navigator.mediaDevices.getUserMedia({video:{deviceId:{exact:devId}}});
      if(!vale()){ st.getTracks().forEach(p=>p.stop()); return false; }
      _altaPrev = st; t = st.getVideoTracks()[0];
    }
    const cap = t && t.getCapabilities ? t.getCapabilities() : {};
    _altaPrevCap = (cap && cap.zoom && cap.zoom.max > cap.zoom.min) ? cap.zoom : null;
    const a = altaEstado();
    if(_altaPrevCap){
      const z = a.zoom!=="" && a.zoom!=null ? +a.zoom : (t.getSettings().zoom || _altaPrevCap.min);
      a.zoom = String(Math.min(_altaPrevCap.max, Math.max(_altaPrevCap.min, z)));
      try{ await t.applyConstraints({advanced:[{zoom:+a.zoom}]}); }catch(e){}
    } else a.zoom = "";
    if(typeof S==="object" && altaPrevEnPagina()) S.zoomActual = a.zoom!=="" ? +a.zoom : null;
  }catch(e){
    if(!vale()) return false;
    altaPrevCierra();
    _altaPrevErr = (e&&e.message||"no se ha podido abrir")+(e&&e.name?" ["+e.name+"]":"");
  }
  return true;
}

function altaPaso1(){
  const a = altaEstado();
  let h = `<h2>Selección de Cámara</h2>`;
  if(!S.cams || !S.cams.length){
    h += `<div class="${CL_NOTA}">Hace falta el permiso de cámara para que el navegador dé los nombres de las lentes.
      Al pulsar, lo pedirá.</div>
      <div class="bt"><button class="p" id="altaDet">Detectar Cámaras del Dispositivo</button></div>`;
    return h;
  }
  h += `<div class="row ancha"><label>Selección de Cámara</label><select id="altaDev">
      <option value=""${a.devId?"":" selected"}>— selecciona cámara del dispositivo —</option>
      ${S.cams.map((d,i)=>`<option value="${d.deviceId}"${d.deviceId===a.devId?" selected":""}>${
        d.label||("cámara "+(i+1))}</option>`).join("")}
    </select></div>
    <div class="${CL_NOTA}" id="altaEsp" style="display:none">Abriendo la cámara…</div>`;
  if(a.devId){
    if(_altaPrevErr) h += `<div class="${CL_MAL}">No se ha podido abrir esta cámara: ${_altaPrevErr}</div>`;
    else if(altaPrevEnPagina()) h += `<div class="${CL_NOTA}">Lo que ves arriba es lo que toma esta cámara.</div>`;
    else h += `<video id="altaVid" autoplay playsinline muted
      style="display:block;width:100%;max-height:38vh;object-fit:contain;background:#000;border-radius:8px;margin:6px 0"></video>`;
    if(_altaPrevCap){
      const st = _altaPrevCap.step || 0.1;
      h += `<div class="row"><label>Zoom</label><input type="range" id="altaZoom" min="${_altaPrevCap.min}"
        max="${_altaPrevCap.max}" step="${st}" value="${a.zoom}" style="flex:1">
        <span class="u" id="altaZoomV">×${fmt(+a.zoom,1)}</span></div>
      <div class="${CL_NOTA}">Este zoom queda atado a la cámara: cambiarlo después invalida la calibración,
        porque cambia el campo de visión.</div>`;
    } else if(altaPrevPista()){
      h += `<div class="${CL_NOTA}">Esta cámara no deja cambiar el zoom desde el navegador: se usa tal cual.</div>`;
    }
  }
  h += `<div class="row"><label>Nombre</label><input type="text" id="altaNom" value="${a.nombre.replace(/"/g,"&quot;")}"
      placeholder="p. ej. S26+ principal ×1"></div>
    <div class="bt"><button class="p" id="altaN1">Siguiente</button></div>`;
  return h;
}

/* ------------------------------------------- paso 2: apuntar y capturar */
function altaPaso2(){
  const a = altaEstado();
  let h = a.amp ? `<h2>Inclina el móvil y captura</h2>
  <div class="${CL_NOTA}">Usa <b>las mismas marcas</b> y la misma altura 0 que en la primera toma. Inclina el móvil unos
    <b>20°</b> hacia arriba o hacia abajo: la insignia debe marcar una frontal que se aparte al menos ${DOS_MIN}° de los
    <b>${fmt(+((S.calib&&S.calib.t1)||{}).sensor,2)}°</b> de la primera. Tienen que verse al menos <b>tres marcas</b>,
    mejor cuatro o más; no hace falta que se vean todas.
    <br><br>Con el móvil ya inclinado, <b>vuelve a medir la distancia y la altura de la lente</b>: al inclinarlo, la lente
    se mueve unos centímetros.</div>` : `<h2>Apunta a la superficie de referencia y captura</h2>
  <div class="${CL_NOTA}">Hacen falta <b>marcas de altura conocida sobre una misma vertical</b>, bien repartidas: con
    menos de cuatro el ajuste no se sostiene. Pon el móvil <b>a plomo</b> —la insignia de arriba debe marcar cerca
    de 0,00° en las dos— y captura. Las lecturas del inclinómetro se guardan con la toma y de ahí salen δ y δρ.
    <br><br><b>Captura lo más lejos que te permitan las marcas.</b> El <b>f</b> que sale del ajuste no es la focal
    nominal: es la distancia imagen, y depende de dónde estuviera enfocado. Calibrar a 2,5 m para medir al
    infinito desplaza la escala un 0,24 % con una principal de 6 mm.</div>`;
  /* Si abrir falla, hay que decirlo AQUÍ. El aviso de error vive en la pantalla
     de medir, que en el asistente no se está pintando: sin esto, un permiso
     denegado o una lente ocupada se vivían como «le doy y no pasa nada». */
  if(S.liveErr) h += `<div class="${CL_MAL}">No se ha podido abrir: ${S.liveErr}</div>`;
  if(S.camDistinta) h += `<div class="${CL_MAL}">El navegador ha abierto una lente distinta de la guardada.
    Esa calibración no valdría para esta cámara.</div>`;
  if(!esVivo()){
    h += `<div class="bt"><button class="p" id="altaAbre">Abrir ${nombreCamara(a.camaraId)}</button></div>
      <div class="bt"><button id="altaV1">Atrás</button></div>`;
  } else {
    h += `<div class="${CL_NOTA}">En directo: <b>${S.src.w}×${S.src.h} px</b>${
      S.zoomActual?` · zoom ×${fmt(S.zoomActual,1)}`:""}. Si la imagen se ve negra, pulsa Atrás y vuelve a ${a.amp?"intentarlo":"elegir la cámara"}.</div>
      <div class="bt"><button class="p" id="altaCap">Capturar Imagen con Marcas de Calibración</button></div>
      <div class="bt"><button id="altaV1">Atrás</button></div>`;
    /* Aquí hubo un «Recargar Cámara» (cerrar y volver a abrir la misma lente).
       Lo quitó el usuario: con la vista previa del paso 1 la lente ya llega
       abierta, y para una imagen negra basta Atrás y volver a elegirla. */
  }
  return h;
}

/* --------------------------------------------------- paso 5: terminado */
function altaPaso5(){
  const a = altaEstado();
  const pf = a.camaraId ? perfilDeCamara(a.camaraId) : null;
  let h = `<h2>Lista para medir</h2>`;
  if(!pf) return h + `<div class="${CL_MAL}">No encuentro la calibración de esta cámara. Algo ha fallado al
    guardar: vuelve a calibrarla antes de medir con ella.</div>
    <div class="bt"><button class="p" id="altaFin">Terminar</button></div>`;
  h += `<div class="${CL_NOTA}"><b>${nombreCamara(a.camaraId)}</b> · perfil «${pf.name}»${
      inclCalib(pf).length===2?" · calibración ampliada, a "+inclCalib(pf).map(v=>fmt(v,1)+"°").join(" y "):""}<br>
      ${pf.w?pf.w+"×"+pf.h+" px":"sin tamaño"}${pf.datos?" · error del ajuste "+fmt(pf.datos.rms,2)+" px":""}</div>
    <div class="${CL_NOTA}">Queda seleccionada para medir en vivo. Si algún día cambias el zoom de este objetivo, o el
      navegador abre otra lente, la calibración deja de valer y hay que rehacerla: la propia pantalla avisa.</div>
    <div class="${CL_NOTA}"><b>Recomendado: verificarla</b> utilizando referencias <b>distintas</b> de las que se han
      utilizado en la calibración: con las mismas marcas sale bien por construcción, porque el ajuste se ha hecho
      para que encaje con ellas, y no comprobaría nada. Mejor otra pared/superficie u otra distancia; si no hay otra
      opción que usar las mismas, anótalo en las observaciones del registro.</div>
    <div class="bt"><button class="p" id="altaVerif">Verificar ahora</button>
      <button id="altaMedir">Medir con ella</button>
      <button id="altaFin">Volver a la lista</button></div>`;
  if(altaPuedeAmpliar(pf)) h += `<h2>Ampliar la calibración (opcional)</h2>
    <div class="${CL_NOTA}">Si el dispositivo se va a emplear con una inclinación frontal que se aparte más de
      <b>${INCL_AMPLIA}°</b> de la de esta calibración (${fmt(inclCalib(pf)[0],1)}°), se recomienda ampliarla con una toma
      inclinada. Sirve para detectar errores en la altura de la lente o en la distancia que con una sola toma no se ven.
      También puedes hacerlo más adelante, desde «⋯» en la lista de cámaras.</div>
    <div class="bt"><button id="altaAmp">Ampliar con una toma inclinada</button></div>`;
  /* VERIFICAR SE OFRECE, NO SE EXIGE. Lo decidió el usuario: es recomendada,
     y se repite cada cierto tiempo según el criterio del cliente. Y la
     condición de arriba no es un adorno: encadenar la verificación justo
     detrás del ajuste, en el mismo sitio, invita a verificar contra las mismas
     marcas, que es una comprobación circular con aspecto de APTO. */
  return h;
}

function altaUI(){
  const a = altaEstado();
  let h = altaBanda();
  if(a.paso!==1) altaPrevCierra();
  if(a.paso===1) h += altaPaso1();
  else if(a.paso===2) h += altaPaso2();
  else if(a.paso===5) h += altaPaso5();
  else h += `<div class="${CL_NOTA}">Sigue en la pantalla de calibrar.</div>
    <div class="bt"><button class="p" id="altaCalib">Ir a calibrar</button></div>`;
  return h;
}

/* Los pasos 3 y 4 los lleva la pantalla de calibrar, y quién decide en cuál de
   los dos estás es si ya hay ajuste hecho. Así la banda no miente aunque el
   operador vaya y venga. */
function altaSincPaso(){
  const a = altaEstado(); if(!a.on) return;
  if(a.paso===3 || a.paso===4) a.paso = (S.calib && S.calib.out && !S.calib.out.err) ? 4 : 3;
}

/* Llamada por guardaCalib() de cada página cuando el asistente está en marcha.
   El perfil ya está guardado y atado a la cámara; aquí solo se avanza y se deja
   esa cámara elegida, que es lo que el operador espera después de calibrarla. */
function altaTrasGuardar(){
  const a = altaEstado(); if(!a.on) return false;
  a.paso = 5;
  if(a.camaraId) S.camaraId = a.camaraId;
  guarda();
  altaIr("paso");
  return true;
}

function altaAta(){
  const el = id => document.querySelector("#"+id);
  const on = (id,ev,fn)=>{ const e=el(id); if(e) e.addEventListener(ev,fn); };
  const a = altaEstado();

  on("altaCan","click",()=>{ if(confirm(a.amp
    ? "¿Dejar la ampliación?\n\nLa calibración que ya tenía la cámara no cambia."
    : a.camaraId && perfilDeCamara(a.camaraId)
    ? "¿Dejar la calibración a medias?\n\nLa calibración que ya tenía la cámara no cambia."
    : "¿Dejar el alta a medias?\n\nLa cámara que hayas creado se queda en la lista, sin calibrar.")) altaCancela(); });

  on("altaDet","click",async()=>{
    try{ const st=await navigator.mediaDevices.getUserMedia({video:true}); st.getTracks().forEach(t=>t.stop()); }
    catch(e){}
    try{ S.cams=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==="videoinput"); }
    catch(e){ S.cams=[]; }
    if(!S.cams.length) alert("El navegador no ha dado ninguna cámara. Sin permiso de cámara no las enumera.");
    altaIr("paso");
  });

  /* La vista previa se engancha al <video> recién pintado: repintar el panel
     lo sustituye, pero el flujo sigue vivo en _altaPrev. */
  const vid = el("altaVid");
  if(vid && _altaPrev){ vid.srcObject = _altaPrev; const p = vid.play && vid.play(); if(p&&p.catch) p.catch(()=>{}); }
  on("altaDev","change",async e=>{
    a.devId = e.target.value; a.zoom = "";
    /* Abrir tarda y el visor está en negro: se dice, para que no parezca que no
       ha hecho nada y se elija otra. «Siguiente» espera, porque el zoom de esta
       lente no se sabe hasta que está abierta. */
    const b = el("altaN1"), n = el("altaEsp");
    if(a.devId && b) b.disabled = true;
    if(n) n.style.display = a.devId ? "" : "none";
    if(await altaPrevAbre(a.devId)) altaIr("paso");   // dentro del gesto: sin temporizador, por WebKit
  });
  on("altaNom","input",e=>{ a.nombre = e.target.value; });   /* que el repintado no se lo lleve */
  on("altaZoom","input",e=>{
    a.zoom = e.target.value;
    const v = el("altaZoomV"); if(v) v.textContent = "×"+fmt(+a.zoom,1);
    if(typeof S==="object" && altaPrevEnPagina()) S.zoomActual = +a.zoom;
    const t = altaPrevPista();
    if(t) t.applyConstraints({advanced:[{zoom:+a.zoom}]}).catch(()=>{});
  });

  on("altaN1","click",()=>{
    const nom=(el("altaNom").value||"").trim();
    if(!nom){ alert("Ponle un nombre: es lo que verás en el selector al medir."); return; }
    if(!el("altaDev").value){ alert("Elige una cámara en el desplegable."); return; }
    const z = _altaPrevCap ? String(a.zoom) : "";
    a.devId = el("altaDev").value;
    altaPrevCierra();
    a.nombre = nom;
    a.zoom = z;
    /* La cámara se crea aquí, no al final: a partir de ahora la captura y el
       ajuste tienen a qué atarse, y si el alta se interrumpe queda el objetivo
       hecho en vez de nada. */
    const c = {id:"cm"+Date.now(), nombre:nom, tipo:"disp", deviceId:a.devId, zoom:z===""?null:+z};
    S.camaras.push(c);
    a.camaraId = c.id;
    S.camaraId = c.id;
    a.paso = 2;
    guarda();
    altaIr("paso");
  });

  on("altaV1","click",()=>{
    /* Atrás desde el paso 2 deshace la cámara recién creada: todavía no se ha
       capturado nada con ella, así que no hay trabajo que perder y dejarla
       sembraría duplicados cada vez que alguien corrige el nombre. */
    /* …RECIÉN CREADA, no una que ya tenía calibración: recalibrando o ampliando,
       «Atrás» borraba la cámara de la lista. Ahí se vuelve a la lista sin más. */
    if(a.camaraId && perfilDeCamara(a.camaraId)){ altaCancela(); return; }
    if(a.camaraId){
      S.camaras = S.camaras.filter(q=>q.id!==a.camaraId);
      if(S.camaraId===a.camaraId) S.camaraId="";
      a.camaraId="";
    }
    /* Y se vuelve con el desplegable sin elegir y la lente cerrada. Es el
       remedio para una imagen negra o congelada, ahora que no hay botón de
       recargar: si la lente se quedara abierta y elegida, volver a escoger la
       misma opción no dispara ningún cambio y no habría forma de reabrirla. */
    a.devId = ""; a.zoom = "";
    altaPrevCierra();
    if(typeof altaCierraCam==="function") altaCierraCam();
    a.paso = 1; guarda(); altaIr("paso");
  });

  on("altaAbre","click",async()=>{ await abreCamara(a.camaraId); altaIr("paso"); });
  /* `capturaParaCalib()` la pone la página: es la misma que usa su botón de
     capturar, no una copia. Si cambia lo que se guarda con la toma —las
     lecturas del inclinómetro, el enfoque del instante— cambia para las dos
     vías a la vez. */
  on("altaCap","click",()=>{ if(typeof capturaParaCalib==="function") capturaParaCalib(); });
  on("altaCalib","click",()=>altaIr("calib"));
  on("altaMedir","click",()=>{ S.alta.on=false; guarda(); altaIr("medir"); });
  /* Mismo camino que el botón «verificar» de la lista: `verifEntra()` aplica
     el perfil y su objetivo, y se abre la lente dentro del gesto —sin
     temporizador, por WebKit—. */
  on("altaVerif","click",()=>{
    const pf = a.camaraId ? perfilDeCamara(a.camaraId) : null;
    S.alta.on=false; guarda();
    if(!pf || !verifEntra(pf.id)){ altaIr("medir"); return; }
    guarda(); altaIr("medir");
    const cid = verifCamDe(); if(cid) abreCamara(cid);
  });
  on("altaAmp","click",()=>ampliaCalib(a.camaraId));
  on("altaFin","click",()=>{ S.alta.on=false; guarda(); altaIr("camaras"); });
}
