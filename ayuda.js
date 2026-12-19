/* =====================================================================
   ayuda.js — pestaña Ajustes · Ayuda de la reducida (basico.html)

   Dos cosas, por petición del usuario (diciembre de 2026):
   1. Abrir la guía de uso en su versión más reciente (guia.pdf, en el
      repositorio, pedida con la marca de versión para no servir una vieja
      de la caché).
   2. Comunicar una incidencia SIN SERVIDOR PROPIO. Una página de GitHub
      Pages no puede mandar un correo: se monta el texto con los datos de
      diagnóstico que la aplicación sabe sola, se añaden imágenes y se
      entrega al «compartir» del sistema (navigator.share), que abre Gmail,
      Outlook, WhatsApp… con todo adjunto. Si el navegador no comparte
      archivos, se abre el correo (mailto, sin adjuntos) y se ofrece
      descargar las imágenes. Nada pasa por un tercero: el usuario no quiere
      que las imágenes de sus clientes salgan por servicios ajenos.

   El correo de destino vive en un solo sitio: AYUDA_CORREO. Pyromanager lo
   sobrescribe definiendo window.PM_CONTACTO antes de cargar este archivo.
   Vacío, el compartir funciona igual (el usuario elige destinatario) y el
   mailto sale sin destinatario.

   Contrato con la página: S, SENS, media(), esVivo(), selloVersion(),
   equipos(), despiertaEstado(), pinta(), $ y $$, VIS_V, y el lienzo #cv.
   Todo se pregunta antes de usarse: un fallo del diagnóstico no puede
   impedir mandar el mensaje.
   ===================================================================== */

const AYUDA_CORREO = (typeof window.PM_CONTACTO === "string") ? window.PM_CONTACTO : "";
const AYUDA = { msg:"", conVisor:true, fotos:[], modelo:"", enviado:"" };

/* Modelo y versión del sistema: Chrome en Android los da por
   userAgentData; Safari no. Se piden una vez, en segundo plano. */
(function(){
  try{
    const u = navigator.userAgentData;
    if(u && u.getHighEntropyValues)
      u.getHighEntropyValues(["model","platformVersion"]).then(v=>{
        AYUDA.modelo = [v.model, v.platform && (v.platform+" "+(v.platformVersion||""))]
          .filter(Boolean).join(" · ");
      }).catch(()=>{});
  }catch(e){}
})();

function _ay(f, def){ try{ const r=f(); return (r===undefined||r===null||r==="") ? def : r; }catch(e){ return def; } }
function _ayG(x){ return (typeof x==="number" && isFinite(x)) ? x.toFixed(2).replace(".",",")+"°" : "sin lectura"; }

function ayudaDiagnostico(){
  const L=[];
  L.push("— Datos que añade la aplicación —");
  L.push("Aplicación: Verificación de Alturas (reducida) · versión "+_ay(()=>selloVersion(),"desconocida"));
  L.push("Dirección: "+location.host+location.pathname);
  L.push("Fecha: "+new Date().toLocaleString("es-ES"));
  L.push("Dispositivo: "+(AYUDA.modelo || "no informado por el navegador"));
  L.push("Navegador: "+navigator.userAgent);
  L.push("Pantalla: "+screen.width+"×"+screen.height+" · densidad "+(window.devicePixelRatio||1));
  const sens = _ay(()=>SENS,null);
  if(sens){
    L.push("Sensores: "+(sens.on?"activados":"sin activar")+
      " · eventos de gravedad "+(sens.grav&&sens.grav.n||0)+" · de orientación "+(sens.ori&&sens.ori.n||0));
    if(_ay(()=>esVivo(),false))
      L.push("Inclinación ahora: frontal "+_ayG(_ay(()=>media().p,null))+" · lateral "+_ayG(_ay(()=>mediaRoll().r,null)));
  }
  const src=_ay(()=>S.src,null);
  L.push("Imagen: "+(!src?"ninguna abierta":
    (src.kind==="live"?"cámara en vivo":"congelada / archivo")+" "+(src.w||"?")+"×"+(src.h||"?")));
  const err=_ay(()=>S.liveErr,"");
  if(err) L.push("Último error de cámara: "+err);
  if(_ay(()=>S.camFrontal,false)) L.push("Aviso: se abrió una cámara frontal");
  if(_ay(()=>S.camDistinta,false)) L.push("Aviso: la cámara guardada no está en este dispositivo");
  const dp=_ay(()=>despiertaEstado(),null);
  if(dp) L.push("Pantalla encendida: "+(dp.ok?"conseguido":"no conseguido"));
  const eq=_ay(()=>equipos(),[]);
  L.push("Cámaras: "+(eq.length ? eq.map(e=>{
      const n=e.nombre||"sin nombre";
      const f=_ay(()=>fechaCorta(e.p.datos.fecha),"");
      const est=e.p ? ("calibrada "+f).trim()+(e.p.verif?", verificada "+(e.p.verif.veredicto||""):"") : "sin calibrar";
      return n+(e.cam?"":" [ajena]")+" ("+est.trim()+")";
    }).join("; ") : "ninguna"));
  return L.join("\n");
}

function ayudaTexto(){
  return (AYUDA.msg.trim() || "(sin descripción)") + "\n\n" + ayudaDiagnostico();
}

function _ayEsc(s){ return String(s).replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c])); }

