/* ===========================================================================
   crono.js — el motor de la verificación de cronómetros contra UTC

   Lo usan DOS páginas: cronometro.html (completa) y crono-basico.html
   (reducida). Todo lo que decide un número o un veredicto vive aquí y solo
   aquí: fuentes de tiempo y sincronización, presupuesto de incertidumbre,
   criterio de aceptación y sus tramos, regla de decisión, resultados y
   generación del registro.

   Por qué: igual que visor.html y basico.html comparten modelo.js, dos copias
   de este cálculo acabarían dando veredictos distintos para los mismos datos
   sin que nadie se entere hasta tener que explicarlo en una auditoría. Si
   tocas algo de aquí, has tocado las dos páginas: compruébalo en las dos.

   CONTRATO — lo que este archivo espera de la página que lo carga:
     · función global  pinta()        · repinta la página entera
     · elementos       #utc  #sub     · reloj UTC y su línea de estado
     · elemento        #crNum         · cronómetro integrado, si lo muestra
     · elemento        #camVid        · <video>, si usa la cámara
     · funcion global  bloqueResultados()  · su tabla de resultados
     · elemento        #res           · donde va esa tabla
     · elementos       v_<id>         · casilla de veredicto de cada punto
   Las páginas comparten además el almacenamiento: claves cron.d y cron.imgs.
   =========================================================================== */

"use strict";
const $=s=>document.querySelector(s);
const fmt=(v,n=2)=>(v===null||v===undefined||!isFinite(v))?"—":v.toFixed(n).replace(".",",");
const esc=s=>String(s===null||s===undefined?"":s)
  .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const T0 = Date.now() - performance.now();
const sleep = ms => new Promise(r=>setTimeout(r,ms));

/* ------------------------------------------------------------------ estado */
const NOM_DEF=[10,180,300];            /* intervalos de fábrica, sin el origen */
let uidN=1;
const uid=()=>"p"+(uidN++);
const nuevosPuntos=lista=>[0].concat(lista&&lista.length?lista:NOM_DEF)
  .map(n=>({id:uid(),nom:n,utc:null,cron:null}));
const nuevoProc=(resol,lista)=>({equipo:"",modelo:"",serie:"",resol:resol,
  nomDef:(lista&&lista.length?lista:NOM_DEF).slice(),
  puntos:nuevosPuntos(lista), func:{bateria:false,display:false,pulsadores:false,cero:false}, obs:""});
/* «10 s», «3 min», «1 h» o un número suelto, que se entiende en segundos. */
function segDe(txt){
  const m=/^\s*([\d]+(?:[.,][\d]+)?)\s*(s|seg|segs|segundos?|m|min|mins|minutos?|h|hora|horas)?\s*$/i
    .exec(String(txt||""));
  if(!m) return NaN;
  const v=parseFloat(m[1].replace(",",".")), u=(m[2]||"s").toLowerCase();
  if(u[0]==="h") return v*3600;
  if(u[0]==="m") return v*60;
  return v;
}

let guardado={};
try{ guardado=JSON.parse(localStorage.getItem("cron.d")||"{}"); }catch(e){}
const D = Object.assign({
  tab:"disp",
  mpeA:0.10, mpeB:1.0, mpeBu:"s/dia", tur:5,
  emaModo:"unico",
  tramos:[{hasta:5,A:0,B:5,Bu:"%"},{hasta:30,A:0,B:1,Bu:"%"},{hasta:null,A:0.1,B:0,Bu:"s/dia"}],
  metodoExt:"camara", uUtcFoto:0.005, uDesfase:0.040,
  oscPpm:20, nomDef:NOM_DEF.slice(), regla:"simple",
  operador:"",
  proc:{disp:nuevoProc(0.001,NOM_DEF), ext:nuevoProc(0.01,NOM_DEF)}
}, guardado);
uidN = D.uidN || uidN;
if(!D.mpeBu) D.mpeBu="s/dia";
if(D.emaModo!=="tramos") D.emaModo="unico";
if(!Array.isArray(D.tramos)||!D.tramos.length)
  D.tramos=[{hasta:5,A:0,B:5,Bu:"%"},{hasta:30,A:0,B:1,Bu:"%"},{hasta:null,A:0.1,B:0,Bu:"s/dia"}];
if(!(+D.oscPpm>0)) D.oscPpm=20;
if(!Array.isArray(D.nomDef)||!D.nomDef.length) D.nomDef=NOM_DEF.slice();
if(D.regla!=="guarda") D.regla="simple";
if(!D.proc||!D.proc.disp||!D.proc.ext) D.proc={disp:nuevoProc(0.001,D.nomDef), ext:nuevoProc(0.01,D.nomDef)};
for(const k of ["disp","ext"]){
  if(!Array.isArray(D.proc[k].puntos)||!D.proc[k].puntos.length) D.proc[k].puntos=nuevosPuntos(D.nomDef);
  /* Los intervalos definidos pasan a ser de cada equipo: cada uno tiene su
     rango de uso. Si vienen de la versión anterior, se heredan los globales. */
  if(!Array.isArray(D.proc[k].nomDef)||!D.proc[k].nomDef.length)
    D.proc[k].nomDef=(Array.isArray(D.nomDef)&&D.nomDef.length?D.nomDef:NOM_DEF).slice();
}
const P = () => D.proc[D.tab];
const guarda=()=>{ try{ D.uidN=uidN; localStorage.setItem("cron.d",JSON.stringify(D)); }catch(e){} };

/* Imágenes de cada punto. Se intenta conservarlas entre sesiones, porque son
   la muestra que respalda cada lectura; si no caben en el almacenamiento del
   navegador se mantienen solo en memoria y se avisa. La clave va contra el id
   del punto, no contra su posición: ordenar o borrar puntos movía las fotos. */
let IMGS={}; let imgAviso="";
try{ IMGS=JSON.parse(localStorage.getItem("cron.imgs")||"{}"); }catch(e){ IMGS={}; }
const claveImg = p => D.tab+":"+p.id;
function guardaImgs(){
  try{ localStorage.setItem("cron.imgs",JSON.stringify(IMGS)); imgAviso=""; }
  catch(e){ imgAviso="Las fotos no caben en el almacenamiento del navegador: se conservan solo mientras no recargues. Descárgalas."; }
}
/* Migración de datos anteriores: los puntos no tenían id y las fotos se
   guardaban por índice. Se asigna id y se traslada la foto que le correspondía. */
(function migra(){
  let toco=false;
  for(const k of ["disp","ext"]){
    D.proc[k].puntos.forEach((p,i)=>{
      if(!p.id){
        p.id=uid(); toco=true;
        const vieja=k+":"+i;
        if(IMGS[vieja]!==undefined){ IMGS[k+":"+p.id]=IMGS[vieja]; delete IMGS[vieja]; }
      }
    });
  }
  if(toco){ guarda(); guardaImgs(); }
})();

const SYNC={off:null,u:null,fuente:null,via:null,rtt:null,n:0,err:"",fuentes:[],cuando:null,curso:""};
const CR={t0:null, tStop:null, corriendo:false, pend:0};
const CAM={stream:null, on:false, via:null, err:""};
const U_FRAME={captureTime:0.005, presentationTime:0.030, now:0.060};
const VIA_TXT={captureTime:"instante de captura en la cámara",
  presentationTime:"instante de envío a composición",
  now:"instante de ejecución del callback"};

