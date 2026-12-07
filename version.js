/* version.js — Saber qué versión se está viendo, y no quedarse en una vieja.

   EL PROBLEMA. GitHub Pages sirve el HTML con `cache-control: max-age=600`, así
   que el navegador reutiliza su copia hasta diez minutos. En un móvil no hay
   recarga forzada cómoda, y un acceso directo en la pantalla de inicio puede
   quedarse clavado en una versión anterior mucho más tiempo: su almacén es
   aparte del de la pestaña normal. Resultado: se publica un cambio, la pantalla
   no cambia, y lo que parece un fallo de la aplicación es una copia guardada.
   Eso cuesta sesiones enteras buscando lo que no está roto.

   LO QUE HACE. Al cargar, una sola petición a la propia dirección saltándose la
   caché, y se compara la fecha del servidor con la del documento que el
   navegador está usando. Si la del servidor es más nueva, se recarga una vez
   con un parámetro distinto, que estrena entrada de caché. A partir de ahí el
   acceso directo se cura solo.

   POR QUÉ NO UN SERVICE WORKER. Sería la herramienta canónica, pero añade un
   almacén más que mantener y, mal hecho, deja la aplicación clavada de verdad y
   sin salida. Esto son veinte líneas sin estado propio: si falla la red, no
   hace nada y la página sigue funcionando igual.

   SALVAGUARDAS. Una recarga por sesión como máximo, marcada en sessionStorage,
   para que un reloj raro o un servidor que mienta no provoquen un bucle. El
   margen de 2 s absorbe diferencias de redondeo entre la cabecera y
   `document.lastModified`. Sin red, en `file://` o si algo lanza, se calla.  */

const VER_MARCA = "vpd.recargado";
const VER_MARGEN_MS = 2000;

/* La fecha del documento que el navegador está usando AHORA, venga de la red o
   de su copia guardada. Es la que se enseña en pantalla. */
function selloVersion(){
  const d = new Date(document.lastModified);
  return isFinite(d) ? d.toLocaleString("es-ES") : "desconocida";
}

async function compruebaVersion(){
  try{
    if(!location.protocol.startsWith("http")) return;
    if(sessionStorage.getItem(VER_MARCA)) return;   // ya se recargó en esta sesión
    const r = await fetch(location.pathname, {cache:"reload", method:"GET"});
    const lm = r.headers.get("last-modified");
    if(!lm) return;
    const serv = new Date(lm).getTime(), mio = new Date(document.lastModified).getTime();
    if(!isFinite(serv) || !isFinite(mio)) return;
    if(serv - mio <= VER_MARGEN_MS) return;
    sessionStorage.setItem(VER_MARCA, "1");
    const u = new URL(location.href);
    u.searchParams.set("v", String(serv));
    location.replace(u.toString());
  }catch(e){ /* sin red o bloqueado: no pasa nada, se sigue con lo que hay */ }
}

/* Se lanza sola, sin bloquear la carga: lo peor que puede pasar es que la
   página se recargue una vez a los pocos cientos de milisegundos. */
if (typeof window !== "undefined") {
  if (document.readyState === "complete") compruebaVersion();
  else window.addEventListener("load", compruebaVersion);
}
