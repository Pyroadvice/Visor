/* =====================================================================
   GRABACIÓN DEL ENSAYO — módulo opcional de la versión reducida.

   QUÉ HACE. Graba en vídeo lo que ve la cámara mientras se mide y lo guarda en
   el propio móvil; después se reproduce en la pantalla de medir con las marcas
   encima, se avanza fotograma a fotograma hasta el punto más alto y se mide
   ahí, como sobre cualquier imagen.

   POR QUÉ SE GRABA LIMPIO Y LAS MARCAS SE PONEN DESPUÉS. Grabar el lienzo con
   las líneas impresas parece más directo, pero deja el origen y las
   referencias fijados antes del disparo —si estaban un poco mal, el vídeo
   queda mal para siempre— y no se puede volver a medir sobre él. El vídeo de
   la cámara lo codifica el propio teléfono a calidad completa, y las marcas
   se ponen o se corrigen con calma sobre el fotograma que interese.

   LA INCLINACIÓN SE GRABA CON EL VÍDEO. Al medir sobre un fotograma, el
   ángulo que entra en el modelo es el que tenía el aparato en ESE instante,
   no el de ahora: se guardan muestras del inclinómetro con su tiempo
   (`muestras`, ~10 por segundo) y al mover la reproducción se interpola.
   Es lo mismo que hace `congela()` con la lectura de la toma, extendido en el
   tiempo. Con trípode apenas cambia; sin trípode es lo que salva la medida.

   NO CALCULA NADA, igual que `alta.js`: el dibujo de marcas, el modelo y el
   marcado son los de la página. Un módulo con su propio cálculo daría otra
   altura que la del botón de medir.

   SE ACTIVA POR PERMISO, ESTRICTO. Solo aparece si
   `window.PM_PERMISOS.grabacion === true`. En el taller lo pone
   `permisos-taller.js`; en Pyromanager, la licencia. Sin permiso explícito no
   se pinta nada, así que si este archivo llega a un sitio donde nadie rellenó
   el permiso, la función queda cerrada. Sin este archivo la página funciona
   exactamente igual que sin él: todos los ganchos son `typeof … === "function"`.

   DÓNDE SE GUARDA. Siempre dentro de la aplicación, en IndexedDB (`vpd-grab`):
   es lo que permite reabrirla y medir sobre ella. No pasa por ningún servidor.
   Se pide almacenamiento persistente para que el navegador no la borre por
   falta de espacio, pero no es un archivo que se vea en la galería.

   Además, si el navegador deja elegir carpeta (`showDirectoryPicker`, Chrome
   en Android y escritorio; Safari no), en Ajustes · Grabación se elige una y
   cada grabación se copia allí al pararla, con su archivo de datos. El acceso
   a la carpeta se guarda y se vuelve a pedir dentro de un gesto (al empezar a
   grabar o al pulsar «Guardar en la carpeta»), porque fuera de un gesto el
   navegador no deja preguntar. Donde no se puede elegir carpeta, «Descargar»
   deja los dos archivos donde el móvil deje las descargas.

   CÓMO VAN UNIDOS EL VÍDEO Y SUS DATOS. Dentro de la aplicación, en el mismo
   registro. Fuera, en dos archivos con el mismo nombre (`X.mp4` y `X.json`),
   porque meter los datos dentro del mp4 lo haría ilegible para otros
   reproductores o exigiría reescribir el contenedor. El nombre solo es la
   pista: lo que los ata de verdad es la **huella SHA-256 del vídeo** escrita
   en el JSON (`sha256`, `bytes`). Al abrir una grabación de fuera se elige el
   par —o se abre desde la carpeta, que lo encuentra por el nombre— y se
   comprueba la huella: si no coincide, se dice que esos datos no son de ese
   vídeo. El JSON lleva además **una copia de la calibración** con la que se
   grabó (`perfilDatos`), para poder medirla en un móvil que no la tenga.

   CAPTURAS. Lo mismo para una imagen: tras «Capturar Instantánea», «Guardar
   captura» guarda el fotograma a resolución completa (JPEG) con un registro
   igual que el de un vídeo —`clase:"captura"`, una sola muestra de
   inclinación en t = 0, cámara, copia de la calibración, distancia, marcas y
   huella— en el mismo almacén y con la misma salida a carpeta o descarga
   (`X.jpg` y `X.json`). Se abre en otro equipo igual que una grabación y la
   inclinación que entra en el modelo es la de la toma. Sale del mismo directo
   que se calibró, así que el encuadre es el de la calibración, cosa que no
   garantiza una foto hecha con la aplicación de cámara del móvil. Guardar otra
   vez la misma captura actualiza su registro (las marcas), no la duplica.

   CONTRATO con la página (basico.html):
     S, $, guarda(), pinta(), encaja(), esVivo(), cierraCamara(), cierraVideo(),
     abreVideoURL(url, extra, luego), tiltLeido(), rollLeido(), camara(id),
     perfil(), perfilDeCamara(id), fmt(x,n), selloVersion()
   y llama a estos ganchos, todos opcionales:
     grabUIVivo()    botón de grabar, con cámara en vivo
     grabUILista()   acceso a las grabaciones, en la pantalla sin fuente
     grabUIAjustes() la pestaña Ajustes · Grabación
     grabUIFuente()  datos de la grabación que se está reproduciendo
     grabFS()        botón de grabar en la barra de pantalla completa
     grabAlterna()   empezar o parar (lo llama esa barra)
     grabAta()       ata los botones tras cada pintado
     grabParaSiGraba()  la llama cierraCamara() antes de parar la cámara
   ===================================================================== */

const GRAB_DB = "vpd-grab", GRAB_ST = "grabaciones", GRAB_AJ = "ajustes", GRAB_CFG = "vpd.grab";
/* mp4 primero: es lo que abre cualquier aparato y lo que se puede avanzar
   fotograma a fotograma con precisión. El webm que graba Chrome no lleva
   índice de búsqueda ni duración, y moverse por él es lento e impreciso. */