/* -------------------------------------------------------------- fuentes UTC */
/* Dos formas de leer UTC desde un navegador:
   · lectura directa — la respuesta trae la hora con milisegundos. Una sola
     petición; la incertidumbre es RTT/2, cota del reparto del camino.
   · cambio de segundo — la fuente solo da el segundo entero, se sondea hasta
     verlo cambiar y el instante queda acotado entre el envío del sondeo
     anterior y la recepción del actual. Más peticiones, pero acota mejor
     porque no depende de que la ida y la vuelta duren lo mismo.
   Medido el 17/11/2026 desde este mismo origen: por cambio de segundo, Akamai
   30 ms, Cloudflare 26 ms y este servidor 26 ms, y las tres coincidieron entre
   sí en 14 ms. La lectura directa de timeapi.io declaraba 69 ms y se separó
   45 ms del acuerdo de las otras tres. Por eso se adopta la de menor
   incertidumbre, no la de menor ida y vuelta. */
const FUENTES=[
  {n:"time.akamai.com", via:"segundo", url:"https://time.akamai.com/?iso", cuerpo:false,
   lee:r=>Date.parse(r.headers.get("date")),
   nota:"Servicio horario de Akamai. Se lee su cabecera Date, que expone por CORS."},
  {n:"cloudflare.com", via:"segundo", url:"https://cloudflare.com/cdn-cgi/trace", cuerpo:true,
   lee:(r,t)=>{const m=/ts=([\d.]+)/.exec(t||""); return m?Math.round(parseFloat(m[1])*1000):NaN;},
   nota:"Campo ts del diagnóstico /cdn-cgi/trace de Cloudflare."},
  {n:"este servidor", via:"segundo", url:location.href, cuerpo:false, head:true,
   lee:r=>Date.parse(r.headers.get("date")),
   nota:"Cabecera Date del servidor que sirve esta página. Mismo origen, siempre disponible."},
  {n:"timeapi.io", via:"directa", url:"https://timeapi.io/api/Time/current/zone?timeZone=UTC", cuerpo:true,
   lee:(r,t)=>{try{const j=JSON.parse(t); return Date.parse(String(j.dateTime||"").replace(/Z?$/,"")+"Z");}catch(e){return NaN;}},
   nota:"Lectura directa con milisegundos."},
  {n:"hourora.app", via:"directa", url:"https://hourora.app/api/v1/time?timezone=UTC", cuerpo:true,
   lee:(r,t)=>{try{return Date.parse(JSON.parse(t).utc);}catch(e){return NaN;}},
   nota:"Lectura directa con milisegundos. Más lenta que las demás."}
];
const FUENTE_DE = n => FUENTES.find(f=>f.n===n);

async function pide(f){
  const ac=new AbortController(), to=setTimeout(()=>ac.abort(),5000);
  try{ return await fetch(f.url,{cache:"no-store",method:f.head?"HEAD":"GET",signal:ac.signal}); }
  finally{ clearTimeout(to); }
}
async function sondeaDirecta(f){
  const t1=performance.now();
  const r=await pide(f);
  if(!r.ok) throw new Error("HTTP "+r.status);
  const t=f.cuerpo?await r.text():null;
  const t4=performance.now();
  const Ts=f.lee(r,t);
  if(!isFinite(Ts)) throw new Error("respuesta sin fecha legible");
  return {off:Ts-(T0+(t1+t4)/2), u:(t4-t1)/2, rtt:t4-t1, fuente:f.n, via:"directa", sondeos:1};
}
async function sondeaSegundo(f, maxSondeos=90, pausa=22){
  let prev=null, prevT=null;
  for(let i=0;i<maxSondeos;i++){
    const t1=performance.now();
    const r=await pide(f);
    if(!r.ok) throw new Error("HTTP "+r.status);
    const t=f.cuerpo?await r.text():null;
    const t4=performance.now();
    const v=f.lee(r,t);
    if(!isFinite(v)) throw new Error("respuesta sin fecha legible");
    if(prev!==null && v>prev)
      return {off:v-(T0+(prevT+t4)/2), u:(t4-prevT)/2, rtt:t4-prevT,
              fuente:f.n, via:"segundo", sondeos:i+1};
    prev=v; prevT=t1;
    await sleep(pausa);
  }
  throw new Error("no se observó el cambio de segundo");
}
const sondea = f => f.via==="segundo" ? sondeaSegundo(f) : sondeaDirecta(f);

async function sondeoMulti(soloMejor=false){
  const det=[], buenos=[];
  const lista = soloMejor && SYNC.fuente && FUENTE_DE(SYNC.fuente) ? [FUENTE_DE(SYNC.fuente)] : FUENTES;
  for(const f of lista){
    SYNC.curso=f.n; pintaFijo();
    const d={n:f.n,url:f.url,via:f.via,nota:f.nota,ok:false,u:null,off:null,rtt:null,sondeos:0,err:null};
    try{
      const x=await sondea(f);
      d.ok=true; d.u=x.u; d.off=x.off; d.rtt=x.rtt; d.sondeos=x.sondeos;
      buenos.push(x);
    }catch(e){ d.err=String(e.message||e); }
    det.push(d);
  }
  SYNC.curso="";
  if(!buenos.length) return {det, err:"ninguna fuente respondió"};
  buenos.sort((a,b)=>a.u-b.u);
  const m=buenos[0];
  return {det, off:m.off, u:m.u, rtt:m.rtt, fuente:m.fuente, via:m.via, n:buenos.length};
}
async function sincroniza(){
  SYNC.err=""; pintaFijo();
  const r=await sondeoMulti(false);
  SYNC.fuentes=r.det;
  if(r.err||r.off===undefined){
    SYNC.err="No se pudo obtener UTC: "+(r.err||"ninguna fuente respondió"); pinta(); return;
  }
  SYNC.off=r.off; SYNC.u=r.u; SYNC.fuente=r.fuente; SYNC.via=r.via; SYNC.rtt=r.rtt; SYNC.n=r.n;
  SYNC.cuando=T0+performance.now()+r.off;
  pinta();
}
const dispersion=()=>{
  const o=(SYNC.fuentes||[]).filter(d=>d.ok&&d.off!==null).map(d=>d.off);
  return o.length>1 ? (Math.max(...o)-Math.min(...o))/2 : null;
};

const utcAhora = () => SYNC.off===null ? null : T0+performance.now()+SYNC.off;
function hms(ms,sep=","){
  if(ms===null||ms===undefined||!isFinite(ms)) return {h:"--:--:--"+sep+"---",f:"—"};
  const d=new Date(ms), p=(x,n=2)=>String(x).padStart(n,"0");
  return {h:p(d.getUTCHours())+":"+p(d.getUTCMinutes())+":"+p(d.getUTCSeconds())+sep+p(d.getUTCMilliseconds(),3),
          f:d.getUTCFullYear()+"-"+p(d.getUTCMonth()+1)+"-"+p(d.getUTCDate())};
}
const isoUtc = ms => (ms===null||ms===undefined||!isFinite(ms))?"—":new Date(ms).toISOString();

/* ----------------------------------------------------- cronómetro integrado */
function crElapsed(){
  if(CR.t0===null) return 0;
  return ((CR.tStop!==null?CR.tStop:performance.now())-CR.t0)/1000;
}
function crFmt(sec){
  const neg=sec<0; let r=Math.round(Math.abs(sec)*1000);
  const h=Math.floor(r/3600000); r-=h*3600000;
  const m=Math.floor(r/60000);   r-=m*60000;
  const g=Math.floor(r/1000);    r-=g*1000;
  const p=(x,n=2)=>String(x).padStart(n,"0");
  return (neg?"−":"")+p(h)+":"+p(m)+":"+p(g)+","+p(r,3);
}
let crUltima=0;
/* Cada muestra dispara su propia sincronización: sin una consulta nueva a la
   red la desviación saldría cero por construcción, porque el reloj UTC en
   pantalla cuelga del mismo oscilador que el cronómetro. El punto se marca
   como pendiente para que una segunda pulsación no caiga sobre él. */
