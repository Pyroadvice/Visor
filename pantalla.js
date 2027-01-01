/* ====================================================================
   PANTALLA COMPLETA · compartida por visor.html y basico.html

   En campo la observación se hace mirando, no leyendo paneles: con el
   lienzo ocupando toda la pantalla se ve el efecto mucho mejor, y a
   oscuras la diferencia es grande. Pero una vista sin controles no
   sirve para medir, así que en pantalla completa se superponen los tres
   que hacen falta y nada más: elegir marca, fijarla, y salir. El nivel
   sigue visible, porque es lo que hay que vigilar antes de disparar.

   Contrato con la página: debe ofrecer dimensiona() o mide() para
   recalcular el lienzo, dibuja() y pinta(). Se llaman al entrar y al
   salir porque el tamaño del lienzo cambia en ambos sentidos.
   ==================================================================== */

let FS_EL = null;

/* PANTALLA COMPLETA PROPIA, PARA IPHONE. Safari en iPhone solo deja poner a
   pantalla completa un vídeo suyo, no un elemento de la página, y el botón
   contestaba con un aviso que no llevaba a ninguna parte. Donde no se puede, la
   vista se amplía dentro de la página hasta ocupar toda la ventana
   (`.fsprop`), con la misma barra y los mismos botones. En la aplicación
   instalada eso es la pantalla entera; en una pestaña de Safari quedan sus
   barras, que son del navegador. Se sale con ✕. */
let FS_PROPIA = null;
const fsNativa = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
const fsActivo = () => fsNativa() || !!FS_PROPIA;
function fsPropia(el){
  if(FS_PROPIA) FS_PROPIA.classList.remove("fsprop");
  FS_PROPIA = el || null;
  if(el) el.classList.add("fsprop");
  setTimeout(fsRedibuja,0);
}

function fsRedibuja(){
  if (typeof dimensiona === "function") dimensiona();
  else if (typeof mide === "function") { mide(); if (typeof encaja==="function" && S.src) encaja(); }
  if (typeof dibuja === "function") dibuja();
  if (typeof pinta === "function") pinta();
}

async function fsEntra(el){
  FS_EL = el;
  try{
    if (el.requestFullscreen) await el.requestFullscreen({navigationUI:"hide"});
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    else throw new Error("sin pantalla completa");
    /* El giro de pantalla se bloquea solo si el navegador lo permite; no
       es imprescindible y no se avisa si falla. */
    try{ await screen.orientation?.lock?.("portrait"); }catch(e){}
  }catch(e){ if(!fsNativa()) fsPropia(el); }
}
function fsSale(){
  if (FS_PROPIA){ FS_EL = null; fsPropia(null); return; }
  try{ screen.orientation?.unlock?.(); }catch(e){}
  if (document.exitFullscreen) document.exitFullscreen().catch(()=>{});
  else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
}
function fsAlterna(el){ fsActivo() ? fsSale() : fsEntra(el); }

/* Un cambio de estado puede venir del botón o del gesto del sistema, así
   que el redibujado cuelga del evento y no de quien lo provocó. */
/* Sube la barra mientras el navegador enseña su aviso de pantalla completa, y
   la devuelve a su sitio. El aviso sale al entrar y vuelve a salir al girar el
   aparato, así que se engancha a las dos cosas. Si el navegador no lo enseña
   —en escritorio no sale—, lo único que pasa es que la barra está cuatro
   segundos un poco más arriba. */
let FS_AVISO = 0;
function fsApartaAviso(){
  if(!fsNativa()) return;   /* la propia no tiene aviso del navegador */
  const b = document.querySelector(".fsbar"); if(!b) return;
  b.classList.add("aparta");
  clearTimeout(FS_AVISO);
  FS_AVISO = setTimeout(()=>b.classList.remove("aparta"), 4500);
}

["fullscreenchange","webkitfullscreenchange"].forEach(ev=>
  document.addEventListener(ev, ()=>{
    if(!fsActivo()){ FS_EL=null; clearTimeout(FS_AVISO);
      document.querySelector(".fsbar")?.classList.remove("aparta"); }
    else fsApartaAviso();
    setTimeout(fsRedibuja,60); }));