function ayudaUI(){
  const v = (typeof VIS_V==="string") ? VIS_V : "";
  const hayImg = !!_ay(()=>S.src,null);
  let h = `<h2>Guía de uso</h2>
  <div class="nota">La versión más reciente de la guía, con capturas de las pantallas.</div>
  <div class="bt"><a href="guia.pdf${v}" target="_blank" rel="noopener" style="flex:1;text-decoration:none">
    <button style="width:100%">Abrir la guía de uso (PDF)</button></a></div>

  <h2 style="margin-top:18px">Comunicar una incidencia</h2>
  <div class="nota">Cuenta qué ha pasado. Al pulsar <b>Enviar</b> se abre el menú de compartir del
    dispositivo (correo, WhatsApp…) con tu mensaje, los datos de abajo y las imágenes. No se envía
    nada sin que tú lo confirmes.</div>
  <textarea id="ayMsg" placeholder="Qué estabas haciendo, qué esperabas y qué ha pasado">${_ayEsc(AYUDA.msg)}</textarea>
  <div class="nota" style="display:flex;gap:10px;align-items:center;margin:10px 0">
    <input type="checkbox" id="ayVis" style="width:auto;flex:none;margin:0" ${AYUDA.conVisor&&hayImg?"checked":""} ${hayImg?"":"disabled"}>
    <span style="flex:1">Añadir la imagen del visor ${hayImg?"":"(no hay ninguna abierta)"}</span></div>
  <div class="bt"><button id="ayFot">Añadir capturas de la galería</button>
    <input type="file" id="ayFil" accept="image/*" multiple style="display:none"></div>
  ${AYUDA.fotos.length?`<div class="nota">${AYUDA.fotos.length} imagen(es) añadida(s):
    ${AYUDA.fotos.map(f=>_ayEsc(f.name)).join(", ")} · <a href="#" id="ayQui">quitar</a></div>`:""}
  <details style="margin:8px 0"><summary class="nota" style="cursor:pointer">Datos que se añaden solos</summary>
    <pre style="white-space:pre-wrap;font-size:11.5px;color:var(--dim);margin:6px 0">${_ayEsc(ayudaDiagnostico())}</pre></details>
  <div class="bt"><button class="p" id="aySend">Enviar</button><button id="ayCop">Copiar el texto</button></div>
  ${AYUDA.enviado?`<div class="nota">${AYUDA.enviado}</div>`:""}`;
  return h;
}

function _ayVisorBlob(){
  return new Promise(res=>{
    try{ const c=$("#cv"); if(!c||!S.src) return res(null);
      c.toBlob(b=>res(b), "image/jpeg", 0.9); }catch(e){ res(null); }
  });
}

function _ayDescarga(f){
  const a=document.createElement("a"); a.href=URL.createObjectURL(f); a.download=f.name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),4000);
}

async function ayudaEnvia(){
  const texto=ayudaTexto(), asunto="Incidencia · Verificación de Alturas";
  const archivos=[];
  if(AYUDA.conVisor){ const b=await _ayVisorBlob();
    if(b) archivos.push(new File([b],"visor.jpg",{type:"image/jpeg"})); }
  AYUDA.fotos.forEach(f=>archivos.push(f));
  const datos={title:asunto, text:(AYUDA_CORREO?"Para: "+AYUDA_CORREO+"\n\n":"")+texto};
  try{
    if(navigator.share){
      if(archivos.length && navigator.canShare && navigator.canShare({files:archivos})){
        await navigator.share(Object.assign({files:archivos},datos));
        AYUDA.enviado="Abierto el menú de compartir con "+archivos.length+" imagen(es)."; pinta(); return;
      }
      if(!archivos.length){ await navigator.share(datos); AYUDA.enviado="Abierto el menú de compartir."; pinta(); return; }
    }
  }catch(e){ if(e && e.name==="AbortError"){ AYUDA.enviado="Cancelado: no se ha enviado nada."; pinta(); return; } }
  /* Sin compartir con archivos: correo con el texto y las imágenes, descargadas,
     para adjuntarlas a mano. Un mailto no admite adjuntos. */
  archivos.forEach(_ayDescarga);
  location.href="mailto:"+encodeURIComponent(AYUDA_CORREO)+"?subject="+encodeURIComponent(asunto)+
    "&body="+encodeURIComponent(texto);
  AYUDA.enviado = archivos.length ? "Se ha abierto el correo. Las imágenes se han descargado: adjúntalas al mensaje."
                                  : "Se ha abierto el correo.";
  pinta();
}

function ayudaAta(){
  const on=(id,ev,fn)=>{ const el=$("#"+id); if(el) el.addEventListener(ev,fn); };
  on("ayMsg","input",e=>{ AYUDA.msg=e.target.value; });
  on("ayVis","change",e=>{ AYUDA.conVisor=e.target.checked; });
  on("ayFot","click",()=>$("#ayFil").click());
  on("ayFil","change",e=>{ AYUDA.fotos=AYUDA.fotos.concat([...e.target.files]); pinta(); });
  on("ayQui","click",e=>{ e.preventDefault(); AYUDA.fotos=[]; pinta(); });
  on("aySend","click",ayudaEnvia);
  on("ayCop","click",async()=>{
    try{ await navigator.clipboard.writeText(ayudaTexto()); AYUDA.enviado="Texto copiado."; }
    catch(e){ AYUDA.enviado="No se ha podido copiar."; } pinta(); });
}