async function crMarca(){
  const ahora=performance.now();
  if(ahora-crUltima<250) return;
  crUltima=ahora;
  const t=(ahora-CR.t0)/1000;
  let pt=P().puntos.find(p=>p.utc===null&&!p.pend);
  if(!pt){ pt={id:uid(),nom:Math.round(t),utc:null,cron:null}; P().puntos.push(pt); }
  pt.cron=+t.toFixed(3); pt.utc=null; pt.pend=true;
  CR.pend++; pinta();
  let r=await sondeoMulti(true);
  if(r.off===undefined) r=await sondeoMulti(false);
  CR.pend--; delete pt.pend;
  if(r.off!==undefined){
    pt.utc=T0+ahora+r.off; pt.uRef=r.u/1000; pt.fuente=r.fuente; pt.viaRef=r.via;
    SYNC.off=r.off; SYNC.u=r.u; SYNC.rtt=r.rtt; SYNC.via=r.via;
    SYNC.cuando=T0+performance.now()+r.off;
    if(r.det.length>=FUENTES.length){ SYNC.fuente=r.fuente; SYNC.fuentes=r.det; }
  }
  guarda(); pinta();
}

/* ------------------------------------------------------------------ cámara */
async function camAbrir(){
  CAM.err="";
  try{
    CAM.stream=await navigator.mediaDevices.getUserMedia({
      video:{facingMode:{ideal:"environment"},width:{ideal:1920}},audio:false});
    const v=$("#camVid"); v.srcObject=CAM.stream; await v.play(); CAM.on=true;
  }catch(e){ CAM.err=e.message||String(e); }
  pinta();
}
function camCerrar(){
  (CAM.stream?.getTracks()||[]).forEach(t=>t.stop());
  CAM.stream=null; CAM.on=false; const v=$("#camVid"); if(v) v.srcObject=null; pinta();
}
/* Marca temporal del fotograma. captureTime es el instante real de captura en
   la cámara y resuelve el retardo de la tubería de vídeo, de 50 a 120 ms en un
   móvil. presentationTime es el instante en que el navegador envió el fotograma
   a composición, es decir después de esa tubería: usado como instante de
   captura arrastra ese retardo como sesgo, no como dispersión. Por eso solo
   captureTime se considera válido para emitir registro. */
function marcaFotograma(v){
  return new Promise(res=>{
    if(!v.requestVideoFrameCallback){ res({t:performance.now(), via:"now"}); return; }
    let hecho=false;
    const id=setTimeout(()=>{ if(!hecho){hecho=true; res({t:performance.now(), via:"now"});} },500);
    v.requestVideoFrameCallback((now,md)=>{
      if(hecho) return; hecho=true; clearTimeout(id);
      if(md && typeof md.captureTime==="number") res({t:md.captureTime, via:"captureTime"});
      else if(md && typeof md.presentationTime==="number") res({t:md.presentationTime, via:"presentationTime"});
      else res({t:now, via:"now"});
    });
  });
}
function reduce(fuente,ancho,alto){
  const anchoMax=1280, e=Math.min(1,anchoMax/(ancho||anchoMax));
  const c=document.createElement("canvas");
  c.width=Math.round((ancho||1280)*e); c.height=Math.round((alto||720)*e);
  c.getContext("2d").drawImage(fuente,0,0,c.width,c.height);
  return c.toDataURL("image/jpeg",0.72);
}
async function camCapturar(pt){
  if(SYNC.off===null){ alert("Sincroniza primero con UTC."); return; }
  /* Con la cámara cerrada se abre y se espera a la siguiente pulsación: el
     primer fotograma recién abierta sale sin enfocar ni estabilizar, y esa
     foto es la muestra que respalda la lectura. */
  if(!CAM.on){ await camAbrir(); return; }
  const v=$("#camVid");
  const m=await marcaFotograma(v);
  CAM.via=m.via;
  pt.utc=T0+m.t+SYNC.off; pt.uFrame=U_FRAME[m.via]; pt.viaFrame=m.via;
  pt.uRef=(SYNC.u??20)/1000; pt.fuente=SYNC.fuente; pt.viaRef=SYNC.via;
  IMGS[claveImg(pt)]=reduce(v,v.videoWidth,v.videoHeight);
  guarda(); guardaImgs();
  /* Tomados todos los puntos no queda nada que encuadrar: se cierra sola, para
     no dejar la cámara encendida gastando batería y el visor colgado del
     último punto. Si hay que repetir una foto, «Tomar foto» la vuelve a abrir. */
  if(P().puntos.every(p=>p.utc!==null)) camCerrar(); else pinta();
}
function adjuntaFoto(pt,file){
  const fr=new FileReader();
  fr.onload=()=>{ const im=new Image();
    im.onload=()=>{ IMGS[claveImg(pt)]=reduce(im,im.width,im.height); guardaImgs(); pinta(); };
    im.src=fr.result; };
  fr.readAsDataURL(file);
}

/* ------------------------------------------------------------ incertidumbre */
/* Qué entra en el presupuesto y qué no, y por qué.
   · Pestaña del dispositivo: cada muestra lleva su propia sincronización, con
     offsets medidos independientes, así que el error calculado es justo la
     diferencia entre esas dos medidas. La referencia entra dos veces y es, de
     hecho, toda la incertidumbre.
   · Pestaña externa: las dos capturas usan el MISMO offset, de modo que al
     restar se cancela algebraicamente — no estadísticamente. Comprobado por
     simulación: variando u_ref de 0 a 200 ms la dispersión real del error no
     se mueve de 0,0081 s. La referencia no entra. Lo que sí entra, y antes
     faltaba, es la marcha del propio oscilador del dispositivo durante el
     intervalo, porque en esta pestaña el patrón de hecho es el móvil, no el
     servidor: al servidor solo se le pide estabilidad, no exactitud. */
const uOsc = dT => (D.tab==="disp") ? 0
  : Math.abs(+dT||0)*(+D.oscPpm||0)*1e-6/Math.sqrt(3);   /* cota rectangular */

function componentes(p){                       /* contribuciones POR PUNTO */
  if(D.tab==="disp"){
    const uRef=(p && p.uRef!==undefined)?p.uRef:(SYNC.u??20)/1000;
    return [{t:"Referencia UTC de red", u:uRef},
            {t:"Lectura del cronómetro (la registra la propia página)", u:0}];
  }
  const uCron=(+P().resol||0.01)/Math.sqrt(12);
  const c=[{t:"Cuantificación del display (resolución/√12)", u:uCron}];
  if(D.metodoExt==="camara"){
    /* Si el punto ya se capturó se usa su marca real; si todavía no hay
       ninguna, se muestra la que se espera obtener, diciendo cuál es. */
    const via=(p && p.viaFrame) || CAM.via || "captureTime";
    c.push({t:"Marca temporal del fotograma ("+via+")",
            u:(p && p.uFrame!==undefined)?p.uFrame:U_FRAME[via]});
  }else if(D.metodoExt==="foto"){
    c.push({t:"Lectura del UTC en la foto", u:+D.uUtcFoto||0.005});
  }else{
    c.push({t:"Desfase entre pulsaciones", u:+D.uDesfase||0.040});
  }
  return c;
}
const uPunto = p => Math.hypot(...componentes(p).map(x=>x.u));
const uIntervalo=(a,b,dT)=>Math.hypot(uPunto(a),uPunto(b),uOsc(dT));