window.addEventListener("orientationchange", ()=>setTimeout(fsApartaAviso,120));

/* Estilos de la superposición. Se inyectan desde aquí para que las dos
   páginas no tengan que llevar una copia que se les quede desfasada. */
(function(){
  const css = document.createElement("style");
  const BARRA = `display:flex;position:absolute;left:0;right:0;bottom:0;gap:8px;
    padding:10px 12px calc(10px + env(safe-area-inset-bottom));
    background:linear-gradient(transparent,rgba(13,17,23,.88) 38%);align-items:flex-end;flex-wrap:wrap;
    transition:transform .2s ease`;
  css.textContent = `
  .fsbar{display:none}
  :fullscreen .fsbar, :-webkit-full-screen .fsbar{${BARRA}}
  /* La propia va en reglas aparte: si un navegador no conoce «:fullscreen»,
     descarta la regla entera con todo lo que la acompañe. */
  .fsprop{position:fixed!important;inset:0;z-index:1000;background:#000}
  .fsprop .fsbar{${BARRA}}
  .fsprop .fsnum{display:block;top:calc(8px + env(safe-area-inset-top))}
  .fsprop #nivel{top:calc(8px + env(safe-area-inset-top))}
  .fsprop #bFS{display:none}
  .fsnum:empty{display:none!important}
  /* EL AVISO DE PANTALLA COMPLETA DEL NAVEGADOR TAPA LOS BOTONES. Chrome para
     Android pinta abajo, encima de la página, «para salir de la pantalla
     completa, arrastra desde arriba…», y cae justo sobre esta barra: el
     operador ve los botones medio tapados y no sabe si puede pulsarlos. Es
     interfaz del navegador y no se puede quitar ni mover desde la página; lo
     que sí se puede es apartarse. Se sube la barra mientras el aviso está en
     pantalla y se devuelve a su sitio cuando se va, que es a los pocos
     segundos: dejarla subida siempre costaría ese trozo de visor para
     siempre, por un cartel que dura cuatro segundos. */
  :fullscreen .fsbar.aparta, :-webkit-full-screen .fsbar.aparta{
    transform:translateY(-104px)}
  .fsbar button{flex:1;min-width:76px;background:rgba(33,38,45,.92);color:#e6edf3;
    border:1px solid #30363d;border-radius:9px;padding:13px 8px;font:600 15px inherit}
  .fsbar button.p{background:#4493f8;border-color:#4493f8;color:#fff}
  .fsbar button.g{background:#3fb950;border-color:#3fb950;color:#06250f}
  /* Naranja: el botón de capturar, que va el primero de la barra. No lo usa
     ningún otro botón, así que no compite con el azul de «marca elegida» ni
     con el verde de «fijar». */
  .fsbar button.n{background:#db6d28;border-color:#db6d28;color:#fff}
  .fsbar button.x{flex:0 0 auto;min-width:54px}
  .fsnum{position:absolute;right:8px;top:8px;background:rgba(13,17,23,.82);border:1px solid #30363d;
    border-radius:8px;padding:6px 10px;font:600 13px ui-monospace,monospace;color:#e6edf3;
    max-width:62%;text-align:right;display:none}
  :fullscreen .fsnum, :-webkit-full-screen .fsnum{display:block}
  `;
  document.head.appendChild(css);
})();