const GRAB_TIPOS = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
/* Calidad = caudal del codificador. Alta es la de la cámara; baja ocupa una
   cuarta parte y para ver el ápice suele bastar, pero empasta los detalles
   finos de las marcas de referencia lejanas. */
const GRAB_CALIDAD = {alta:{bps:8e6, txt:"Alta · unos 60 MB por minuto"},
                      media:{bps:4e6, txt:"Media · unos 30 MB por minuto"},
                      baja:{bps:2e6, txt:"Baja · unos 15 MB por minuto"}};
const GRAB_MUESTRA_MS = 100;     // inclinómetro cada 0,1 s

let _gRec = null;   // {rec, trozos, t0, muestras, meta, timer, reloj}
let _gDir = null;   // carpeta de destino elegida (FileSystemDirectoryHandle), si la hay

function grabCfg(){
  let c = {}; try{ c = JSON.parse(localStorage.getItem(GRAB_CFG)||"{}")||{}; }catch(e){}
  return Object.assign({calidad:"alta", auto:true}, c);
}
function grabCfgPon(k, v){ const c = grabCfg(); c[k] = v; try{ localStorage.setItem(GRAB_CFG, JSON.stringify(c)); }catch(e){} }
const grabPuedeCarpeta = () => typeof window.showDirectoryPicker === "function";

const grabPermitida = () => !!(window.PM_PERMISOS && window.PM_PERMISOS.grabacion === true);
const grabSoportada = () => typeof MediaRecorder !== "undefined" && typeof indexedDB !== "undefined";
const grabando = () => !!_gRec;

/* ------------------------------------------------------------ almacén */
function _gDB(){
  return new Promise((ok, mal)=>{
    const r = indexedDB.open(GRAB_DB, 2);
    r.onupgradeneeded = () => {
      const db = r.result;
      if(!db.objectStoreNames.contains(GRAB_ST)) db.createObjectStore(GRAB_ST, {keyPath:"id"});
      if(!db.objectStoreNames.contains(GRAB_AJ)) db.createObjectStore(GRAB_AJ);
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => mal(r.error);
  });
}
async function _gTx(modo, fn, almacen){
  const db = await _gDB();
  return new Promise((ok, mal)=>{
    const tx = db.transaction(almacen||GRAB_ST, modo), st = tx.objectStore(almacen||GRAB_ST);
    let res; const q = fn(st);
    if(q) q.onsuccess = () => { res = q.result; };
    tx.oncomplete = () => { db.close(); ok(res); };
    tx.onerror = () => { db.close(); mal(tx.error); };
  });
}
const grabGuardaReg = r  => _gTx("readwrite", st => st.put(r));
const grabLee       = id => _gTx("readonly",  st => st.get(id));
const grabBorraReg  = id => _gTx("readwrite", st => st.delete(id));

/* ------------------------------------------------------------ carpeta */
async function grabCarpetaCarga(){
  if(!grabPuedeCarpeta()) return;
  try{ _gDir = (await _gTx("readonly", st => st.get("carpeta"), GRAB_AJ)) || null; }catch(e){ _gDir = null; }
}
async function grabCarpetaElige(){
  try{
    const d = await window.showDirectoryPicker({id:"vpd-grab", mode:"readwrite"});
    _gDir = d;
    try{ await _gTx("readwrite", st => st.put(d, "carpeta"), GRAB_AJ); }catch(e){}
    S.grabErr = "";
  }catch(e){
    if(e && e.name!=="AbortError") S.grabErr = "no se ha podido elegir la carpeta ["+(e.name||e)+"]";
  }
  pinta();
}
async function grabCarpetaQuita(){
  _gDir = null;
  try{ await _gTx("readwrite", st => st.delete("carpeta"), GRAB_AJ); }catch(e){}
  pinta();
}
/* Permiso de escritura. Pedirlo solo es posible dentro de un gesto, así que
   `pide` va a true únicamente desde un clic. */
async function _gCarpetaPermiso(pide){
  if(!_gDir) return false;
  try{
    const o = {mode:"readwrite"};
    if(_gDir.queryPermission && await _gDir.queryPermission(o)==="granted") return true;
    if(pide && _gDir.requestPermission) return (await _gDir.requestPermission(o))==="granted";
    return !_gDir.queryPermission;
  }catch(e){ return false; }
}
async function _gEscribe(dir, nombre, blob){
  const fh = await dir.getFileHandle(nombre, {create:true});
  const w = await fh.createWritable(); await w.write(blob); await w.close();
}
/* Copia una grabación a la carpeta: vídeo y datos, con el mismo nombre. */
async function grabCopiaCarpeta(id, pide, preguntaNombre){
  if(!_gDir) return false;
  if(!(await _gCarpetaPermiso(pide))){
    S.grabErr = "no se ha copiado a la carpeta «"+_gDir.name+"» porque falta el permiso; sigue guardada en la aplicación. "
      +"Para copiarla, «Guardar en la carpeta» en Ajustes · Capturas";
    return false;
  }
  const r = await grabLee(id).catch(()=>null); if(!r) return false;
  if(preguntaNombre) r.meta.nombre = _gPideNombre(r.meta, "del archivo en la carpeta «"+_gDir.name+"»");
  const n = _gNombres(r.meta);
  r.meta.archivo = n.video;
  try{
    /* No se pisa un archivo que ya esté sin preguntar. */
    let existe = false;
    try{ await _gDir.getFileHandle(n.video); existe = true; }catch(e){}
    if(existe && !confirm("Ya hay un «"+n.video+"» en la carpeta. ¿Sustituirlo?")){
      S.grabErr = "no se ha copiado: ya había un archivo con ese nombre"; return false;
    }
    await _gEscribe(_gDir, n.video, r.video);
    await _gEscribe(_gDir, n.datos, new Blob([_gDatosJSON(r.meta)], {type:"application/json"}));
    r.meta.copia = {carpeta:_gDir.name, fecha:new Date().toISOString(), video:n.video};
    await grabGuardaReg(r);
    return true;
  }catch(e){
    S.grabErr = "no se ha podido copiar a la carpeta ["+(e&&e.name||e)+"]: sigue guardada en la aplicación";
    return false;
  }
}
/* Nombre sugerido: hora local, que es la que lee quien abre la carpeta. */
const esCaptura = m => !!(m && m.clase==="captura");
function _gSugerido(m){
  const d = new Date(m.fecha), z = n => String(n).padStart(2,"0");
  return (esCaptura(m)?"captura_":"ensayo_")+d.getFullYear()+"-"+z(d.getMonth()+1)+"-"+z(d.getDate())+"_"+z(d.getHours())+"-"+z(d.getMinutes())+"-"+z(d.getSeconds());
}
/* Lo que escribe el usuario se limpia hasta quedar en letras, cifras,
   espacios y `. _ -`: el resto rompe nombres en alguna nube o sistema. */
const _gLimpia = t => String(t||"").replace(/\.(mp4|webm|jpe?g|png|json)$/i,"").replace(/[^\p{L}\p{N} ._-]/gu,"").trim().slice(0,80);
function _gNombres(m){
  const base = _gLimpia(m.nombre) || _gSugerido(m);
  const ext = esCaptura(m) ? (/png/.test(m.tipo)?"png":"jpg") : (/mp4/.test(m.tipo)?"mp4":"webm");
  return {base, video: base+"."+ext, datos: base+".json"};
}
/* Pide el nombre siempre con uno sugerido. Cancelar no anula el guardado:
   se queda el sugerido, porque la grabación ya está hecha y perderla por un
   «cancelar» sería peor que un nombre que no gusta. */
function _gPideNombre(m, para){
  const sug = _gNombres(m).base;
  let r = null;
  try{ r = prompt("Nombre "+para+" (sin extensión):", sug); }catch(e){}
  const n = _gLimpia(r);
  return n || sug;
}
async function _gHuella(blob){
  try{
    const h = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
    return [...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,"0")).join("");
  }catch(e){ return ""; }
}
/* Lo que se escribe en el .json: los datos sin las marcas internas de la
   aplicación (dónde se copió), que no son de la grabación. */