/* Presupuesto completo de un intervalo, para mostrar y para imprimir. */
function presupuesto(a,b,dT){
  const filas=componentes(a).map(x=>({t:x.t, u:x.u, amb:"punto"}));
  if(D.tab!=="disp") filas.push({
    t:"Marcha del oscilador del dispositivo sobre "+fmt(dT,0)+" s (±"+fmt(D.oscPpm,0)+" ppm)",
    u:uOsc(dT), amb:"intervalo"});
  const uInt=uIntervalo(a,b,dT);
  return {filas, dT, uPt:uPunto(a), uInt, U:2*uInt};
}
/* Marcha medida en la pestaña del dispositivo, para proponerla como cota. */
function ppmMedido(){
  const pts=D.proc.disp.puntos, o=pts[0];
  if(!o||o.utc===null||o.cron===null) return null;
  let mejor=null;
  for(let i=1;i<pts.length;i++){
    const p=pts[i]; if(p.utc===null||p.cron===null) continue;
    const dT=(p.utc-o.utc)/1000; if(dT<60) continue;
    const ppm=Math.abs(((+p.cron)-(+o.cron)-dT)/dT*1e6);
    if(mejor===null||dT>mejor.dT) mejor={dT,ppm};
  }
  return mejor;
}

/* ------------------------------------------------- criterio de aceptación */
const UNID={"s/min":{d:60,et:"s/min"},"s/hora":{d:3600,et:"s/hora"},
            "s/dia":{d:86400,et:"s/día"},"%":{d:100,et:"%"}};
const divisor = u => (UNID[u]||UNID["s/dia"]).d;
const etqU    = u => (UNID[u]||UNID["s/dia"]).et;
/* El criterio puede ser único o por tramos. Un tramo es A + B·T, con B en la
   unidad elegida, y `hasta` es el límite superior del intervalo en segundos;
   el último tramo lo deja vacío y recoge todo lo que quede por encima. */
const tramoUnico = () => ({hasta:null, A:+D.mpeA||0, B:+D.mpeB||0, Bu:D.mpeBu});
const tramos = () => (D.emaModo==="tramos" && Array.isArray(D.tramos) && D.tramos.length)
  ? D.tramos : [tramoUnico()];
const sinTope = t => t.hasta===null || t.hasta===undefined || !(+t.hasta>0);
function tramoDe(dT){
  const L=tramos();
  for(let i=0;i<L.length;i++) if(sinTope(L[i]) || dT<+L[i].hasta) return L[i];
  return L[L.length-1];
}
const iTramoDe = dT => tramos().indexOf(tramoDe(dT));
const emaDe = (t,dT) => (+t.A||0) + (+t.B||0)/divisor(t.Bu)*dT;
const mpeDe = dT => emaDe(tramoDe(dT), dT);
function tramoTxt(t){
  const p=[];
  if(+t.A) p.push(fmt(t.A,3)+" s");
  if(+t.B) p.push(fmt(t.B,3)+" "+etqU(t.Bu)+" × T");
  return "±"+(p.length?p.join(" + "):"0");
}
function rangoTxt(i){
  const L=tramos(), t=L[i];
  const desde = i===0 ? null : (sinTope(L[i-1])?null:+L[i-1].hasta);
  const hasta = sinTope(t) ? null : +t.hasta;
  if(desde===null && hasta===null) return "cualquier intervalo";
  if(desde===null) return "por debajo de "+nomTxt(hasta);
  if(hasta===null) return "desde "+nomTxt(desde);
  return "de "+nomTxt(desde)+" a "+nomTxt(hasta);
}
const emaTxt = () => tramos().map((t,i)=>tramoTxt(t)+" "+rangoTxt(i)).join(" · ");
/* Los tramos se guardan de menor a mayor tope y el último nunca lleva tope,
   para que ningún intervalo se quede sin criterio aplicable. */
function ordenaTramos(){
  const L=D.tramos;
  L.sort((a,b)=>(sinTope(a)?Infinity:+a.hasta)-(sinTope(b)?Infinity:+b.hasta));
  if(L.length) L[L.length-1].hasta=null;
}

/* --------------------------- editor del criterio y de los intervalos ------
   Lo usan las dos páginas y por eso vive aquí. Si cada una tuviera el suyo
   podrían acabar admitiendo criterios distintos para el mismo cálculo, que es
   la misma razón por la que el cálculo está compartido. Piden pinta(). */
function uiCriterio(){
  let h=`<div class="seg">
    <button class="${D.emaModo==="unico"?"on":""}" id="mUni">Un solo criterio</button>
    <button class="${D.emaModo==="tramos"?"on":""}" id="mTra">Por tramos de tiempo</button>
  </div>`;
  if(D.emaModo==="unico"){
    h+=`<div class="row"><label>Error máximo, fijo</label>
      <input type="number" step="0.01" id="fA" value="${esc(D.mpeA)}"><span class="u">s</span></div>
    <div class="row"><label>Error máximo, proporcional</label>
      <input type="number" step="0.1" id="fB" value="${esc(D.mpeB)}">
      <select id="fBu" style="flex:0 0 96px">
        ${Object.keys(UNID).map(k=>`<option value="${k}"${D.mpeBu===k?" selected":""}>${UNID[k].et}</option>`).join("")}
      </select></div>`;
    return h;
  }
  const L=tramos();
  h+=`<div class="note" style="margin:7px 0 8px">Cada tramo se aplica a los intervalos <b>por debajo</b> de su
  tope. El último no lleva tope y recoge todo lo que quede por encima. Dentro de cada tramo el error máximo sigue
  siendo fijo + proporcional, así que puedes poner un suelo en segundos y un porcentaje a la vez.</div>`;
  h+=L.map((t,i)=>`<div class="card" style="padding:9px 10px">
    <div class="pt-h" style="margin-bottom:6px">
      <b style="font-size:12.5px">Tramo ${i+1}</b><s>${esc(rangoTxt(i))}</s>
      ${L.length>1?`<button class="mini tdel" data-i="${i}">×</button>`:""}</div>
    <div class="pt-r"><span>Hasta</span><input type="text" class="tH" data-i="${i}"
      value="${sinTope(t)?"":esc(nomTxt(+t.hasta))}"
      placeholder="${i===L.length-1?"sin tope, recoge el resto":"p. ej. 30 s"}"
      ${i===L.length-1?'disabled style="font-size:12.5px;opacity:.5"':'style="font-size:12.5px"'}></div>
    <div class="pt-r"><span style="flex:0 0 88px">Error máx. fijo</span>
      <input type="number" step="0.01" class="tA" data-i="${i}" value="${esc(t.A)}"><span class="u" style="width:20px">s</span></div>
    <div class="pt-r"><span style="flex:0 0 88px">… más</span>
      <input type="number" step="0.1" class="tB" data-i="${i}" value="${esc(t.B)}">
      <select class="tU" data-i="${i}" style="flex:0 0 84px">
        ${Object.keys(UNID).map(k=>`<option value="${k}"${t.Bu===k?" selected":""}>${UNID[k].et}</option>`).join("")}
      </select></div>
    <div class="note" style="margin:5px 0 0">Queda <b>${esc(tramoTxt(t))}</b> ${esc(rangoTxt(i))}.</div>
    </div>`).join("");
  return h+`<div class="btns"><button id="tAdd">+ tramo</button></div>`;
}
function ataCriterio(){
  const on=(id,ev,fn)=>{const x=$("#"+id); if(x) x.addEventListener(ev,fn);};
  const num=(id,k)=>on(id,"change",e=>{D[k]=e.target.value===""?null:+e.target.value; guarda(); pinta();});
  num("fA","mpeA"); num("fB","mpeB");
  on("fBu","change",e=>{D.mpeBu=e.target.value; guarda(); pinta();});
  on("mUni","click",()=>{D.emaModo="unico"; guarda(); pinta();});
  on("mTra","click",()=>{D.emaModo="tramos"; guarda(); pinta();});
  on("tAdd","click",()=>{
    const L=D.tramos, prev=L.length>=2?+L[L.length-2].hasta:0;
    L.splice(L.length-1,0,{hasta:(prev>0?prev*2:60),A:0,B:0,Bu:"s/dia"});
    ordenaTramos(); guarda(); pinta();});
  const campo=(clase,fn)=>document.querySelectorAll("."+clase).forEach(x=>
    x.addEventListener("change",e=>{
      const t=D.tramos[+e.target.dataset.i]; if(!t) return;
      if(fn(t,e.target)===false) return;
      ordenaTramos(); guarda(); pinta();}));
  campo("tH",(t,el)=>{
    const v=el.value.trim();
    if(v===""){ t.hasta=null; return; }
    const s=segDe(v);
    if(!isFinite(s)||s<=0){ alert("No he entendido ese tope. Escribe algo como «30 s», «2 min» o «1 h»."); return false; }
    t.hasta=s;});
  campo("tA",(t,el)=>{t.A=el.value===""?0:+el.value;});
  campo("tB",(t,el)=>{t.B=el.value===""?0:+el.value;});
  campo("tU",(t,el)=>{t.Bu=el.value;});
  document.querySelectorAll(".tdel").forEach(b=>b.addEventListener("click",e=>{
    if(D.tramos.length<2) return;
    D.tramos.splice(+e.currentTarget.dataset.i,1);
    ordenaTramos(); guarda(); pinta();}));
}
const uiIntervalos = () => `<div class="row"><label>Intervalos definidos</label>
  <input type="text" id="fInt" value="${esc(txtIntervalos())}" placeholder="10 s, 3 min, 5 min"></div>`;