/* ------------------------------------------------ mantener la pantalla viva

   PARA QUÉ. Midiendo en vivo se mira por la pantalla sin tocarla, a veces un
   minuto largo esperando el disparo. Con el apagado automático del móvil en 15
   o 30 segundos, la pantalla se apaga justo mientras se observa, y en una
   observación directa eso no es una molestia: es perder el ensayo.

   CÓMO. Screen Wake Lock. Pide al sistema que no apague ni atenúe la pantalla
   mientras la página está visible. Exige HTTPS, que es como se sirve esto.

   CUÁNDO. Solo con una fuente en vivo abierta. Mantenerlo siempre gastaría
   batería mientras alguien lee el bloque técnico, que no es lo que hace falta.

   LO QUE HAY QUE SABER PARA NO ROMPERLO:
   - El navegador SUELTA el bloqueo solo al ocultarse la página, así que hay que
     volver a pedirlo al regresar. De ahí el `visibilitychange`.
   - El navegador puede negarlo, por ejemplo con poca batería. No es un error
     del que haya que quejarse: se anota y la pantalla se comporta como siempre.
   - En iOS, de la 16.4 a la 18.3, no surte efecto dentro de una aplicación
     instalada en la pantalla de inicio (fallo de WebKit 254545); desde la 18.4
     sí. Por eso `despiertaEstado()` distingue «no se pudo» de «no existe»: lo
     que se le puede decir al operador es que suba el tiempo de apagado del
     móvil, y eso solo tiene sentido si sabemos que aquí no vamos a poder. */
let _despLock = null, _despQuiere = false, _despFallo = "", _despPide0 = false;

const despiertaHay = () => typeof navigator!=="undefined" && "wakeLock" in navigator;

async function _despPide(){
  if(!_despQuiere || _despLock || !despiertaHay()) return;
  if(document.visibilityState !== "visible") return;
  /* PEDIRLO TARDA, Y MIENTRAS TANTO NO SE SABE NADA. `request()` devuelve una
     promesa y la página se pinta justo después de llamar aquí, así que en ese
     primer pintado `_despLock` todavía es null: sin esta marca, la pantalla
     declaraba «no se ha podido» mientras el navegador aún estaba
     concediéndolo, y como nada repinta al resolverse, el aviso falso se
     quedaba puesto. Lo vio el usuario en un S26+ donde sí funcionaba. */
  _despPide0 = true;
  try{
    _despLock = await navigator.wakeLock.request("screen");
    _despFallo = "";
    _despLock.addEventListener("release", ()=>{ _despLock = null; });
  }catch(e){
    _despLock = null;
    _despFallo = (e && e.name==="NotAllowedError")
      ? "el navegador no lo permite ahora mismo (suele ser por batería baja)"
      : ((e && e.message) || "no se ha podido");
  }
  _despPide0 = false;
}

/* Pedir que la pantalla no se apague. Idempotente: llamarlo dos veces no
   duplica nada. */
function despiertaPide(){ _despQuiere = true; _despPide(); }

/* Devolverla a su comportamiento normal. */
function despiertaSuelta(){
  _despQuiere = false; _despPide0 = false;
  if(_despLock){ try{ _despLock.release(); }catch(e){} _despLock = null; }
  _despFallo = "";
}

/* El estado, para quien quiera consultarlo. NO se pinta en la pantalla de
   medir: ahí es un cartel amarillo que sale cada vez que se abre la cámara,
   compite con los avisos que sí obligan a hacer algo y, cuando el bloqueo se
   concede —que es casi siempre—, no dice nada que el operador no vea solo.
   Vive donde se diagnostica: el pie de Ajustes en la reducida y el bloque
   técnico en la completa. Lo pidió el usuario: «molesta más de lo que
   aporta». */
function despiertaEstado(){
  if(!_despQuiere) return null;
  if(_despPide0) return null;   /* todavía pidiéndolo: no se sabe */
  /* Con la página oculta el navegador suelta el bloqueo por diseño, y se vuelve
     a pedir al regresar. Decir ahí que «no se ha podido» sería declarar una
     avería donde solo hay un mecanismo funcionando. */
  if(typeof document!=="undefined" && document.visibilityState!=="visible") return null;
  if(_despLock) return {ok:true, texto:"la pantalla no se apagará mientras midas"};
  if(!despiertaHay()) return {ok:false, texto:"este navegador no sabe mantener la pantalla encendida: "
    +"sube el tiempo de apagado del móvil antes de observar"};
  return {ok:false, texto:"no se ha podido mantener la pantalla encendida"
    +(_despFallo?" — "+_despFallo:"")+": sube el tiempo de apagado del móvil antes de observar"};
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", ()=>{
    if(document.visibilityState==="visible") _despPide();
  });
}