const _gDatosJSON = m => { const o = Object.assign({}, m); delete o.copia; return JSON.stringify(o, null, 1); };
/* La lista se pinta sin los vídeos: solo los datos, para no cargar cientos de
   megas en memoria cada vez que se repinta la pantalla. */
async function grabRefrescaLista(){
  try{
    const todos = await _gTx("readonly", st => st.getAll());
    S.grabLista = (todos||[]).map(r=>r.meta).sort((a,b)=>b.fecha.localeCompare(a.fecha));
  }catch(e){ S.grabLista = []; S.grabErr = "no se pueden leer las grabaciones guardadas ("+(e&&e.name||e)+")"; }
}

/* ------------------------------------------------------------ grabar */
function _gTipo(){
  for(const t of GRAB_TIPOS){ try{ if(MediaRecorder.isTypeSupported(t)) return t; }catch(e){} }
  return "";
}
function grabEmpieza(){
  if(_gRec || !esVivo() || !grabPermitida() || !grabSoportada()) return;
  const st = S.src.el.srcObject; if(!st) return;
  const tipo = _gTipo();
  let rec;
  const bps = (GRAB_CALIDAD[grabCfg().calidad]||GRAB_CALIDAD.alta).bps;
  try{ rec = new MediaRecorder(st, tipo ? {mimeType:tipo, videoBitsPerSecond:bps} : {videoBitsPerSecond:bps}); }
  catch(e){ S.grabErr = "este navegador no puede grabar la cámara ["+(e&&e.name||e)+"]"; pinta(); return; }
  const tr = st.getVideoTracks()[0], set = tr && tr.getSettings ? tr.getSettings() : {};
  const c = camara(S.camaraId), p = perfil();
  const g = _gRec = {rec, trozos:[], t0:null, muestras:[],
    meta:{ id: "g"+Date.now().toString(36), fecha: new Date().toISOString(),
           tipo: rec.mimeType || tipo || "video/webm", w: S.src.w, h: S.src.h,
           fps: set.frameRate || null,
           camaraId: S.camaraId || "", camara: c ? c.nombre : "",
           perfilId: p ? p.id : "", perfil: p ? p.name : "",
           d: S.med.d, dModo: S.med.dModo || "horiz",
           version: typeof selloVersion==="function" ? selloVersion() : "" }};
  rec.ondataavailable = e => { if(e.data && e.data.size) g.trozos.push(e.data); };
  rec.onstart = () => { g.t0 = performance.now(); _gMuestra(); };
  rec.onstop = () => _gTermina(g);
  rec.onerror = e => { S.grabErr = "la grabación se ha interrumpido ["+(e.error&&e.error.name||"error")+"]"; };
  g.timer = setInterval(_gMuestra, GRAB_MUESTRA_MS);
  g.reloj = setInterval(_gReloj, 500);
  S.grabErr = ""; S.grabHecha = null;
  /* Trozos de un segundo: si el navegador se cierra a mitad, lo grabado hasta
     ahí ya está en memoria y no en un único bloque que se pierde entero. */
  rec.start(1000);
  /* El permiso de la carpeta se pide ahora, que hay gesto: al parar ya no lo
     habría si la grabación se cierra sola, y se perdería la copia. */
  if(_gDir && grabCfg().auto) _gCarpetaPermiso(true);
  if(navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(()=>{});
  pinta();
}
function _gMuestra(){
  const g = _gRec; if(!g || g.t0===null || !esVivo()) return;
  const t = tiltLeido(), r = rollLeido();
  g.muestras.push([+((performance.now()-g.t0)/1000).toFixed(3),
                   t===null?null:+t.toFixed(3), r===null?null:+r.toFixed(3)]);
}
function _gReloj(){
  const g = _gRec; if(!g || g.t0===null) return;
  const s = (performance.now()-g.t0)/1000, txt = "■ Parar · "+_gDur(s);
  document.querySelectorAll("[data-grab-reloj]").forEach(el=>{ el.textContent = el.dataset.grabReloj==="fs" ? "■ "+_gDur(s) : txt; });
}
const _gDur = s => Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");

function grabPara(){
  const g = _gRec; if(!g) return;
  _gMuestra();
  g.meta.dur = g.t0===null ? 0 : +((performance.now()-g.t0)/1000).toFixed(3);
  clearInterval(g.timer); clearInterval(g.reloj);
  try{ if(g.rec.state!=="inactive") g.rec.stop(); else _gTermina(g); }catch(e){ _gTermina(g); }
}
/* La llama cierraCamara() ANTES de parar las pistas: parar la pista con la
   grabación en marcha deja el último trozo sin cerrar. */
function grabParaSiGraba(){ if(_gRec) grabPara(); }

async function _gTermina(g){
  if(g.hecha) return; g.hecha = true;
  if(_gRec===g) _gRec = null;
  const blob = new Blob(g.trozos, {type:g.meta.tipo.split(";")[0]});
  if(!blob.size){ S.grabErr = "la grabación ha salido vacía"; pinta(); return; }
  /* Las marcas que hubiera al parar se guardan con la grabación: son de esta
     misma imagen —misma lente, misma resolución, mismo encuadre si había
     trípode— y así al reproducirla no hay que volver a ponerlas. */
  g.meta.marcas = JSON.parse(JSON.stringify(S.marks));
  g.meta.muestras = g.muestras;
  g.meta.bytes = blob.size;
  g.meta.sha256 = await _gHuella(blob);
  /* Copia de la calibración con la que se grabó: en otro móvil, o aquí
     después de recalibrar, es la única forma de saber qué constantes valían. */
  const p = S.perfiles.find(q=>q.id===g.meta.perfilId);
  if(p) g.meta.perfilDatos = JSON.parse(JSON.stringify(p));
  g.meta.nombre = _gPideNombre(g.meta, "de la grabación");
  g.meta.archivo = _gNombres(g.meta).video;
  try{
    await grabGuardaReg({id:g.meta.id, meta:g.meta, video:blob});
    S.grabHecha = g.meta;
    if(_gDir && grabCfg().auto && await grabCopiaCarpeta(g.meta.id, false)){
      const r = await grabLee(g.meta.id).catch(()=>null); if(r) S.grabHecha = r.meta;
    }
  }catch(e){
    S.grabErr = "no se ha podido guardar la grabación en el móvil ("+(e&&e.name||e)+"): puede faltar espacio";
    S.grabHecha = null;
  }
  await grabRefrescaLista();
  pinta();
}
function grabAlterna(){ grabando() ? grabPara() : grabEmpieza(); }

/* ------------------------------------------------------------ capturas */
/* ¿Hay en pantalla un fotograma que se pueda guardar como captura? El que
   deja «Capturar Instantánea» (imagen sin origen de archivo) o uno congelado
   de una grabación propia. Una foto cargada de fuera no: sus datos no los
   tomó esta aplicación. */
const capturaGuardable = () => !!(S.src && S.src.kind==="img"
  && (!S.src.origen || (S.src.origen==="grabacion" && S.src.rec)));
async function grabCapturaGuarda(){
  if(!capturaGuardable() || !grabPermitida() || !grabSoportada()) return;
  const o = S.src, rec = o.rec && !esCaptura(o.rec) ? o.rec : null;
  let blob;
  try{
    const k = document.createElement("canvas"); k.width = o.w; k.height = o.h;
    k.getContext("2d").drawImage(o.el, 0, 0);
    blob = await new Promise((ok,ko)=>k.toBlob(b=>b?ok(b):ko(new Error("toBlob")), "image/jpeg", 0.95));
  }catch(e){ S.grabErr = "no se ha podido sacar la imagen ["+(e&&e.name||e)+"]"; pinta(); return; }
  const num = v => (v===""||v===null||v===undefined||!isFinite(+v)) ? null : +(+v).toFixed(3);
  /* La inclinación que se guarda es la que entra en el cálculo de este
     fotograma: la de la toma, o la del instante de la grabación. */
  const camId = rec ? rec.camaraId : (o.cam!==undefined ? o.cam : S.camaraId);
  const c = camara(camId), p = perfil();
  const previo = o.capId ? await grabLee(o.capId).catch(()=>null) : null;
  const m = previo ? previo.meta : {
    id: "c"+Date.now().toString(36), clase:"captura",
    fecha: o.fecha || new Date().toISOString(),
    camaraId: camId || "", camara: c ? c.nombre : (rec ? rec.camara : "") };
  if(!previo && rec) m.de = {grabacion: rec.nombre || rec.id || "", t: +(o.t||0).toFixed(3)};
  Object.assign(m, { tipo: "image/jpeg", w: o.w, h: o.h, dur: 0,
    perfilId: p ? p.id : "", perfil: p ? p.name : "",
    d: S.med.d, dModo: S.med.dModo || "horiz",
    muestras: [[0, num(S.med.phiManual), num(S.med.rollManual)]],
    marcas: JSON.parse(JSON.stringify(S.marks)),
    bytes: blob.size, sha256: await _gHuella(blob),
    version: typeof selloVersion==="function" ? selloVersion() : "" });
  if(p) m.perfilDatos = JSON.parse(JSON.stringify(p)); else delete m.perfilDatos;
  if(!previo) m.nombre = _gPideNombre(m, "de la captura");
  m.archivo = _gNombres(m).video;
  /* Una copia anterior en la carpeta ya no corresponde a estos datos. */
  delete m.copia;
  try{
    await grabGuardaReg({id:m.id, meta:m, video:blob});
    o.capId = m.id; S.grabErr = "";
    S.capHecha = m;
    if(_gDir && grabCfg().auto && await grabCopiaCarpeta(m.id, true)){
      const r = await grabLee(m.id).catch(()=>null); if(r) S.capHecha = r.meta;
    }
  }catch(e){ S.grabErr = "no se ha podido guardar la captura en el móvil ("+(e&&e.name||e)+")"; }
  await grabRefrescaLista();
  pinta();
}

/* ------------------------------------------------------------ reproducir */
async function grabAbre(id){
  grabParaSiGraba();
  let r;
  try{ r = await grabLee(id); }catch(e){ r = null; }
  if(!r){ S.grabErr = "esa grabación ya no está en el móvil"; await grabRefrescaLista(); pinta(); return; }
  _gAbreBlob(r.video, Object.assign({}, r.meta, {_deApp:true}));
}
/* Abre un vídeo con sus datos, venga de la aplicación o de fuera. */
function _gAbreBlob(video, m, aviso){
  grabParaSiGraba();
  cierraCamara(); cierraVideo();
  const rec = Object.assign({}, m, {aviso:aviso||""});
  const sigue = () => {
    /* La calibración con la que se grabó. Por orden: la misma, si sigue en
       este móvil; la actual de esa cámara, si se recalibró (se avisa); y si
       la cámara no es de este móvil, la copia que viaja en los datos, que se
       añade como cámara ajena para que se vea y se pueda borrar. */
    S.camaraId = m.camaraId || S.camaraId;
    const pr = S.perfiles.find(q=>q.id===m.perfilId);
    const pc = camara(m.camaraId) ? perfilDeCamara(m.camaraId) : null;
    if(pr) S.perfilId = pr.id;
    else if(pc) S.perfilId = pc.id;
    else if(m.perfilDatos){
      const q = Object.assign(JSON.parse(JSON.stringify(m.perfilDatos)), {camaraId:""});
      if(!S.perfiles.some(x=>x.id===q.id)) S.perfiles.push(q);
      S.perfilId = q.id;
      S.src.rec.calibDeDatos = true;
    } else S.perfilId = "";
    /* La distancia y su modo son de la toma, igual que las marcas: en otro
       equipo, o aquí con otra distancia puesta, se mediría con la que no es.
       Si estaba mal, se corrige en Medir como siempre. */
    if(m.d!==undefined && m.d!==null && m.d!==""){ S.med.d = m.d; S.med.dModo = m.dModo || "horiz"; }
    if(m.marcas){
      S.marks = JSON.parse(JSON.stringify(m.marcas));
      if(!S.marks.puntos) S.marks.puntos = [];
    }
    S.sel = -1;
    grabAplicaTilt();
    S.vista = "medir";
    encaja(); guarda(); pinta();
  };
  const url = URL.createObjectURL(video);
  if(esCaptura(m)){
    const img = new Image();
    img.onload = () => {
      S.src = {kind:"img", el:img, w:img.naturalWidth, h:img.naturalHeight, origen:"grabacion", rec, t:0};
      /* Abierta desde la aplicación, guardarla otra vez actualiza ese mismo
         registro; abierta de fuera, crearía uno nuevo. */
      if(m._deApp) S.src.capId = m.id;
      sigue();
    };
    img.onerror = () => { S.grabErr = "no se ha podido abrir la imagen de la captura"; pinta(); };
    img.src = url;
  } else abreVideoURL(url, {origen:"grabacion", dur:m.dur, rec}, sigue);
}

/* ------------------------------------------------------------ abrir de fuera */
/* Elige vídeo y datos a la vez. Se emparejan por nombre; con uno solo se dice
   qué falta. La huella decide si los datos son de ese vídeo. */
async function grabImporta(files){
  const L = [...(files||[])];
  const vid = L.find(f=>/^(video|image)\//.test(f.type) || /\.(mp4|webm|mov|jpe?g|png)$/i.test(f.name));
  const js  = L.find(f=>/json/.test(f.type) || /\.json$/i.test(f.name));
  if(!vid){ S.grabErr = js ? "falta el vídeo o la imagen: elígelo a la vez que su archivo .json" : "elige el vídeo o la imagen y su archivo .json"; pinta(); return; }
  if(!js){
    S.grabErr = "falta el archivo de datos («"+vid.name.replace(/\.[^.]+$/,"")+".json»). Sin él no hay inclinación ni"
      +" calibración: si solo quieres verlo, ábrelo con «Foto» o «Vídeo» en Medir, como un archivo de otra cámara.";
    pinta(); return;
  }
  let m; try{ m = JSON.parse(await js.text()); }catch(e){ S.grabErr = "ese .json no se puede leer"; pinta(); return; }
  await _gAbrePar(vid, m);
}
async function _gAbrePar(vid, m){
  if(!m || !m.fecha || !Array.isArray(m.muestras)){ S.grabErr = "ese .json no son datos de una grabación ni de una captura de esta aplicación"; pinta(); return; }
  if(esCaptura(m) !== /^image\/|\.(jpe?g|png)$/i.test(vid.type+" "+vid.name)){
    S.grabErr = esCaptura(m) ? "ese .json es de una captura y lo que has elegido es un vídeo"
                             : "ese .json es de una grabación de vídeo y lo que has elegido es una imagen";
    pinta(); return; }
  let aviso = "";
  if(m.sha256){
    const h = await _gHuella(vid);
    if(h && h!==m.sha256) aviso = esCaptura(m)
      ? "Estos datos NO son de esta imagen: su huella no coincide con la que guardan. La inclinación y las marcas pueden ser de otra captura."
      : "Estos datos NO son de este vídeo: la huella del vídeo no coincide con la que guardan. "
      +"Las inclinaciones y las marcas pueden ser de otra grabación.";
  } else aviso = "Estos datos no llevan la huella del archivo: no se puede comprobar que sean suyos.";
  S.grabErr = "";
  _gAbreBlob(vid, m, aviso);
}
/* Lo que hay en la carpeta elegida: vídeos con su .json al lado. */
async function grabListaCarpeta(){
  if(!_gDir) return;
  if(!(await _gCarpetaPermiso(true))){ S.grabErr = "no hay permiso para leer la carpeta"; pinta(); return; }
  const v = {}, j = {};
  try{
    for await (const [n, h] of _gDir.entries()){
      if(h.kind!=="file") continue;
      const b = n.replace(/\.[^.]+$/,"");
      if(/\.(mp4|webm|mov|jpe?g|png)$/i.test(n)) v[b] = n; else if(/\.json$/i.test(n)) j[b] = n;
    }
  }catch(e){ S.grabErr = "no se puede leer la carpeta ["+(e&&e.name||e)+"]"; pinta(); return; }
  S.grabCarpeta = Object.keys(v).sort().reverse().map(b=>({base:b, video:v[b], datos:j[b]||""}));
  pinta();
}
async function grabAbreDeCarpeta(base){
  const e = (S.grabCarpeta||[]).find(x=>x.base===base); if(!e) return;
  try{
    const vid = await (await _gDir.getFileHandle(e.video)).getFile();
    if(!e.datos){ S.grabErr = "«"+e.video+"» no tiene su .json al lado: ábrelo con «Foto» o «Vídeo» en Medir si solo quieres verlo"; pinta(); return; }
    const m = JSON.parse(await (await (await _gDir.getFileHandle(e.datos)).getFile()).text());
    await _gAbrePar(vid, m);
  }catch(x){ S.grabErr = "no se ha podido abrir ["+(x&&x.name||x)+"]"; pinta(); }
}

/* Inclinación interpolada en el instante que se ve. Escribe la lectura de la
   toma (`phiManual`, `rollManual`), que es lo que `tiltLeido()` devuelve con
   cualquier fuente que no sea en vivo: el resto del cálculo no sabe que viene
   de un vídeo. */
function grabAplicaTilt(){
  if(!(S.src && S.src.origen==="grabacion" && S.src.rec)) return;
  /* Un fotograma ya congelado guarda su instante en `S.src.t`: los eventos
     que suelta el vídeo al cerrarse no deben moverle la inclinación. */
  const M = S.src.rec.muestras || [];
  const t = S.src.kind==="video" ? (S.src.el.currentTime||0) : (S.src.t||0);
  const v = (k) => {
    const L = M.filter(x=>x[k]!==null); if(!L.length) return "";
    if(t<=L[0][0]) return L[0][k];
    for(let i=1;i<L.length;i++) if(L[i][0]>=t){
      const a=L[i-1], b=L[i], f=(t-a[0])/((b[0]-a[0])||1);
      return +(a[k]+(b[k]-a[k])*f).toFixed(2);
    }
    return L[L.length-1][k];
  };
  S.med.phiManual = v(1); S.med.rollManual = v(2);
}

async function grabBorra(id){
  const m = (S.grabLista||[]).find(x=>x.id===id);
  if(!confirm("¿Borrar del móvil la "+(esCaptura(m)?"captura":"grabación")+(m?" del "+_gFecha(m.fecha):"")+"? No se puede deshacer."
    +" Si quieres conservarla, descárgala antes.")) return;
  try{ await grabBorraReg(id); }catch(e){}
  if(S.grabHecha && S.grabHecha.id===id) S.grabHecha = null;
  if(S.capHecha && S.capHecha.id===id) S.capHecha = null;
  if(S.src && S.src.capId===id) delete S.src.capId;
  await grabRefrescaLista(); pinta();
}
/* Se descargan dos archivos: el vídeo y sus datos. Los datos llevan la
   inclinación a lo largo de la grabación, la cámara, la calibración y las
   marcas: sin ellos el vídeo se puede ver, pero no medir igual. */
async function grabDescarga(id){
  const r = await grabLee(id).catch(()=>null); if(!r) return;
  r.meta.nombre = _gPideNombre(r.meta, "de los archivos que se descargan");
  r.meta.archivo = _gNombres(r.meta).video;
  try{ await grabGuardaReg(r); }catch(e){}
  const n = _gNombres(r.meta);
  const baja = (blob, nombre) => { const a=document.createElement("a");
    a.href=URL.createObjectURL(blob); a.download=nombre; document.body.appendChild(a); a.click();
    setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 4000); };
  baja(r.video, n.video);
  baja(new Blob([_gDatosJSON(r.meta)], {type:"application/json"}), n.datos);
  await grabRefrescaLista(); pinta();
}

/* ------------------------------------------------------------ pantalla */
const _gFecha = iso => { const d=new Date(iso), z=n=>String(n).padStart(2,"0");
  return z(d.getDate())+"/"+z(d.getMonth()+1)+"/"+d.getFullYear()+" "+z(d.getHours())+":"+z(d.getMinutes()); };
const _gMB = b => (b/1048576).toFixed(b<1048576*10?1:0).replace(".",",")+" MB";
const _gEsc = s => String(s==null?"":s).replace(/[&<>"]/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

function grabUIVivo(){
  if(!grabPermitida()) return "";
  if(!grabSoportada()) return `<div class="nota">Este navegador no puede grabar vídeo de la cámara.</div>`;
  let h = `<div class="bt">${grabando()
    ? `<button id="gRec" data-grab-reloj="1" style="background:#da3633;border-color:#da3633;color:#fff">■ Parar · 0:00</button>`
    : `<button id="gRec" style="border-color:#da3633;color:#ff7b72">● Grabar ensayo</button>`}</div>`;
  if(grabando()) h += `<div class="nota">Grabando. Mantén el móvil quieto, mejor en trípode: las marcas se
    ponen después sobre la imagen y solo valen si el encuadre no se ha movido.</div>`;
  else if(S.grabHecha) h += `<div class="nota">Grabación guardada en la aplicación: ${_gDur(S.grabHecha.dur||0)},
    ${_gMB(S.grabHecha.bytes||0)}${S.grabHecha.copia?`, y copiada a la carpeta «${_gEsc(S.grabHecha.copia.carpeta)}»`:""}.
    Están todas en Ajustes · Capturas.</div><div class="bt"><button class="p" id="gVerUlt">Ver y marcar la grabación</button></div>`;
  if(S.grabErr) h += `<div class="ver v-no">${_gEsc(S.grabErr)}</div>`;
  return h;
}

/* Sin fuente, un acceso y no la lista: la lista vive en Ajustes · Grabación,
   junto a dónde se guarda. Dos listas de lo mismo en dos sitios es lo que se
   quitó con Cámaras y Perfiles. */
function grabUILista(){
  if(!grabPermitida() || !grabSoportada()) return "";
  if(S.grabLista===undefined){ S.grabLista=null; grabRefrescaLista().then(()=>{ if(!S.src) pinta(); }); return ""; }
  const n = (S.grabLista||[]).length;
  /* Siempre, aunque no haya ninguna dentro: desde ahí también se abren las
     guardadas fuera. */
  return `<div class="bt" style="margin-top:14px"><button id="gIrLista">Capturas guardadas${n?" ("+n+")":""}</button></div>`;
}

function grabUIAjustes(){
  if(!grabPermitida()) return "";
  if(!grabSoportada()) return `<div class="nota">Este navegador no puede grabar vídeo de la cámara.</div>`;
  if(S.grabLista===undefined){ S.grabLista=null; grabRefrescaLista().then(()=>pinta()); }
  if(S.grabEspacio===undefined && navigator.storage && navigator.storage.estimate){
    S.grabEspacio=null; navigator.storage.estimate().then(e=>{ S.grabEspacio=e; pinta(); }).catch(()=>{});
  }
  const c = grabCfg(), L = S.grabLista || [];
  let h = "";
  if(S.grabErr) h += `<div class="ver v-no">${_gEsc(S.grabErr)}</div>`;

  h += `<h2>Dónde se guardan</h2>
  <div class="nota">Las grabaciones de vídeo y las capturas guardadas quedan <b>dentro de la aplicación</b>, en este
  móvil: no salen en la galería ni pasan por ningún servidor. Es lo que permite volver a abrirlas y medir sobre ellas.${S.grabEspacio&&S.grabEspacio.usage!=null
    ? ` Ocupado por la aplicación: ${_gMB(S.grabEspacio.usage)}.`:""}</div>`;

  if(grabPuedeCarpeta()){
    h += `<div class="row"><label>Carpeta de destino</label><b style="flex:1">${_gDir?_gEsc(_gDir.name):"ninguna"}</b></div>
    <div class="bt"><button id="gCarp">${_gDir?"Cambiar carpeta":"Elegir carpeta"}</button>${
      _gDir?`<button id="gCarpQ">No usar carpeta</button>`:""}</div>`;
    if(_gDir) h += `<div class="row"><label><input type="checkbox" id="gAuto"${c.auto?" checked":""}>
      Copiar a la carpeta cada grabación al pararla y cada captura al guardarla</label></div>`;
    h += `<div class="nota">La copia lleva el vídeo o la imagen y un archivo de datos con el mismo nombre
      (inclinación, cámara, calibración y marcas). Si la carpeta es de Drive o Dropbox sincronizada en el móvil, llega a la nube
      sola.</div>`;
  }else{
    h += `<div class="nota">Este navegador no deja elegir una carpeta. Para sacarlas, «Descargar» deja el
      vídeo o la imagen y su archivo de datos donde el móvil guarde las descargas.</div>`;
  }

  h += `<div class="row"><label>Calidad del vídeo</label><select id="gCal">${Object.entries(GRAB_CALIDAD).map(([k,v])=>
    `<option value="${k}"${c.calidad===k?" selected":""}>${v.txt}</option>`).join("")}</select></div>`;

  h += `<h2>Guardadas en la aplicación</h2>`;
  if(!L.length) h += `<div class="nota">Todavía no hay ninguna. Desde Medir, con la cámara abierta: «Grabar ensayo»
    para un vídeo, o «Capturar Instantánea» y después «Guardar captura» para una imagen.</div>`;
  h += L.map(m=>`<div class="row" style="flex-wrap:wrap;gap:6px">
    <div style="flex:1 1 100%;font-size:13px">${m.nombre?"<b>"+_gEsc(m.nombre)+"</b><br>":""}${
      esCaptura(m)?"Imagen":"Vídeo "+_gDur(m.dur||0)} · ${_gFecha(m.fecha)} · ${_gMB(m.bytes||0)}${
      m.camara?" · "+_gEsc(m.camara):""}${m.copia?` · <span style="color:var(--ok)">copiada a «${_gEsc(m.copia.carpeta)}»</span>`:""}</div>
    <button class="mini p" data-g-ver="${m.id}">Ver y marcar</button>
    ${_gDir?`<button class="mini" data-g-carp="${m.id}">Guardar en la carpeta</button>`:""}
    <button class="mini" data-g-baja="${m.id}">Descargar</button>
    <button class="mini" data-g-borra="${m.id}">Borrar</button></div>`).join("");
  if(L.length) h += `<div class="nota">Borrar la quita de la aplicación. Las copias que ya estén en la carpeta o en
    descargas no se tocan.</div>`;

  h += `<h2>Abrir una guardada fuera</h2>
  <div class="nota">Cada grabación o captura sale en dos archivos con el mismo nombre: el vídeo o la imagen y su
  <b>.json</b>, que lleva la inclinación de la toma, la calibración, las marcas y la huella del archivo. Para medir
  sobre ella hacen falta los dos: la huella comprueba que los datos son suyos. No los mandes como foto o vídeo
  por aplicaciones de mensajería, que los recomprimen: mándalos como documento, por correo o por una carpeta
  compartida.</div>
  <input type="file" id="gImp" multiple accept="video/*,image/jpeg,image/png,.mp4,.webm,.jpg,.jpeg,.png,.json,application/json" style="display:none">
  <div class="bt"><button id="gImpB">Elegir archivo y su .json</button>${
    _gDir?`<button id="gVerCarp">Ver la carpeta «${_gEsc(_gDir.name)}»</button>`:""}</div>`;
  if(S.grabCarpeta){
    if(!S.grabCarpeta.length) h += `<div class="nota">No hay vídeos ni imágenes en la carpeta.</div>`;
    h += S.grabCarpeta.map(e=>`<div class="row" style="gap:6px"><div style="flex:1;font-size:13px">${_gEsc(e.video)}${
      e.datos?"":` · <span style="color:var(--warn)">sin .json</span>`}</div>
      <button class="mini p" data-g-abre="${_gEsc(e.base)}"${e.datos?"":" disabled"}>Abrir</button></div>`).join("");
  }
  return h;
}

/* El botón de guardar la imagen congelada. Fuera de grabUIFuente() porque
   también sale con una instantánea del directo, que no es una grabación. */
function _gUICaptura(){
  if(!grabPermitida() || !grabSoportada() || !capturaGuardable()) return "";
  const ya = !!S.src.capId;
  let h = `<div class="bt"><button id="gCapG">${ya?"Guardar captura (actualizar marcas)":"Guardar captura"}</button></div>`;
  if(S.capHecha && S.capHecha.id===S.src.capId) h += `<div class="nota">Captura guardada con la inclinación de la toma,
    la calibración y las marcas que hay ahora${S.capHecha.copia?`, y copiada a la carpeta «${_gEsc(S.capHecha.copia.carpeta)}»`:""}.
    Está en Ajustes · Capturas.</div>`;
  else if(!ya) h += `<div class="nota">Guarda esta imagen con la inclinación de la toma y la calibración, para volver a
    medirla después o en otro equipo.</div>`;
  return h;
}
function grabUIFuente(){
  if(!(S.src && S.src.origen==="grabacion" && S.src.rec)){
    return _gUICaptura() + (S.grabErr && capturaGuardable() && grabPermitida() ? `<div class="ver v-no">${_gEsc(S.grabErr)}</div>` : "");
  }
  const m = S.src.rec, p = perfil();
  let h = esCaptura(m)
    ? `<div class="nota">${m.nombre?"<b>"+_gEsc(m.nombre)+"</b> · ":""}Captura del ${_gFecha(m.fecha)}${m.camara?" · "+_gEsc(m.camara):""}. La inclinación
    que se usa es la que tenía el móvil al tomarla.</div>`
    : `<div class="nota">${m.nombre?"<b>"+_gEsc(m.nombre)+"</b> · ":""}Grabación del ${_gFecha(m.fecha)}${m.camara?" · "+_gEsc(m.camara):""}. La inclinación
    que se usa es la que tenía el móvil en el fotograma que ves.</div>`;
  if(m.aviso) h += `<div class="ver v-no">${_gEsc(m.aviso)}</div>`;
  if(m.calibDeDatos) h += `<div class="nota">La cámara que la tomó no es de este móvil: se mide con la calibración que
    venía en sus datos (${_gEsc(m.perfil||"")}), añadida a Ajustes · Cámaras.</div>`;
  else if(m.perfilId && (!p || p.id!==m.perfilId))
    h += `<div class="ver v-no">La calibración con la que se grabó ya no existe (la cámara se ha recalibrado
      después): se mide con ${p?"la actual de la cámara":"ninguna"}.</div>`;
  if(S.src.kind==="img") h += _gUICaptura();
  if(S.grabErr) h += `<div class="ver v-no">${_gEsc(S.grabErr)}</div>`;
  if(m.tipo && /webm/.test(m.tipo) && S.src.kind==="video")
    h += `<div class="nota">Este navegador graba en WebM, donde moverse fotograma a fotograma puede ser lento
      o impreciso.</div>`;
  return h;
}

function grabFS(){
  if(!grabPermitida() || !grabSoportada() || !esVivo()) return "";
  return grabando()
    ? `<button data-fs="grab" data-grab-reloj="fs" style="background:#da3633;border-color:#da3633;color:#fff">■ 0:00</button>`
    : `<button data-fs="grab" style="border-color:#da3633;color:#ff7b72">● Rec</button>`;
}

function grabAta(){
  const on=(id,ev,fn)=>{ const el=$("#"+id); if(el) el.addEventListener(ev,fn); };
  on("gRec","click",grabAlterna);
  on("gVerUlt","click",()=>{ if(S.grabHecha) grabAbre(S.grabHecha.id); });
  on("gCapG","click",grabCapturaGuarda);
  document.querySelectorAll("[data-g-ver]").forEach(el=>el.addEventListener("click",()=>grabAbre(el.dataset.gVer)));
  document.querySelectorAll("[data-g-baja]").forEach(el=>el.addEventListener("click",()=>grabDescarga(el.dataset.gBaja)));
  document.querySelectorAll("[data-g-borra]").forEach(el=>el.addEventListener("click",()=>grabBorra(el.dataset.gBorra)));
  document.querySelectorAll("[data-g-carp]").forEach(el=>el.addEventListener("click",async()=>{
    S.grabErr=""; await grabCopiaCarpeta(el.dataset.gCarp, true, true); await grabRefrescaLista(); pinta(); }));
  on("gIrLista","click",()=>{ S.vista="ajustes"; S.sub="grabacion"; guarda(); pinta(); });
  on("gCarp","click",grabCarpetaElige);
  on("gCarpQ","click",grabCarpetaQuita);
  on("gAuto","change",e=>grabCfgPon("auto", e.target.checked));
  on("gCal","change",e=>grabCfgPon("calidad", e.target.value));
  on("gImpB","click",()=>{ const i=$("#gImp"); if(i) i.click(); });
  on("gImp","change",e=>{ grabImporta(e.target.files); e.target.value=""; });
  on("gVerCarp","click",grabListaCarpeta);
  document.querySelectorAll("[data-g-abre]").forEach(el=>el.addEventListener("click",()=>grabAbreDeCarpeta(el.dataset.gAbre)));
  /* La inclinación sigue a la reproducción. Se ata una vez al elemento de
     vídeo de la página, que es siempre el mismo. */
  const v = $("#vfile");
  if(v && !v._grabAtado){
    v._grabAtado = true;
    ["timeupdate","seeked"].forEach(ev=>v.addEventListener(ev, grabAplicaTilt));
  }
  if(grabando()) _gReloj();
}

/* La carpeta elegida en otra sesión se recupera al cargar. */
grabCarpetaCarga().then(()=>{ try{ if(typeof S!=="undefined" && S.vista==="ajustes") pinta(); }catch(e){} });