function ataIntervalos(){
  const b=$("#bInt"); if(!b) return;
  b.addEventListener("click",()=>{
    const pr=P();
    const lista=String($("#fInt").value||"").split(/[,;]+/).map(segDe).filter(v=>isFinite(v)&&v>0);
    if(!lista.length){ alert("No he entendido ningún intervalo. Escribe algo como: 10 s, 3 min, 5 min"); return; }
    lista.sort((a,b)=>a-b);
    if(!confirm("¿Rehacer los puntos con "+lista.map(nomTxt).join(", ")+"? Se pierden las lecturas y las fotos de este equipo.")) return;
    pr.puntos.forEach(p=>delete IMGS[D.tab+":"+p.id]);
    pr.nomDef=lista;            /* la definición es de este equipo */
    D.nomDef=lista.slice();     /* y queda como arranque de los siguientes */
    pr.puntos=nuevosPuntos(lista);
    CR.t0=null; CR.tStop=null; CR.corriendo=false;
    guarda(); guardaImgs(); pinta();});
}
/* Qué límite sale en cada punto configurado: hace visibles los saltos entre
   tramos antes de medir, en vez de al leer el acta. */
function uiLimitesPuntos(){
  return `<div class="card">
    <div class="kv" style="color:var(--txt);padding-bottom:5px">
      <b style="text-align:left">Error máximo en tus puntos</b><b></b></div>
    <table><tr><th>Intervalo</th><th>Error máximo</th>${D.emaModo==="tramos"?"<th>Tramo</th>":""}</tr>
    ${P().puntos.slice(1).map(p=>`<tr>
      <td>${esc(nomTxt(p.nom))}</td><td>± ${fmt(mpeDe(+p.nom||0),3)} s</td>
      ${D.emaModo==="tramos"?`<td>${iTramoDe(+p.nom||0)+1}</td>`:""}</tr>`).join("")}
    </table></div>`;
}

function resultados(){
  const pts=P().puntos, o=pts[0];
  if(!o || o.utc===null || o.cron===null) return null;
  return pts.map((p,i)=>{
    if(i===0) return {i,id:p.id,nom:p.nom,origen:true};
    if(p.utc===null||p.cron===null) return {i,id:p.id,nom:p.nom,vacio:true};
    const dT=(p.utc-o.utc)/1000, dS=(+p.cron)-(+o.cron), e=dS-dT;
    const u=uIntervalo(o,p,dT), U=2*u;   /* el oscilador depende del intervalo */
    const mpe=mpeDe(dT), iT=iTramoDe(dT);
    return {i,id:p.id,nom:p.nom,dT,dS,e,U,u,mpe,iT,
            tramo:D.emaModo==="tramos"?("tramo "+(iT+1)+", "+rangoTxt(iT)):null,
            margen:U>0?mpe/U:null,
            sdia:dT>0?e/dT*86400:null,
            /* Regla de decisión. En aceptación simple el límite de aceptación
               coincide con el de tolerancia y la incertidumbre no entra en la
               decisión: se declara U y se justifica con el margen. Con banda
               de guarda el intervalo de aceptación se reduce en U. */
            apto: D.regla==="guarda" ? (Math.abs(e)+U<=mpe) : (Math.abs(e)<=mpe),
            dudoso: D.regla==="guarda" ? (Math.abs(e)-U<mpe && Math.abs(e)+U>mpe) : false,
            viaFrame:p.viaFrame, fuente:p.fuente, foto:!!IMGS[D.tab+":"+p.id]};
  });
}
/* Veredicto global: un punto fuera manda sobre los no concluyentes. Antes un
   solo punto dudoso tapaba un NO APTO. */
function global(hechos){
  const nAp=hechos.filter(x=>x.apto).length;
  const nNo=hechos.filter(x=>!x.apto&&!x.dudoso).length;
  const nDu=hechos.filter(x=>x.dudoso).length;
  const v = nNo ? "NO APTO" : (nDu ? "NO CONCLUYENTE" : "APTO");
  return {v, nAp, nNo, nDu, n:hechos.length,
          cls: nNo?"v-no":(nDu?"v-na":"v-ok")};
}
const nomTxt=s=>s<60?(fmt(s,s%1?1:0)+" s")
  :(s%60?(Math.floor(s/60)+" min "+fmt(s%60,0)+" s"):(fmt(s/60,0)+" min"));
const etqPunto=(p,i)=>i===0?"Tiempo inicial":nomTxt(p.nom);
/* Los intervalos DEFINIDOS, que no son los puntos vivos de la verificación en
   curso: a esos se les puede haber añadido alguno suelto. */
const txtIntervalos=()=>(P().nomDef||NOM_DEF).map(nomTxt).join(", ");

/* Veredicto de un punto, para mostrarlo en su propia casilla según se teclea. */
function lineaPunto(x, conU=true){
  if(!x||x.origen||x.vacio) return null;
  return {cls:x.dudoso?"v-na":(x.apto?"v-ok":"v-no"),
    txt:"Error "+(x.e>=0?"+":"")+fmt(x.e,3)+" s · máx. ±"+fmt(x.mpe,3)+" s · "+
        (conU?"U ±"+fmt(x.U,4)+" s · ":"")+
        (x.dudoso?"NO CONCLUYENTE":(x.apto?"APTO":"NO APTO"))};
}

/* Recalcula sin rehacer la página, para que teclear la lectura no cierre el
   teclado del móvil ni haga perder el foco del campo. */
function refrescaVivo(){
  const R=resultados()||[];
  for(const x of R){
    const el=document.getElementById("v_"+x.id); if(!el) continue;
    const l=lineaPunto(x);
    if(l){ el.textContent=l.txt; el.className="verdict "+l.cls; el.style.display=""; }
    else el.style.display="none";
  }
  const res=$("#res"); if(res) res.innerHTML=bloqueResultados();
}

/* ------------------------------------------- identificación del dispositivo */
const MARCAS=[[/^SM-/,"Samsung"],[/^Pixel/,"Google"],[/^moto|^XT\d/i,"Motorola"],
  [/^Redmi|^POCO|^M\d{4}/i,"Xiaomi"],[/iPhone|iPad/,"Apple"]];
async function detecta(){
  let model="", plat="", pv="";
  try{
    if(navigator.userAgentData?.getHighEntropyValues){
      const h=await navigator.userAgentData.getHighEntropyValues(["model","platform","platformVersion"]);
      model=h.model||""; plat=h.platform||""; pv=h.platformVersion||"";
    }
  }catch(e){}
  if(!model){
    const m=/Android[^;]*;\s*([^;)]+?)(?:\s+Build|\))/.exec(navigator.userAgent);
    if(m) model=m[1].trim();
  }
  let marca="";
  for(const [re,mk] of MARCAS) if(re.test(model)){ marca=mk; break; }
  return {model, marca, plat, pv,
          txt:[marca,model].filter(Boolean).join(" ")+(plat?" · "+plat+(pv?" "+pv.split(".")[0]:""):"")};
}
let DISP=null;
async function rellenaDispositivo(forzar){
  DISP=await detecta();
  const pr=D.proc.disp;
  if(DISP.txt.trim() && (forzar || !pr.modelo)){
    pr.modelo=[DISP.marca,DISP.model].filter(Boolean).join(" ").trim();
    guarda(); if(D.tab==="disp") pinta();
  }
}

/* ------------------------------------------------------------ vista: fijo */
function pintaFijo(){
  const t=utcAhora(), o=hms(t,".");
  const u=$("#utc"); if(!u) return;
  u.textContent=o.h;
  u.style.color = t===null?"var(--dim)":"var(--txt)";
  let sub;
  if(SYNC.curso) sub="Sincronizando… "+SYNC.curso;
  else if(SYNC.err) sub=SYNC.err;
  else if(SYNC.off===null) sub="Sin sincronizar";
  else sub=o.f+" UTC · "+SYNC.fuente+" · ±"+fmt(SYNC.u,0)+" ms";
  const s=$("#sub"); s.textContent=sub;
  s.style.color = SYNC.err?"var(--bad)":"var(--dim)";
}
function tic(){ pintaFijo(); requestAnimationFrame(tic); }
function crTic(){
  const n=$("#crNum");
  if(n){ n.textContent=crFmt(crElapsed());
         n.style.color = CR.tStop!==null?"var(--warn)":"var(--ok)"; }
  requestAnimationFrame(crTic);
}

/* --------------------------------------------- utilidades de la vista */
const porId = id => P().puntos.find(p=>p.id===id);

function lupa(id){
  const im=IMGS[D.tab+":"+id]; if(!im) return;
  const d=document.createElement("div"); d.id="lupa";
  d.innerHTML=`<img src="${im}" alt="muestra ampliada">
    <div class="btns" style="max-width:320px;width:100%">
      <a href="${im}" download="muestra-${id}.jpg"><button class="p" style="width:100%">Descargar</button></a>
      <button id="lupaX">Cerrar</button></div>`;
  d.addEventListener("click",e=>{ if(e.target===d||e.target.id==="lupaX") d.remove(); });
  document.body.appendChild(d);
}

/* -------------------------------------------------------------- el registro */
function metodoTxt(){
  if(D.tab==="disp") return "Verificación de la base de tiempos del propio dispositivo. El cronómetro integrado de "+
    "la aplicación corre sobre el oscilador del aparato, el mismo del que cuelga su reloj de sistema. Cada muestra "+
    "registra un punto con una consulta propia e independiente a la red, sin lo cual la desviación saldría cero por "+
    "construcción. No se verifican la latencia de los pulsadores de la app de reloj ni el tiempo de reacción del "+
    "operador.";
  if(D.metodoExt==="camara") return "Verificación de cronómetro independiente por fotografía de su display tomada "+
    "por la propia aplicación, que anota el instante UTC del fotograma mediante la marca temporal que el navegador "+
    "expone. Las imágenes se conservan junto a cada punto como muestra de la lectura.";
  if(D.metodoExt==="foto") return "Verificación de cronómetro independiente por fotografía externa que recoge en la "+
    "misma imagen el display del cronómetro en marcha y el reloj UTC en pantalla. La imagen establece la "+
    "simultaneidad, por lo que no intervienen el tiempo de reacción ni el desfase entre pulsaciones.";
  return "Verificación por doble pulsación simultánea de la vuelta del cronómetro y del botón de marcado. El desfase "+
    "entre ambas no se cancela y constituye la contribución dominante.";
}
function datosRegistro(){
  const pr=P(), R=resultados();
  const hechos=R?R.filter(x=>!x.origen&&!x.vacio):[];
  /* El presupuesto del documento se calcula sobre un punto realmente medido,
     no sobre una estimación genérica: si no, la U de la cabecera no coincidía
     con la U de la tabla de resultados del mismo documento. */
  const ptRef = pr.puntos.find(p=>p.utc!==null&&p.uFrame!==undefined)
             || pr.puntos.find(p=>p.utc!==null) || null;
  /* El presupuesto se declara en el intervalo más largo comprobado, que es el
     caso peor porque el término del oscilador crece con el tiempo. */
  const dTref = hechos.length ? hechos[hechos.length-1].dT
              : Math.max(1,...pr.puntos.map(p=>+p.nom||0));
  const pres = presupuesto(ptRef, ptRef, dTref);
  return {pr, R, hechos, o:pr.puntos[0], g:hechos.length?global(hechos):null,
          fecha:isoUtc(utcAhora()??Date.now()), ptRef, dTref,
          comps:pres.filas, uPt:pres.uPt, uInt:pres.uInt};
}
function registroHtml(){
  const {pr,R,hechos,o,g,fecha,comps,uPt,uInt,dTref}=datosRegistro();
  const si=b=>b?"sí":"NO";
  const F=(SYNC.fuentes||[]);
  const disp=dispersion();
  const vias=[...new Set(hechos.map(x=>x.viaFrame).filter(Boolean))];
  return `
  <h3>Registro de verificación de cronómetro</h3>
  <div class="meta">Pyroadvice T.S — verificación interna de equipo de medida · generado ${esc(fecha)}</div>

  <h4>Equipo verificado</h4>
  <table>
    <tr><th>Código / identificación</th><td>${esc(pr.equipo||"—")}</td>
        <th>Marca y modelo</th><td>${esc(pr.modelo||"—")}</td></tr>
    <tr><th>Número de serie</th><td>${esc(pr.serie||"—")}</td>
        <th>Resolución del display</th><td class="n">${fmt(pr.resol,3)} s</td></tr>
    <tr><th>Operador</th><td>${esc(D.operador||"—")}</td>
        <th>Fecha y hora UTC</th><td class="n">${esc(fecha)}</td></tr>
  </table>

  <h4>Método</h4>
  <p style="margin:4px 0">${esc(metodoTxt())}</p>
  ${vias.length?`<p class="meta" style="margin:4px 0">Marca temporal del fotograma empleada:
    ${vias.map(v=>esc(v+" ("+VIA_TXT[v]+")")).join("; ")}.
    ${vias.some(v=>v!=="captureTime")?"<b>Alguna muestra no usó captureTime: en ese caso el instante anotado está "+
      "posterior a la captura real por el retardo de la tubería de vídeo, que es un sesgo no acotado por la "+
      "incertidumbre declarada.</b>":""}</p>`:""}
  <p style="margin:4px 0">Todos los puntos se comparan contra un tiempo inicial común.
  ${D.tab==="disp"
    ? "Cada muestra lleva su propia sincronización, con desfases medidos independientes, por lo que la "+
      "incertidumbre de la referencia entra dos veces en el intervalo y constituye la contribución dominante."
    : "Las capturas se fechan todas con el mismo desfase medido, de modo que éste se cancela al restar y no "+
      "contribuye a la incertidumbre del intervalo: a la referencia solo se le exige estabilidad durante el "+
      "ensayo, no exactitud. Lo que sí contribuye, y figura en el presupuesto, es la marcha del oscilador del "+
      "propio dispositivo durante el ensayo, que actúa aquí como patrón de trabajo."}</p>

  <h4>Referencia horaria</h4>
  <table>
    <tr><th>Servidor</th><th>Método de lectura</th><th>Estado</th><th class="n">u</th><th>Adoptado</th></tr>
    ${F.length?F.map(d=>`<tr><td>${esc(d.n)}</td>
      <td>${d.via==="segundo"?"cambio de segundo":"lectura directa"}</td>
      <td>${d.ok?d.sondeos+" sondeos":"sin respuesta: "+esc(d.err||"—")}</td>
      <td class="n">${d.u===null?"—":"± "+fmt(d.u,0)+" ms"}</td>
      <td>${d.n===SYNC.fuente?"sí":"no"}</td></tr>`).join("")
      :`<tr><td colspan="5">Sin sincronización registrada.</td></tr>`}
  </table>
  <p class="meta" style="margin:4px 0">Se consultan todas y se adopta la de menor incertidumbre.
  ${disp!==null?"Dispersión entre servidores: ± "+fmt(disp,0)+" ms, que acota el acuerdo entre fuentes independientes.":""}
  La hora legal española es la escala UTC(ROA) del Real Instituto y Observatorio de la Armada, difundida por NTP y
  NTS; un navegador no puede emplear esos protocolos, por lo que esta verificación no se apoya en ella.</p>

  <h4>Criterio de aceptación</h4>
  ${D.emaModo==="tramos"
    ? `<p style="margin:4px 0">Error máximo admisible (EMA) definido por tramos del intervalo comprobado T:</p>
       <table><tr><th>Tramo</th><th>Rango de T</th><th>Error máximo admisible</th></tr>
       ${tramos().map((t,i)=>`<tr><td>${i+1}</td><td>${esc(rangoTxt(i))}</td>
         <td>${esc(tramoTxt(t))}</td></tr>`).join("")}</table>`
    : `<p style="margin:4px 0">Error máximo admisible (EMA) = ${esc(emaTxt())}, con T el intervalo comprobado.</p>`}
  <p style="margin:4px 0">Margen mínimo exigido entre tolerancia e incertidumbre (TUR): ${fmt(D.tur,0)}:1.
  <b>Criterio interno, no requisito normativo.</b></p>
  <p style="margin:4px 0"><b>Regla de decisión aplicada:</b> ${D.regla==="simple"
    ? "aceptación simple. El límite de aceptación coincide con el de tolerancia y la incertidumbre de medida no se "+
      "descuenta al decidir. La incertidumbre expandida U se declara igualmente en la tabla de resultados, junto con "+
      "el margen frente a la tolerancia, porque es lo que justifica que la regla sea aplicable."
    : "binaria con banda de guarda. El intervalo de aceptación se reduce en U: un punto se declara apto solo si "+
      "|error| + U queda dentro del error máximo admisible, y no concluyente si el intervalo ±U cruza el límite."}
  Margen conseguido en el intervalo más largo comprobado: ${fmt(mpeDe(dTref)/(2*uInt),1)}:1.</p>

  <h4>Presupuesto de incertidumbre</h4>
  <p class="meta" style="margin:4px 0">Declarado en el intervalo más largo comprobado, ${fmt(dTref,0)} s, que es el
  caso más desfavorable. Las contribuciones por punto entran dos veces, una por el tiempo inicial y otra por el
  punto comparado.</p>
  <table>
    <tr><th>Contribución</th><th class="n">u (s)</th><th>Ámbito</th></tr>
    ${comps.map(c=>`<tr><td>${esc(c.t)}</td><td class="n">${fmt(c.u,4)}</td>
      <td>${c.amb==="punto"?"por punto":"del intervalo"}</td></tr>`).join("")}
    <tr><th>u por punto</th><td class="n">${fmt(uPt,4)}</td><td></td></tr>
    <tr><th>u del intervalo</th><td class="n">${fmt(uInt,4)}</td><td></td></tr>
    <tr><th>U del intervalo (k = 2)</th><td class="n">${fmt(2*uInt,4)}</td><td></td></tr>
  </table>

  <h4>Resultados</h4>
  ${R?`<p style="margin:4px 0">Tiempo inicial: UTC ${esc(isoUtc(o.utc))}, cronómetro ${fmt(o.cron,3)} s.</p>
  <table>
    <tr><th>Intervalo</th><th class="n">Referencia ΔT (s)</th><th class="n">Cronómetro ΔS (s)</th>
        <th class="n">Error (s)</th><th class="n">U (k=2)</th><th class="n">EMA (s)</th>
        ${D.emaModo==="tramos"?"<th>Tramo</th>":""}<th>Veredicto</th><th>Muestra</th></tr>
    ${hechos.map(x=>`<tr>
      <td>${esc(nomTxt(x.nom))}</td><td class="n">${fmt(x.dT,3)}</td><td class="n">${fmt(x.dS,3)}</td>
      <td class="n">${x.e>=0?"+":""}${fmt(x.e,3)}</td><td class="n">± ${fmt(x.U,4)}</td>
      <td class="n">± ${fmt(x.mpe,3)}</td>
      ${D.emaModo==="tramos"?`<td>${x.iT+1}</td>`:""}
      <td>${x.dudoso?"NO CONCLUYENTE":(x.apto?"APTO":"NO APTO")}</td>
      <td>${x.foto?"muestra-"+esc(x.id)+".jpg":"—"}</td></tr>`).join("")}
  </table>
  ${g?`<div class="vg">Veredicto global: ${g.v} — ${g.nAp} de ${g.n} puntos dentro del criterio${
      g.nNo?", "+g.nNo+" fuera":""}${g.nDu?", "+g.nDu+" no concluyentes":""}</div>`:""}`
  :`<p style="margin:4px 0">Sin datos suficientes.</p>`}

  <h4>Comprobación funcional</h4>
  <table>
    <tr><th>Comprobación</th><th>Resultado</th></tr>
    <tr><td>Batería con carga suficiente</td><td>${si(pr.func.bateria)}</td></tr>
    <tr><td>Segmentos del display legibles</td><td>${si(pr.func.display)}</td></tr>
    <tr><td>Arranque, parada, vuelta y puesta a cero responden</td><td>${si(pr.func.pulsadores)}</td></tr>
    <tr><td>Puesta a cero correcta y conteo continuo</td><td>${si(pr.func.cero)}</td></tr>
  </table>

  <h4>Observaciones</h4>
  <p style="margin:4px 0">${esc(pr.obs||"—")}</p>

  <h4>Alcance y limitaciones</h4>
  <ol>
    <li>Verificación interna. <b>No es un certificado de calibración trazable al patrón nacional</b>, que solo puede
    emitir un laboratorio acreditado.</li>
    <li>Los puntos comprobados cubren el rango habitual de uso. <b>El resultado no se extrapola fuera de ese
    rango</b>: no acredita la marcha del oscilador en periodos largos, que exigiría un ensayo de varias horas.</li>
    <li>En intervalos de segundos o minutos la deriva del oscilador es despreciable frente a la resolución del
    display: lo que se acredita es el comportamiento del instrumento tal como se usa.</li>
    <li>En medidas con arranque y parada manuales la contribución dominante es el tiempo de reacción del operador,
    del orden de 0,2 s, muy superior al error aquí verificado. Esa contribución pertenece al presupuesto de la
    medida, no al del instrumento.</li>
    ${D.tab==="ext"?`<li>Las imágenes citadas en la tabla de resultados acompañan a este registro como muestra de
    cada lectura.</li>`:""}
  </ol>

  <div class="firma">
    <div>Realizado por — ${esc(D.operador||"")}</div>
    <div>Fecha y firma</div>
  </div>`;
}
function registroMd(){
  const {pr,R,hechos,o,g,fecha,comps,uPt,uInt,dTref}=datosRegistro();
  const si=b=>b?"sí":"NO", L=[];
  L.push("# Registro de verificación de cronómetro","",
    "Pyroadvice T.S — verificación interna de equipo de medida. Generado "+fecha,"",
    "| | |","|---|---|",
    "| Código / identificación | "+(pr.equipo||"—")+" |",
    "| Marca y modelo | "+(pr.modelo||"—")+" |",
    "| Número de serie | "+(pr.serie||"—")+" |",
    "| Resolución del display | "+fmt(pr.resol,3)+" s |",
    "| Operador | "+(D.operador||"—")+" |",
    "| Fecha y hora UTC | "+fecha+" |","",
    "## Método","",metodoTxt(),"",
    "Todos los puntos se comparan contra un tiempo inicial común. "+(D.tab==="disp"
      ? "Cada muestra lleva su propia sincronización, con desfases medidos independientes, por lo que la\nincertidumbre de la referencia entra dos veces en el intervalo y constituye la contribución dominante."
      : "Las capturas se fechan todas con el mismo desfase medido, de modo que éste se cancela al\nrestar y no contribuye a la incertidumbre del intervalo: a la referencia solo se le exige estabilidad\ndurante el ensayo, no exactitud. Lo que sí contribuye es la marcha del oscilador del propio dispositivo,\nque actúa aquí como patrón de trabajo."),"",
    "### Referencia horaria","",
    "| Servidor | Método | Estado | u | Adoptado |","|---|---|---|---|---|",
    ...((SYNC.fuentes||[]).map(d=>"| "+d.n+" | "+(d.via==="segundo"?"cambio de segundo":"lectura directa")+" | "+
      (d.ok?d.sondeos+" sondeos":"sin respuesta: "+(d.err||"—"))+" | "+
      (d.u===null?"—":"± "+fmt(d.u,0)+" ms")+" | "+(d.n===SYNC.fuente?"sí":"no")+" |")),
    "","Se consultan todas y se adopta la de menor incertidumbre."+
      (dispersion()!==null?" Dispersión entre servidores: ± "+fmt(dispersion(),0)+" ms.":""),
    "La hora legal española es la escala UTC(ROA) del Real Instituto y Observatorio de la Armada, difundida por NTP",
    "y NTS; un navegador no puede emplear esos protocolos, por lo que esta verificación no se apoya en ella.","",
    "## Criterio de aceptación","");
  if(D.emaModo==="tramos")
    L.push("Error máximo admisible (EMA) definido por tramos del intervalo comprobado T:","",
      "| Tramo | Rango de T | Error máximo admisible |","|---|---|---|",
      ...tramos().map((t,i)=>"| "+(i+1)+" | "+rangoTxt(i)+" | "+tramoTxt(t)+" |"),"");
  else
    L.push("EMA = "+emaTxt()+", con T el intervalo comprobado.","");
  L.push("Margen mínimo exigido entre tolerancia e incertidumbre (TUR): "+fmt(D.tur,0)+":1.",
    "Criterio interno, no requisito normativo.","",
    "**Regla de decisión aplicada:** "+(D.regla==="simple"
      ? "aceptación simple. El límite de aceptación coincide con el de tolerancia y la incertidumbre de medida\nno se descuenta al decidir. La incertidumbre expandida U se declara igualmente en la tabla de resultados,\njunto con el margen frente a la tolerancia, porque es lo que justifica que la regla sea aplicable."
      : "binaria con banda de guarda. El intervalo de aceptación se reduce en U: un punto se declara apto\nsolo si |error| + U queda dentro del error máximo admisible, y no concluyente si el intervalo ±U cruza el\nlímite.")+
      " Margen conseguido en el intervalo más largo comprobado: "+fmt(mpeDe(dTref)/(2*uInt),1)+":1.","",
    "## Presupuesto de incertidumbre","",
    "Declarado en el intervalo más largo comprobado, "+fmt(dTref,0)+" s, que es el caso más desfavorable. Las",
    "contribuciones por punto entran dos veces, una por el tiempo inicial y otra por el punto comparado.","",
    "| Contribución | u (s) | Ámbito |","|---|---|---|",
    ...comps.map(c=>"| "+c.t+" | "+fmt(c.u,4)+" | "+(c.amb==="punto"?"por punto":"del intervalo")+" |"),
    "| u por punto | "+fmt(uPt,4)+" | |",
    "| u del intervalo | "+fmt(uInt,4)+" | |",
    "| U del intervalo (k = 2) | "+fmt(2*uInt,4)+" | |","",
    "## Resultados","");
  if(R){
    L.push("Tiempo inicial: UTC "+isoUtc(o.utc)+", cronómetro "+fmt(o.cron,3)+" s.","",
      "| Intervalo | Referencia ΔT (s) | Cronómetro ΔS (s) | Error (s) | U (k=2) | EMA (s) |"+
        (D.emaModo==="tramos"?" Tramo |":"")+" Veredicto | Muestra |",
      "|---|---|---|---|---|---|"+(D.emaModo==="tramos"?"---|":"")+"---|---|");
    hechos.forEach(x=>L.push("| "+nomTxt(x.nom)+" | "+fmt(x.dT,3)+" | "+fmt(x.dS,3)+" | "+
      (x.e>=0?"+":"")+fmt(x.e,3)+" | ± "+fmt(x.U,4)+" | ± "+fmt(x.mpe,3)+" | "+
      (D.emaModo==="tramos"?(x.iT+1)+" | ":"")+
      (x.dudoso?"NO CONCLUYENTE":(x.apto?"APTO":"NO APTO"))+" | "+
      (x.foto?"muestra-"+x.id+".jpg":"—")+" |"));
    if(g) L.push("","**Veredicto global: "+g.v+"** ("+g.nAp+" de "+g.n+" puntos dentro del criterio"+
      (g.nNo?", "+g.nNo+" fuera":"")+(g.nDu?", "+g.nDu+" no concluyentes":"")+").","");
  } else L.push("Sin datos suficientes.","");
  L.push("## Comprobación funcional","","| Comprobación | Resultado |","|---|---|",
    "| Batería con carga suficiente | "+si(pr.func.bateria)+" |",
    "| Segmentos del display legibles | "+si(pr.func.display)+" |",
    "| Arranque, parada, vuelta y puesta a cero responden | "+si(pr.func.pulsadores)+" |",
    "| Puesta a cero correcta y conteo continuo | "+si(pr.func.cero)+" |","",
    "## Observaciones","",(pr.obs||"—"),"",
    "## Alcance y limitaciones","",
    "1. Verificación interna. **No es un certificado de calibración trazable al patrón nacional**, que solo puede",
    "   emitir un laboratorio acreditado.",
    "2. Los puntos comprobados cubren el rango habitual de uso. **El resultado no se extrapola fuera de ese rango**:",
    "   no acredita la marcha del oscilador en periodos largos, que exigiría un ensayo de varias horas.",
    "3. En intervalos de segundos o minutos la deriva del oscilador es despreciable frente a la resolución del",
    "   display: lo que se acredita es el comportamiento del instrumento tal como se usa.",
    "4. En medidas con arranque y parada manuales la contribución dominante es el tiempo de reacción del operador,",
    "   del orden de 0,2 s, muy superior al error aquí verificado. Esa contribución pertenece al presupuesto de la",
    "   medida, no al del instrumento.","");
  if(D.tab==="ext") L.push("5. Las imágenes citadas en la tabla acompañan a este registro como muestra de cada lectura.","");
  return L.join("\n");
}
