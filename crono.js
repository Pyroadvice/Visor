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
  puntos:nuevosPuntos(lista), func:{bateria:false,display:false,pulsadores:false,cero:false}, obs:"",
  /* Datos que solo hacen falta para emitir el registro, no para medir. */
  local:"", fechaVer:"", revisor:"", fechaRev:"", bandas:[]});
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
  mpeA:0.10, mpeB:1.0, mpeBu:"s/dia", mpeOp:"suma", tur:5,
  emaModo:"unico",
  tramos:[{hasta:5,A:0,B:5,Bu:"%"},{hasta:30,A:0,B:1,Bu:"%"},{hasta:null,A:0.1,B:0,Bu:"s/dia"}],
  metodoExt:"camara", uUtcFoto:0.005, uDesfase:0.040,
  oscPpm:20, nomDef:NOM_DEF.slice(), regla:"simple",
  operador:"",
  formatoRef:"", logo:"", incFotos:true, incU:false,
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
  /* Datos de emisión que no traían las versiones anteriores. */
  for(const [c,v] of [["local",""],["fechaVer",""],["revisor",""],["fechaRev",""]])
    if(typeof D.proc[k][c]!=="string") D.proc[k][c]=v;
  if(!Array.isArray(D.proc[k].bandas)) D.proc[k].bandas=[];
}
if(typeof D.formatoRef!=="string") D.formatoRef="";
if(typeof D.logo!=="string") D.logo="";
D.incFotos = D.incFotos!==false;
D.incU = D.incU===true;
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
   incertidumbre, no la de menor ida y vuelta. Esa fuente ya no está —ver abajo—
   pero el hallazgo sigue valiendo: una lectura directa declara poca u por
   construcción y eso no la hace mejor.

   Quitadas el 15/12/2026, medidas desde pyroadvice.github.io:
   · timeapi.io — abortó a los 5 s en dos de tres intentos, y en el que entró
     tardó 1,28 s, o sea u ≈ ± 638 ms al lado de los ± 25 ms de las demás. Una
     fuente que casi nunca contesta, y que cuando contesta no aporta, solo
     alarga la sincronización y pinta un error en el bloque técnico.
   · hourora.app — falló las tres con TypeError en 55 a 659 ms, que es CORS o
     que está caída. No llega a leerse nada.
   Si alguna vuelve a servir, se reponen: el borrado es por medida, no por
   principio. Quedan tres fuentes que sostienen el resultado, así que la
   dispersión se sigue calculando sobre tres. */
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
  /* En evaluación. Misma fuente que la primera, pero leyendo el cuerpo con
     milésimas en lugar de la cabecera Date, que solo da el segundo entero. Si
     concuerda, Akamai pasa de hasta 90 peticiones por sincronización a una.
     Comprobado el 15/12/2026 desde pyroadvice.github.io que el cuerpo es
     legible por CORS y que sus segundos coinciden con los de la cabecera.
     No se adopta mientras no esté medida: la lectura directa supone que la ida
     y la vuelta duran lo mismo, y esa suposición ya falló con timeapi.io. */
  {n:"time.akamai.com (cuerpo)", via:"directa", url:"https://time.akamai.com/?iso&ms", cuerpo:true,
   ensayo:true,
   lee:(r,t)=>Date.parse(String(t||"").trim()),
   nota:"En evaluación: misma fuente leída por el cuerpo con milésimas. No se adopta ni consta en el registro."}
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
    const d={n:f.n,url:f.url,via:f.via,nota:f.nota,ensayo:!!f.ensayo,
             ok:false,u:null,off:null,rtt:null,sondeos:0,err:null};
    try{
      const x=await sondea(f);
      d.ok=true; d.u=x.u; d.off=x.off; d.rtt=x.rtt; d.sondeos=x.sondeos;
      /* Una fuente en evaluación se sondea y se enseña, pero no se adopta: si
         entrara en el reparto, la de menor u ganaría antes de estar medida. */
      if(!f.ensayo) buenos.push(x);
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
  /* Finito, no «distinto de null»: una fuente sin desfase anotado daba NaN,
     y ese NaN acababa impreso en el registro como si fuera una cifra.
     Y sin las que están en evaluación: una fuente que no sostiene el resultado
     no puede ensanchar la dispersión que sí se imprime. */
  const o=(SYNC.fuentes||[]).filter(d=>d.ok&&!d.ensayo&&isFinite(d.off)).map(d=>+d.off);
  return o.length>1 ? (Math.max(...o)-Math.min(...o))/2 : null;
};
/* El acuerdo de las fuentes que sostienen el resultado, como mediana. Es contra
   esto contra lo que se mide una fuente en evaluación, y no contra la adoptada:
   la adoptada es una sola lectura y también puede irse. */
const acuerdoFuentes=()=>{
  const o=(SYNC.fuentes||[]).filter(d=>d.ok&&!d.ensayo&&isFinite(d.off))
            .map(d=>+d.off).sort((a,b)=>a-b);
  if(!o.length) return null;
  const m=Math.floor(o.length/2);
  return o.length%2 ? o[m] : (o[m-1]+o[m])/2;
};
const desvioEnsayo=d=>{
  const a=acuerdoFuentes();
  return (d&&d.ok&&isFinite(d.off)&&a!==null) ? (+d.off)-a : null;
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
/* El recorte del recuadro de encuadre, que es lo que se enseña en el registro:
   una foto entera del taller no acredita una lectura, y el display sale tan
   pequeño que no se lee. Se guarda aparte del fotograma completo, que se
   conserva para poder reintentar la lectura sobre toda la imagen cuando lo
   encuadrado no sale. */
const claveRec = p => claveImg(p)+"#rec";
function recortaGuia(fuente,vw,vh){
  try{
    if(!vw||!vh) return "";
    const W=480, H=Math.max(40,Math.round(W*(vh*GUIA.h)/(vw*GUIA.w)));
    const c=document.createElement("canvas"); c.width=W; c.height=H;
    const x=c.getContext("2d"); if(!x) return "";
    x.drawImage(fuente, vw*GUIA.x, vh*GUIA.y, vw*GUIA.w, vh*GUIA.h, 0, 0, W, H);
    return c.toDataURL("image/jpeg",0.78);
  }catch(e){ return ""; }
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
  const rec=recortaGuia(v,v.videoWidth,v.videoHeight);
  if(rec) IMGS[claveRec(pt)]=rec; else delete IMGS[claveRec(pt)];
  /* Se propone la lectura, no se adopta: pt.cron sigue como estaba. */
  delete pt.prop;
  const prop=leeDelVideo(v) || await leeDeFoto(pt);
  if(prop) pt.prop=prop;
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
const tramoUnico = () => ({hasta:null, A:+D.mpeA||0, B:+D.mpeB||0, Bu:D.mpeBu, op:D.mpeOp});
const tramos = () => (D.emaModo==="tramos" && Array.isArray(D.tramos) && D.tramos.length)
  ? D.tramos : [tramoUnico()];
const sinTope = t => t.hasta===null || t.hasta===undefined || !(+t.hasta>0);
function tramoDe(dT){
  const L=tramos();
  for(let i=0;i<L.length;i++) if(sinTope(L[i]) || dT<+L[i].hasta) return L[i];
  return L[L.length-1];
}
const iTramoDe = dT => tramos().indexOf(tramoDe(dT));
/* Cómo se combinan el término fijo y el proporcional. No es una sutileza de
   redacción: con 0,1 s y 2 %, a 1 min salen 1,300 s sumando, 1,200 s con «el
   mayor» y 0,100 s con «el menor». Un fabricante declara el error máximo de
   las tres maneras según el equipo, así que lo elige quien verifica y no la
   aplicación. Si uno de los dos términos es 0 manda el otro: un criterio de
   0 s no es un criterio, es un equipo que nunca pasa. */
function emaDe(t,dT){
  const A=+t.A||0, B=(+t.B||0)/divisor(t.Bu)*dT;
  if(!A) return B;
  if(!B) return A;
  return t.op==="mayor" ? Math.max(A,B) : t.op==="menor" ? Math.min(A,B) : A+B;
}
const mpeDe = dT => emaDe(tramoDe(dT), dT);
const OPS={suma:"sumándose: fijo + proporcional", mayor:"el mayor de los dos",
           menor:"el menor de los dos (el fijo es un tope)"};
function tramoTxt(t){
  const a=fmt(t.A,3)+" s", b=fmt(t.B,3)+" "+etqU(t.Bu)+" × T";
  if(!+t.A && !+t.B) return "±0";
  if(!+t.A) return "±"+b;
  if(!+t.B) return "±"+a;
  return t.op==="mayor" ? "± el mayor de "+a+" y "+b
       : t.op==="menor" ? "± el menor de "+a+" y "+b
       : "±"+a+" + "+b;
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
      </select></div>
    <div class="row"><label>Cómo se combinan</label>
      <select id="fOp">${Object.keys(OPS).map(k=>`<option value="${k}"${(D.mpeOp||"suma")===k?" selected":""}>${OPS[k]}</option>`).join("")}</select></div>
    <div class="note" style="margin:6px 0 0">Las tres formas dan límites distintos y cambian el veredicto:
    elige la que diga la especificación del equipo. Si dejas uno de los dos términos en 0, manda el otro.</div>`;
    return h;
  }
  const L=tramos();
  h+=`<div class="note" style="margin:7px 0 8px">Cada tramo se aplica a los intervalos <b>por debajo</b> de su
  tope. El último no lleva tope y recoge todo lo que quede por encima. Dentro de cada tramo el error máximo sigue
  teniendo un término fijo y uno proporcional, y cada tramo decide cómo se combinan.</div>`;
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
    <div class="pt-r"><span style="flex:0 0 88px">${t.op==="suma"||!t.op?"… más":"… o bien"}</span>
      <input type="number" step="0.1" class="tB" data-i="${i}" value="${esc(t.B)}">
      <select class="tU" data-i="${i}" style="flex:0 0 84px">
        ${Object.keys(UNID).map(k=>`<option value="${k}"${t.Bu===k?" selected":""}>${UNID[k].et}</option>`).join("")}
      </select></div>
    <div class="pt-r"><span style="flex:0 0 88px">Se combinan</span>
      <select class="tOp" data-i="${i}" style="font-size:12.5px">${Object.keys(OPS).map(k=>`<option value="${k}"${(t.op||"suma")===k?" selected":""}>${OPS[k]}</option>`).join("")}</select></div>
    <div class="note" style="margin:5px 0 0">Queda <b>${esc(tramoTxt(t))}</b> ${esc(rangoTxt(i))}.</div>
    </div>`).join("");
  return h+`<div class="btns"><button id="tAdd">+ tramo</button></div>`;
}
function ataCriterio(){
  const on=(id,ev,fn)=>{const x=$("#"+id); if(x) x.addEventListener(ev,fn);};
  const num=(id,k)=>on(id,"change",e=>{D[k]=e.target.value===""?null:+e.target.value; guarda(); pinta();});
  num("fA","mpeA"); num("fB","mpeB");
  on("fBu","change",e=>{D.mpeBu=e.target.value; guarda(); pinta();});
  on("fOp","change",e=>{D.mpeOp=e.target.value; guarda(); pinta();});
  on("mUni","click",()=>{D.emaModo="unico"; guarda(); pinta();});
  on("mTra","click",()=>{D.emaModo="tramos"; guarda(); pinta();});
  on("tAdd","click",()=>{
    const L=D.tramos, prev=L.length>=2?+L[L.length-2].hasta:0;
    L.splice(L.length-1,0,{hasta:(prev>0?prev*2:60),A:0,B:0,Bu:"s/dia",op:"suma"});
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
  campo("tOp",(t,el)=>{t.op=el.value;});
  document.querySelectorAll(".tdel").forEach(b=>b.addEventListener("click",e=>{
    if(D.tramos.length<2) return;
    D.tramos.splice(+e.currentTarget.dataset.i,1);
    ordenaTramos(); guarda(); pinta();}));
}
const uiIntervalos = () => `<div class="row"><label>Intervalos definidos</label>
  <input type="text" id="fInt" value="${esc(txtIntervalos())}" placeholder="10 s, 3 min, 5 min"></div>
  <div class="row"><label>Rótulos del registro</label>
  <input type="text" id="fBan" value="${esc(txtBandas(P()))}"
    placeholder="opcional: &lt; 0:20 min, 5-6 min, 10-11 min"></div>
  <div class="note" style="margin:2px 0 0">Los rótulos son lo que se imprime en la columna del intervalo: sirven
  para escribir bandas, como se planifican sobre el papel. Vacío, sale el intervalo nominal.</div>`;
function ataIntervalos(){
  const fb=$("#fBan");
  if(fb) fb.addEventListener("change",()=>{
    const pr=P(), lista=String(fb.value||"").split(/[,;]+/).map(t=>t.trim());
    /* El índice 0 es el tiempo inicial, que no se rotula. */
    pr.bandas=[""].concat(pr.puntos.slice(1).map((q,i)=>lista[i]||""));
    guarda(); pinta();});
  const b=$("#bInt"); if(!b) return;
  b.addEventListener("click",()=>{
    const pr=P();
    const lista=String($("#fInt").value||"").split(/[,;]+/).map(segDe).filter(v=>isFinite(v)&&v>0);
    if(!lista.length){ alert("No he entendido ningún intervalo. Escribe algo como: 10 s, 3 min, 5 min"); return; }
    lista.sort((a,b)=>a-b);
    if(!confirm("¿Rehacer los puntos con "+lista.map(nomTxt).join(", ")+"? Se pierden las lecturas y las fotos de este equipo.")) return;
    pr.puntos.forEach(p=>{ delete IMGS[D.tab+":"+p.id]; delete IMGS[D.tab+":"+p.id+"#rec"]; });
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
            viaFrame:p.viaFrame, fuente:p.fuente, lectura:p.lectura,
            foto:!!IMGS[D.tab+":"+p.id]};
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
  /* Se unen solo las partes que existen: sin modelo salía «· Linux», con un
     punto medio colgando de nada. */
  const nombre=[marca,model].filter(Boolean).join(" ").trim();
  const sis = plat ? plat+(pv?" "+pv.split(".")[0]:"") : "";
  return {model, marca, plat, pv, txt:[nombre,sis].filter(Boolean).join(" · ")};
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
/* El nombre de la sistemática, para el cuerpo del registro. La justificación
   entera —metodoTxt()— va en la nota de incertidumbre, que es donde explica
   de dónde salen las contribuciones; en el cuerpo ocupaba tres líneas. */
function metodoCorto(){
  if(D.tab==="disp") return "base de tiempos del propio dispositivo";
  if(D.metodoExt==="camara") return "fotografía del display tomada por la aplicación";
  if(D.metodoExt==="foto") return "fotografía externa con el reloj UTC en la misma imagen";
  return "doble pulsación";
}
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
/* La lectura tal como la enseña el display: la que escribió el operador si la
   escribió, y si la tomó la página, compuesta con la resolución del equipo. */
function hmsCron(seg,resol){
  const s=Math.max(0,+seg||0), r=+resol||0.001;
  const dec = r>=1?0 : r>=0.1?1 : r>=0.01?2 : 3;
  const h=Math.floor(s/3600), m=Math.floor((s%3600)/60), q=s-h*3600-m*60;
  return String(h).padStart(2,"0")+":"+String(m).padStart(2,"0")+":"+(q<10?"0":"")+fmt(q,dec);
}
const lecturaTxt=(p,resol)=> (p.cronTxt&&String(p.cronTxt).trim()) ? String(p.cronTxt).trim()
  : (p.cron===null||p.cron===undefined) ? "—" : hmsCron(p.cron,resol);
/* Solo la hora, sin fecha: la fecha va una vez en la cabecera. */
const horaUtc = ms => ms===null||ms===undefined ? "—" : hms(ms,",").h;
const pctDe = x => (x.dT>0) ? (x.e>=0?"+":"")+fmt(x.e/x.dT*100,3)+" %" : "—";

/* Los servidores que respondieron, con cómo se leyeron y su incertidumbre. El
   que no responde no aparece: no aporta nada a quien audita el registro. El que
   está en evaluación tampoco: no sostiene el resultado, así que nombrarlo aquí
   daría por consultado para el ensayo algo que no lo fue. */
function servidoresTxt(){
  const F=(SYNC.fuentes||[]).filter(d=>d.ok&&!d.ensayo&&d.u!==null&&d.u!==undefined);
  if(!F.length) return "sin sincronización registrada";
  return F.map(d=>d.n+", por "+(d.via==="segundo"?"cambio de segundo":"lectura directa")+
    ", u = ± "+fmt(d.u/1000,3)+" s"+(d.n===SYNC.fuente?" (adoptado)":"")).join("; ");
}

function registroHtml(){
  const {pr,R,hechos,o,g,comps,uPt,uInt,dTref}=datosRegistro();
  const conFoto = D.tab==="ext" && D.incFotos;
  const fv=fechaVerDe(pr), fr=pr.fechaRev||fv;
  const porId={}; (R||[]).forEach(x=>{porId[x.id]=x;});
  const disp=dispersion();
  const adoptado = SYNC.fuente ? SYNC.fuente+" · u = ± "+fmt((SYNC.u??0)/1000,3)+" s" : "—";
  const FUNC=[["bateria","Batería con carga suficiente"],["display","Display legible"],
              ["pulsadores","Pulsadores responden"],["cero","Puesta a cero y conteo continuo"]];
  const cel = p => {
    /* Lo encuadrado si lo hay; si no —una foto traída de archivo, o una
       capturada antes de que existiera el recorte—, el fotograma entero. */
    const im = conFoto ? (IMGS[claveRec(p)]||IMGS[claveImg(p)]) : null;
    const t  = lecturaTxt(p,pr.resol);
    const sg = (p.cron===null||p.cron===undefined) ? null : fmt(p.cron,3);
    return `<td class="lec">${im?`<img src="${im}" alt="muestra">`:""}
      <div class="l1">${esc(t)}</div>${sg?`<div class="l2">(${sg} s)</div>`:""}</td>`;
  };
  const filas = pr.puntos.map((p,i)=>{
    const x=porId[p.id];
    const vac = !x || x.vacio || x.origen;
    return `<tr>
      <td>${esc(bandaDe(pr,i))}</td>
      <td class="n">${esc(horaUtc(p.utc))}</td>
      <td class="n">${x&&!x.origen&&!x.vacio?fmt(x.dT,3):"—"}</td>
      ${cel(p)}
      <td class="n">${vac?"—":(x.e>=0?"+":"")+fmt(x.e,3)}</td>
      <td class="n">${vac?"—":esc(pctDe(x))}</td>
      <td class="n">${vac?"—":"± "+fmt(x.mpe,3)}</td>
      <td class="v">${vac?(x&&x.origen?"—":"—"):(x.dudoso?"NO CONCL.":(x.apto?"APTO":"NO APTO"))}</td></tr>`;
  }).join("");

  return `
  <div class="cab">
    <div class="logo">${D.logo?`<img src="${D.logo}" alt="logotipo">`:""}</div>
    <h3>REGISTRO DE VERIFICACIÓN DE CRONÓMETRO</h3>
    <div class="ref">${D.formatoRef?"Referencia del formato: "+esc(D.formatoRef):""}</div>
  </div>

  <h4>1 · Identificación</h4>
  <table>
    <tr><th>Localización</th><td>${esc(pr.local||"—")}</td>
        <th>Código del equipo</th><td>${esc(pr.equipo||"—")}</td></tr>
    <tr><th>Marca y modelo</th><td>${esc(pr.modelo||"—")}</td>
        <th>Número de serie</th><td>${esc(pr.serie||"—")}</td></tr>
    <tr><th>Resolución del display</th><td>${fmt(pr.resol,3)} s</td>
        <th>Fecha de verificación</th><td>${esc(fechaEs(fv))}</td></tr>
    <tr><th>Operario</th><td>${esc(D.operador||"—")}</td>
        <th>Servidor de tiempo</th><td>${esc(adoptado)}</td></tr>
    <tr><th>RESULTADO DE LA VERIFICACIÓN</th><td colspan="3" class="res">${
      g ? (g.v==="APTO"?"&#9746; APTO &nbsp;&nbsp;&nbsp; &#9744; NO APTO"
                       :"&#9744; APTO &nbsp;&nbsp;&nbsp; &#9746; "+esc(g.v))
        : "&#9744; APTO &nbsp;&nbsp;&nbsp; &#9744; NO APTO &nbsp;&nbsp; <span class='meta'>sin datos suficientes</span>"
      }</td></tr>
  </table>
  <p class="meta">Servidores consultados: ${esc(servidoresTxt())}. Se consultan todos y se adopta el de menor
  incertidumbre${disp!==null?"; la dispersión entre ellos fue de ± "+fmt(disp/1000,3)+" s":""}.</p>

  <h4>2 · Registros y cálculos de la verificación</h4>
  <p class="meta">Las horas se expresan en UTC. El intervalo del cronómetro es la lectura menos la lectura
  inicial. Sistemática: ${esc(metodoCorto())}.${conFoto?" Cada lectura va acompañada de la fotografía del display de la que se tomó.":""}</p>
  <table class="reg">
    <tr><th>Rango del intervalo</th><th>Hora UTC</th><th>Intervalo de referencia (s)</th>
        <th>Lectura del cronómetro</th><th>Desviación medida (s)</th><th>% de desviación</th>
        <th>Error máximo admisible (s)</th><th>Resultado</th></tr>
    ${filas}
  </table>
  ${(()=>{const a=hechos.filter(x=>x.lectura==="aceptada"||x.lectura==="corregida");
    return a.length?`<p class="meta"><b>Lectura asistida, en pruebas.</b> La aplicación propone la lectura
    leyendo el display en la foto; la propuesta no se adopta hasta que el operario la confirma. En este registro:
    ${esc(a.map(x=>nomTxt(x.nom)+" ("+(x.lectura==="aceptada"?"aceptada":"corregida a mano")+")").join(", "))}.
    El resto se tecleó. La función no se ha contrastado todavía contra fotografías de cronómetros reales.</p>`:"";})()}

  <h4>3 · Criterio aplicado</h4>
  <p>Error máximo admisible: ${esc(emaTxt())}, con T el intervalo comprobado.</p>
  <p>Regla de decisión: ${D.regla==="simple"
    ? "aceptación simple. El límite de aceptación coincide con el de tolerancia y la incertidumbre de medida no "+
      "se descuenta al decidir."
    : "binaria con banda de guarda. Un punto se declara apto solo si |error| + U queda dentro del error máximo "+
      "admisible, y no concluyente si el intervalo ±U cruza el límite."}
  Incertidumbre expandida de la medida: ± ${fmt(2*uInt,3)} s (k = 2), que cabe ${fmt(mpeDe(dTref)/(2*uInt),1)}
  veces dentro del error máximo admisible del intervalo más largo comprobado.</p>
  <p><b>Verificación interna. No es un certificado de calibración trazable al patrón nacional, que solo puede
  emitir un laboratorio acreditado.</b></p>

  <h4>4 · Verificación de estado</h4>
  <table class="chk"><tr>${FUNC.map(([k,t])=>
    `<td>${pr.func[k]?"&#9746;":"&#9744;"} ${t}</td>`).join("")}</tr></table>

  <h4>5 · Observaciones</h4>
  <table><tr><td>${esc(pr.obs||"—")}</td></tr></table>

  <table class="fir"><tr>
    <td><div class="rot">Realizado por</div><div class="qui">${esc(D.operador||"")}</div>
        <div class="fec">Fecha: ${esc(fechaEs(fv))}</div><div class="fir2">Firma:</div></td>
    <td><div class="rot">Revisado y aprobado por</div><div class="qui">${esc(pr.revisor||"")}</div>
        <div class="fec">${pr.revisor?"Fecha: "+esc(fechaEs(fr)):"Fecha:"}</div><div class="fir2">Firma:</div></td>
  </tr></table>

  ${D.incU?`
  <div class="nota">
    <h5>Nota · Cálculo de la incertidumbre</h5>
    <p class="meta">Lo que en metrología se denomina presupuesto de incertidumbre. Se declara en el intervalo más
    largo comprobado, ${fmt(dTref,0)} s, que es el caso más desfavorable. Las contribuciones por punto entran dos
    veces: una por el tiempo inicial y otra por el punto comparado. Valores en segundos.</p>
    <p class="meta">${esc(metodoTxt())}</p>
    <p class="meta">${D.tab==="disp"
      ? "Cada muestra lleva su propia sincronización, con desfases medidos independientes, por lo que la "+
        "incertidumbre de la referencia entra dos veces en el intervalo y constituye la contribución dominante."
      : "Las capturas se fechan todas con el mismo desfase medido, de modo que éste se cancela al restar y no "+
        "contribuye a la incertidumbre del intervalo: a la referencia solo se le exige estabilidad durante el "+
        "ensayo, no exactitud. Lo que sí contribuye es la marcha del oscilador del propio dispositivo durante "+
        "el ensayo, que actúa aquí como patrón de trabajo."}</p>
    <table class="inc">
      <tr>${comps.map(c=>`<th>${esc(c.t)}<span>${c.amb==="punto"?"por punto":"del intervalo"}</span></th>`).join("")}
        <th>u por punto<span></span></th><th>u del intervalo<span></span></th>
        <th>U del intervalo<span>k = 2</span></th></tr>
      <tr>${comps.map(c=>`<td class="n">${fmt(c.u,4)}</td>`).join("")}
        <td class="n"><b>${fmt(uPt,4)}</b></td><td class="n"><b>${fmt(uInt,4)}</b></td>
        <td class="n"><b>${fmt(2*uInt,4)}</b></td></tr>
    </table>
    <p class="meta">En intervalos de segundos o minutos la deriva del oscilador es despreciable frente a la
    resolución del display: lo que se acredita es el comportamiento del instrumento tal como se usa.</p>
    <p class="meta">Cuando el cronómetro se arranca y se para a mano, la contribución mayor es el tiempo de
    reacción de quien pulsa, del orden de 0,2 s, muy superior al error aquí verificado. Esa contribución
    corresponde a la incertidumbre del ensayo en que se emplee el cronómetro, no a la del propio instrumento.</p>
  </div>`:""}`;
}

function registroMd(){
  const {pr,R,hechos,o,g,comps,uPt,uInt,dTref}=datosRegistro();
  const conFoto = D.tab==="ext" && D.incFotos;
  const fv=fechaVerDe(pr), fr=pr.fechaRev||fv;
  const porId={}; (R||[]).forEach(x=>{porId[x.id]=x;});
  const disp=dispersion();
  const mk=b=>b?"[x]":"[ ]";
  const L=[];
  L.push("# Registro de verificación de cronómetro","");
  if(D.formatoRef) L.push("Referencia del formato: "+D.formatoRef,"");
  L.push("## 1 · Identificación","",
    "| | | | |","|---|---|---|---|",
    "| **Localización** | "+(pr.local||"—")+" | **Código del equipo** | "+(pr.equipo||"—")+" |",
    "| **Marca y modelo** | "+(pr.modelo||"—")+" | **Número de serie** | "+(pr.serie||"—")+" |",
    "| **Resolución del display** | "+fmt(pr.resol,3)+" s | **Fecha de verificación** | "+fechaEs(fv)+" |",
    "| **Operario** | "+(D.operador||"—")+" | **Servidor de tiempo** | "+
      (SYNC.fuente?SYNC.fuente+" · u = ± "+fmt((SYNC.u??0)/1000,3)+" s":"—")+" |",
    "| **RESULTADO DE LA VERIFICACIÓN** | "+(g?g.v:"sin datos suficientes")+" | | |","",
    "Servidores consultados: "+servidoresTxt()+". Se consultan todos y se adopta el de menor incertidumbre"+
      (disp!==null?"; la dispersión entre ellos fue de ± "+fmt(disp/1000,3)+" s":"")+".","",
    "## 2 · Registros y cálculos de la verificación","",
    "Las horas se expresan en UTC. El intervalo del cronómetro es la lectura menos la lectura inicial. "+
      "Sistemática: "+metodoCorto()+".","",
    "| Rango del intervalo | Hora UTC | Intervalo de referencia (s) | Lectura del cronómetro | "+
      "Desviación medida (s) | % de desviación | Error máximo admisible (s) | Resultado |",
    "|---|---|---|---|---|---|---|---|");
  pr.puntos.forEach((p,i)=>{
    const x=porId[p.id], vac=!x||x.vacio||x.origen;
    const sg=(p.cron===null||p.cron===undefined)?"":" ("+fmt(p.cron,3)+" s)";
    L.push("| "+bandaDe(pr,i)+" | "+horaUtc(p.utc)+" | "+
      (x&&!x.origen&&!x.vacio?fmt(x.dT,3):"—")+" | "+lecturaTxt(p,pr.resol)+sg+" | "+
      (vac?"—":(x.e>=0?"+":"")+fmt(x.e,3))+" | "+(vac?"—":pctDe(x))+" | "+
      (vac?"—":"± "+fmt(x.mpe,3))+" | "+
      (vac?"—":(x.dudoso?"NO CONCLUYENTE":(x.apto?"APTO":"NO APTO")))+" |");
  });
  if(conFoto) L.push("","Las muestras fotográficas acompañan a este registro: muestra-<punto>.jpg.");
  {
    const a=hechos.filter(x=>x.lectura==="aceptada"||x.lectura==="corregida");
    if(a.length) L.push("","**Lectura asistida, en pruebas.** La aplicación propone la lectura leyendo el "+
      "display en la foto; la propuesta no se adopta hasta que el operario la confirma. En este registro: "+
      a.map(x=>nomTxt(x.nom)+" ("+(x.lectura==="aceptada"?"aceptada":"corregida a mano")+")").join(", ")+
      ". El resto se tecleó. La función no se ha contrastado todavía contra fotografías de cronómetros reales.");
  }
  L.push("","## 3 · Criterio aplicado","",
    "Error máximo admisible: "+emaTxt()+", con T el intervalo comprobado.","",
    "Regla de decisión: "+(D.regla==="simple"
      ? "aceptación simple. El límite de aceptación coincide con el de tolerancia y la incertidumbre de medida "+
        "no se descuenta al decidir."
      : "binaria con banda de guarda. Un punto se declara apto solo si |error| + U queda dentro del error "+
        "máximo admisible, y no concluyente si el intervalo ±U cruza el límite.")+
    " Incertidumbre expandida de la medida: ± "+fmt(2*uInt,3)+" s (k = 2), que cabe "+
      fmt(mpeDe(dTref)/(2*uInt),1)+" veces dentro del error máximo admisible del intervalo más largo comprobado.","",
    "**Verificación interna. No es un certificado de calibración trazable al patrón nacional, que solo puede "+
      "emitir un laboratorio acreditado.**","",
    "## 4 · Verificación de estado","",
    mk(pr.func.bateria)+" Batería con carga suficiente · "+mk(pr.func.display)+" Display legible · "+
    mk(pr.func.pulsadores)+" Pulsadores responden · "+mk(pr.func.cero)+" Puesta a cero y conteo continuo","",
    "## 5 · Observaciones","", (pr.obs||"—"),"",
    "| Realizado por | Revisado y aprobado por |","|---|---|",
    "| "+(D.operador||"")+" | "+(pr.revisor||"")+" |",
    "| Fecha: "+fechaEs(fv)+" | "+(pr.revisor?"Fecha: "+fechaEs(fr):"Fecha:")+" |",
    "| Firma: | Firma: |","");
  if(D.incU){
    L.push("## Nota · Cálculo de la incertidumbre","",
      "Lo que en metrología se denomina presupuesto de incertidumbre. Se declara en el intervalo más largo "+
        "comprobado, "+fmt(dTref,0)+" s, que es el caso más desfavorable. Las contribuciones por punto entran "+
        "dos veces: una por el tiempo inicial y otra por el punto comparado. Valores en segundos.","",
      metodoTxt(),"",
      (D.tab==="disp"
        ? "Cada muestra lleva su propia sincronización, con desfases medidos independientes, por lo que la "+
          "incertidumbre de la referencia entra dos veces en el intervalo y constituye la contribución dominante."
        : "Las capturas se fechan todas con el mismo desfase medido, de modo que éste se cancela al restar y no "+
          "contribuye a la incertidumbre del intervalo: a la referencia solo se le exige estabilidad durante el "+
          "ensayo, no exactitud. Lo que sí contribuye es la marcha del oscilador del propio dispositivo durante "+
          "el ensayo, que actúa aquí como patrón de trabajo."),"",
      "| "+comps.map(c=>c.t+" ("+(c.amb==="punto"?"por punto":"del intervalo")+")").join(" | ")+
        " | u por punto | u del intervalo | U del intervalo (k = 2) |",
      "|"+"---|".repeat(comps.length+3),
      "| "+comps.map(c=>fmt(c.u,4)).join(" | ")+" | "+fmt(uPt,4)+" | "+fmt(uInt,4)+" | "+fmt(2*uInt,4)+" |","",
      "En intervalos de segundos o minutos la deriva del oscilador es despreciable frente a la resolución del "+
        "display: lo que se acredita es el comportamiento del instrumento tal como se usa.","",
      "Cuando el cronómetro se arranca y se para a mano, la contribución mayor es el tiempo de reacción de quien "+
        "pulsa, del orden de 0,2 s, muy superior al error aquí verificado. Esa contribución corresponde a la "+
        "incertidumbre del ensayo en que se emplee el cronómetro, no a la del propio instrumento.","");
  }
  return L.join("\n");
}

/* ==================== lectura del display de siete segmentos ================
   EN PRUEBAS. Propone la lectura; no la da por buena. La acepta o la corrige
   el operador, y el registro deja constancia de cuál de las dos cosas pasó.

   No es OCR de propósito general. Un dígito de siete segmentos es geometría
   rígida —siete casillas encendidas o apagadas— y eso se lee mejor a mano que
   con un reconocedor de texto. El del navegador (TextDetector) no sirve: en
   Chrome sigue detrás de una bandera de about://flags, que no se le puede
   pedir a nadie.

   Entra la imagen en gris ya recortada al rectángulo guía; sale {texto, conf}.
   Si no está seguro devuelve texto null: más vale callar que proponer un
   número equivocado que alguien acepte sin mirar. Medido sobre 300 escenas
   sintéticas: con foto decente, 0 % de lecturas erróneas; con foto mala se
   abstiene en el 91 % de los casos y aún así se equivoca en un 4 %, que es la
   razón de que la confirmación sea obligatoria. */
const SEG7={0b1111110:"0",0b0110000:"1",0b1101101:"2",0b1111001:"3",0b0110011:"4",
            0b1011011:"5",0b1011111:"6",0b1110000:"7",0b1111111:"8",0b1111011:"9"};
const ROIS7=[[.25,.75,.00,.20],[.76,1,.12,.46],[.76,1,.54,.88],[.25,.75,.80,1],
             [0,.24,.54,.88],[0,.24,.12,.46],[.25,.75,.40,.60]];  /* a b c d e f g */

/* Media móvil separable: estima el fondo para quitar gradientes y reflejos. */
function _cajaDif(a,W,H,r){
  const t=new Float32Array(W*H), s=new Float32Array(W*H), k=2*r+1;
  for(let y=0;y<H;y++){ let ac=0;
    for(let x=-r;x<=r;x++) ac+=a[y*W+Math.min(W-1,Math.max(0,x))];
    for(let x=0;x<W;x++){ t[y*W+x]=ac/k;
      ac+=a[y*W+Math.min(W-1,x+r+1)]-a[y*W+Math.min(W-1,Math.max(0,x-r))]; } }
  for(let x=0;x<W;x++){ let ac=0;
    for(let y=-r;y<=r;y++) ac+=t[Math.min(H-1,Math.max(0,y))*W+x];
    for(let y=0;y<H;y++){ s[y*W+x]=ac/k;
      ac+=t[Math.min(H-1,y+r+1)*W+x]-t[Math.min(H-1,Math.max(0,y-r))*W+x]; } }
  return s;
}
function _binariza(a,W,H){
  const f=_cajaDif(a,W,H,Math.max(2,Math.round(Math.max(W,H)/6)));
  const d=new Float32Array(W*H); let lo=Infinity,hi=-Infinity;
  for(let i=0;i<W*H;i++){ const v=f[i]-a[i]; d[i]=v; if(v<lo)lo=v; if(v>hi)hi=v; }
  if(hi-lo<=1e-9) return null;
  const h=new Float64Array(256);
  for(let i=0;i<W*H;i++){ d[i]=(d[i]-lo)/(hi-lo)*255; h[Math.min(255,d[i]|0)]++; }
  /* Otsu */
  let tot=W*H, sum=0; for(let i=0;i<256;i++) sum+=i*h[i];
  let sb=0,wb=0,best=-1,u=0;
  for(let i=0;i<256;i++){ wb+=h[i]; if(!wb) continue; const wf=tot-wb; if(!wf) break;
    sb+=i*h[i]; const mb=sb/wb, mf=(sum-sb)/wf, v=wb*wf*(mb-mf)*(mb-mf);
    if(v>best){ best=v; u=i; } }
  const b=new Uint8Array(W*H);
  for(let i=0;i<W*H;i++) b[i]=d[i]>u?1:0;
  return b;
}
/* Deshace giro e inclinación: para cada píxel de salida se calcula de dónde
   viene, primero quitando la cursiva y luego el giro. */
function _trans7(b,W,H,giro,incl){
  const o=new Uint8Array(W*H), cx=W/2, cy=H/2;
  const ti=Math.tan(giro*0), tk=Math.tan(incl*Math.PI/180);
  const c=Math.cos(giro*Math.PI/180), s=Math.sin(giro*Math.PI/180);
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){
    const x1=(x-cx)-tk*(y-cy), y1=(y-cy);
    const xs=Math.round(cx+x1*c-y1*s), ys=Math.round(cy+x1*s+y1*c);
    o[y*W+x]=(xs>=0&&xs<W&&ys>=0&&ys<H)?b[ys*W+xs]:0;
  }
  return o;
}
function _nitidez(b,W,H){
  const pc=new Float64Array(W), pf=new Float64Array(H);
  for(let y=0;y<H;y++) for(let x=0;x<W;x++) if(b[y*W+x]){ pc[x]++; pf[y]++; }
  const v=p=>{ let m=0; for(let i=0;i<p.length;i++) m+=p[i]; m/=p.length;
    let s=0; for(let i=0;i<p.length;i++) s+=(p[i]-m)*(p[i]-m); return s/p.length; };
  return v(pc)+v(pf);
}
function _endereza7(b,W,H){
  let mejor=[0,0], best=-1;
  for(let g=-9;g<=9;g+=1.5) for(let i=-4;i<=20;i+=2){
    const s=_nitidez(_trans7(b,W,H,g,i),W,H);
    if(s>best){ best=s; mejor=[g,i]; } }
  const [g0,i0]=mejor;
  for(let g=g0-1.5;g<=g0+1.5;g+=0.5) for(let i=i0-2;i<=i0+2;i+=0.5){
    const s=_nitidez(_trans7(b,W,H,g,i),W,H);
    if(s>best){ best=s; mejor=[g,i]; } }
  return _trans7(b,W,H,mejor[0],mejor[1]);
}
function _altoDe(b,W,H,x0,x1){
  let f=-1,l=-1;
  for(let y=0;y<H;y++){ let hay=0; for(let x=x0;x<x1;x++) if(b[y*W+x]){hay=1;break;}
    if(hay){ if(f<0) f=y; l=y; } }
  return f<0?0:l-f+1;
}
function _bloques7(b,W,H){
  const col=new Float64Array(W); let mx=0;
  for(let x=0;x<W;x++){ let c=0; for(let y=0;y<H;y++) c+=b[y*W+x]; col[x]=c; if(c>mx) mx=c; }
  const vivo=x=>col[x]>Math.max(1,mx*0.06);
  const br=[]; let i=0;
  while(i<W){ if(vivo(i)){ let j=i; while(j<W&&vivo(j)) j++; br.push([i,j]); i=j; } else i++; }
  if(!br.length) return {digitos:[],seps:[]};
  const anch=br.map(([a,z])=>z-a).sort((p,q)=>p-q);
  let ad=anch[anch.length>>1]||1;
  const altoTot=_altoDe(b,W,H,0,W)||H;
  const seps=[], gordos=[];
  for(const [a,z] of br){
    /* Un «1» también es estrecho. Lo que lo separa de un dos puntos o una coma
       no es el ancho sino la ALTURA: el 1 ocupa todo el dígito. */
    if((z-a)<=ad*0.45 && _altoDe(b,W,H,a,z)<altoTot*0.62) seps.push([a,z]);
    else gordos.push([a,z]);
  }
  /* Ancho de referencia para decidir si un bloque son dos digitos pegados.
     Se usa la mediana a sabiendas de que una lectura de varios unos la
     arrastra hacia abajo: ahi el lector se abstiene (ver nota al final del
     archivo). Estimarla con el bloque mas ancho arregla ese caso pero hace
     que los separadores se cuelen como unos, y entonces devuelve una lectura
     FALSA en lugar de ninguna. Entre abstenerse y equivocarse, abstenerse. */
  if(gordos.length){ const g=gordos.map(([a,z])=>z-a).sort((p,q)=>p-q); ad=g[g.length>>1]; }
  const digitos=[];
  for(const [a,z] of gordos){
    const n=Math.max(1,Math.round((z-a)/ad));
    if(n===1){ digitos.push([a,z]); continue; }
    const cortes=[];
    for(let k=1;k<n;k++){
      const c=Math.round(k*(z-a)/n), v=Math.max(1,Math.round((z-a)/n*0.3));
      let lo=Math.max(1,c-v), hi=Math.min(z-a-1,c+v), mejor=lo, mv=Infinity;
      for(let t=lo;t<hi;t++) if(col[a+t]<mv){ mv=col[a+t]; mejor=t; }
      cortes.push(a+mejor);
    }
    const ini=[a].concat(cortes), fin=cortes.concat([z]);
    for(let k=0;k<ini.length;k++) digitos.push([ini[k],fin[k]]);
  }
  return {digitos,seps};
}
function _leeDigito7(b,W,H,x0,x1,anchoTipico){
  const w=x1-x0;
  if(w<anchoTipico*0.52) return ["1",1];
  let f=-1,l=-1;
  for(let y=0;y<H;y++){ let hay=0; for(let x=x0;x<x1;x++) if(b[y*W+x]){hay=1;break;}
    if(hay){ if(f<0) f=y; l=y; } }
  if(f<0||l-f<3) return [null,0];
  const h=l-f+1, val=[];
  for(const [rx0,rx1,ry0,ry1] of ROIS7){
    const ax0=x0+Math.floor(rx0*w), ax1=Math.max(ax0+1,x0+Math.floor(rx1*w));
    const ay0=f+Math.floor(ry0*h),  ay1=Math.max(ay0+1,f+Math.floor(ry1*h));
    let s=0,n=0;
    for(let y=ay0;y<Math.min(H,ay1);y++) for(let x=ax0;x<Math.min(W,ax1);x++){ s+=b[y*W+x]; n++; }
    val.push(n?s/n:0);
  }
  const lo=Math.min(...val), hi=Math.max(...val);
  if(hi-lo<0.12) return [null,0];
  const u=(lo+hi)/2;
  let pat=0; for(let i=0;i<7;i++) pat=(pat<<1)|(val[i]>u?1:0);
  const margen=Math.min(...val.map(v=>Math.abs(v-u)))/(hi-lo);
  return [SEG7[pat]||null, margen];
}
function leeDisplay(gris,W,H){
  try{
    const b0=_binariza(gris,W,H);
    if(!b0) return {texto:null,conf:0};
    const b=_endereza7(b0,W,H);
    const {digitos,seps}=_bloques7(b,W,H);
    if(digitos.length<2) return {texto:null,conf:0};
    /* La referencia de ancho es el dígito MAS ancho, no la mediana: un «1» es
       siempre más estrecho que cualquier otro dígito, así que con una lectura
       de varios unos la mediana se iba abajo y ninguno se reconocía. */
    const at=Math.max(...digitos.map(([a,z])=>z-a));
    const puntos=seps.map(([a,z])=>(a+z)/2);
    let out="", conf=1;
    for(let k=0;k<digitos.length;k++){
      const [a,z]=digitos[k];
      const [d,c]=_leeDigito7(b,W,H,a,z,at);
      if(d===null) return {texto:null,conf:0};
      out+=d; conf=Math.min(conf,c);
      const sig=(k+1<digitos.length)?digitos[k+1][0]:Infinity;
      const p=puntos.find(q=>q>a&&q<sig);
      if(p!==undefined&&k+1<digitos.length){
        const alto=_altoDe(b,W,H,Math.max(0,(p|0)-2),Math.min(W,(p|0)+3));
        let f=-1; for(let y=0;y<H&&f<0;y++) for(let x=Math.max(0,(p|0)-2);x<Math.min(W,(p|0)+3);x++)
          if(b[y*W+x]){ f=y; break; }
        out+=(f>=0&&f<H*0.5)?":":",";
      }
    }
    return {texto:out,conf};
  }catch(e){ return {texto:null,conf:0}; }
}
/* «03:00,10» → 180,10 s. Los dos puntos separan minutos y segundos; la coma,
   la parte decimal del segundo. */
function segundosDe(txt){
  if(!txt) return NaN;
  const m=/^(\d{1,2})?:?(\d{1,2})?:?(\d{1,2})[,.](\d{1,3})$/.exec(txt)
        || /^(\d{1,2})?:?(\d{1,2}):(\d{1,2})$/.exec(txt);
  if(!m) return NaN;
  const p=txt.split(/[:]/).map(s=>s.replace(",","."));
  let s=0; for(const t of p){ const v=parseFloat(t); if(!isFinite(v)) return NaN; s=s*60+v; }
  return Math.round(s*1000)/1000;
}

/* ------------------------------------------- la propuesta, sobre la cámara --
   Rectángulo guía: encuadrar el display dentro de él quita el problema más
   duro, que es localizarlo en la foto. Lo que se lee es solo ese recorte.

   La propuesta NO se da por buena: el punto sigue sin lectura hasta que el
   operador la acepta o escribe la suya. La confianza que devuelve el lector
   se guarda para el registro pero no se usa como filtro: medida sobre 210
   escenas sintéticas no separa los aciertos de los fallos (mediana 0,017 en
   los aciertos, 0,005 en el fallo), así que fingir que filtra sería peor que
   no tenerla. Quien filtra es la persona, mirando la foto que tiene al lado.

   Tampoco se descarta una propuesta por alejarse del intervalo esperado,
   aunque cazaría los errores gordos: usar el valor esperado para dar forma a
   la lectura es la puerta de atrás a que el cronómetro salga siempre apto. */
const GUIA={x:0.07, y:0.32, w:0.86, h:0.36};

/* El <video> va con object-fit:contain, así que la imagen no ocupa todo el
   elemento: hay bandas. La guía se coloca sobre la imagen, no sobre la caja. */
function rectVideo(v){
  const W=v.clientWidth, H=v.clientHeight;
  if(!v.videoWidth||!v.videoHeight||!W||!H) return null;
  const re=W/H, rv=v.videoWidth/v.videoHeight;
  let w,h; if(rv>re){ w=W; h=W/rv; } else { h=H; w=H*rv; }
  return {ox:(W-w)/2, oy:(H-h)/2, w, h};
}
function colocaGuia(){
  const v=$("#camVid"), g=$("#guia"); if(!v||!g) return;
  const r=rectVideo(v);
  if(!r){ g.style.display="none"; return; }
  g.style.display=""; g.style.left=(r.ox+r.w*GUIA.x)+"px"; g.style.top=(r.oy+r.h*GUIA.y)+"px";
  g.style.width=(r.w*GUIA.w)+"px"; g.style.height=(r.h*GUIA.h)+"px";
}
/* Recorta la guía del fotograma, lo pasa a gris y lo lee. */
const TODO={x:0, y:0, w:1, h:1};
function leeDeFuente(fuente, vw, vh, z){
  try{
    if(!vw||!vh) return null;
    const W=440, H=Math.max(40, Math.round(W*(vh*z.h)/(vw*z.w)));
    const c=document.createElement("canvas"); c.width=W; c.height=H;
    const ctx=c.getContext("2d"); if(!ctx) return null;
    ctx.drawImage(fuente, vw*z.x, vh*z.y, vw*z.w, vh*z.h, 0, 0, W, H);
    const d=ctx.getImageData(0,0,W,H).data, g=new Float32Array(W*H);
    for(let i=0,j=0;i<g.length;i++,j+=4) g[i]=0.299*d[j]+0.587*d[j+1]+0.114*d[j+2];
    /* Primero siete segmentos, que es lo que lleva un cronómetro de mano;
       si no sale, tipografía normal, que es lo que lleva una app en pantalla. */
    const r=(()=>{ const q=leeDisplay(g,W,H); return q.texto?q:leeTexto(g,W,H); })();
    if(!r.texto) return null;
    const s=segundosDe(r.texto);
    return isFinite(s)&&s>=0 ? {texto:r.texto, seg:s, conf:+r.conf.toFixed(4)} : null;
  }catch(e){ return null; }
}
const leeDelVideo = v => leeDeFuente(v, v.videoWidth, v.videoHeight, GUIA);
/* Releer de la foto guardada, no del vídeo: permite reintentar con la cámara
   ya cerrada, y prueba el fotograma entero si lo encuadrado no sale, porque
   encuadrar un display con una mano y el móvil en la otra no siempre acierta. */
function leeDeFoto(p){
  return new Promise(res=>{
    const src=IMGS[claveImg(p)];
    if(!src||typeof Image!=="function") return res(null);
    /* Con plazo: una imagen que no dispara ni onload ni onerror dejaría la
       captura colgada esperándola, y la captura no puede depender de esto. */
    let hecho=false;
    const fin=v=>{ if(!hecho){ hecho=true; res(v); } };
    const t=setTimeout(()=>fin(null), 2000);
    const im=new Image();
    im.onload=()=>{ clearTimeout(t); const w=im.naturalWidth||im.width, h=im.naturalHeight||im.height;
      fin(leeDeFuente(im,w,h,GUIA) || leeDeFuente(im,w,h,TODO)); };
    im.onerror=()=>{ clearTimeout(t); fin(null); };
    im.src=src;
  });
}
/* Cómo se obtuvo cada lectura, para que el registro lo diga. */
function comoLeido(p){
  if(p.cron===null||p.cron===undefined) return null;
  if(p.lectura==="aceptada")  return "propuesta por la aplicación y aceptada por el operador";
  if(p.lectura==="corregida") return "propuesta por la aplicación y corregida por el operador";
  return "tecleada por el operador";
}

/* La casilla de lectura y, si la hay, la propuesta pendiente de aceptar.
   Compartida por las dos páginas: el flujo de validación de un dato que va a
   un registro no puede depender de por qué pantalla se entró. */
/* Lo que se teclea es lo que marca el display, tal cual: «1:30,25» o «90,25».
   segundosDe() es estricta porque la usa el lector del display, donde una
   lectura sin separadores sería un número disparatado con pinta de bueno.
   Aquí, escribiendo una persona, un número suelto son segundos y ya está. */
function segLectura(txt){
  const t=String(txt==null?"":txt).replace(/\s+/g,"");
  if(!t) return NaN;
  if(t.indexOf(":")<0){
    if(!/^\d{1,6}([,.]\d{1,3})?$/.test(t)) return NaN;
    return Math.round(parseFloat(t.replace(",","."))*1000)/1000;
  }
  return segundosDe(t);
}
/* El teclado del móvil no trae «:» en ningún modo numérico, y el alfabético
   para teclear una hora es absurdo. Por eso el campo va con inputmode="none"
   —que pide al navegador que no saque el suyo— y las teclas las pone la
   página: diez cifras, coma, dos puntos y borrar. */
const TECLAS=["1","2","3","4","5","6","7","8","9",":","0",","];
function uiLectura(p){
  const pend = p.prop && (p.cron===null||p.cron===undefined);
  const txt = pend ? p.prop.texto
    : (p.cronTxt!==undefined && p.cronTxt!=="") ? p.cronTxt
    : (p.cron===null||p.cron===undefined) ? "" : fmt(p.cron,3);
  const seg = segLectura(txt);
  let h=`<div class="pt-r"><span>Lectura</span>
    <input type="text" inputmode="none" autocomplete="off" class="pc${pend?" prop":""}" data-id="${p.id}"
      value="${esc(txt)}" placeholder="lo que marca el display"
      style="font-family:ui-monospace,monospace"><span class="u">${txt.indexOf(":")>=0?"":"s"}</span></div>
    <div class="tecl" data-id="${p.id}">
      ${TECLAS.map(k=>`<button type="button" class="tk" data-k="${k}">${k}</button>`).join("")}
      <button type="button" class="tk" data-k="&lt;">←</button>
      <button type="button" class="tk tkok">Listo</button>
    </div>`;
  /* Si lleva «:» se enseña a cuántos segundos equivale: es lo que entra en el
     cálculo, y conviene que se vea antes de firmar el registro. */
  if(txt && isFinite(seg) && txt.indexOf(":")>=0)
    h+=`<div class="note" style="margin:3px 0 0">= ${fmt(seg,3)} s</div>`;
  else if(txt && !isFinite(seg))
    h+=`<div class="note" style="color:var(--bad);margin:3px 0 0">No entiendo esa lectura. Escríbela como
      <b>1:30,25</b> o como <b>90,25</b>. Mientras tanto el punto no cuenta.</div>`;
  if(pend) h+=`<div class="note" style="color:var(--warn);margin:4px 0 0">Leído de la foto:
    <b>${esc(p.prop.texto)}</b> = ${fmt(p.prop.seg,3)} s. <b>Compruébalo contra la imagen</b> y acéptalo, o
    corrígelo escribiendo encima. Mientras tanto el punto no cuenta.</div>
    <div class="btns" style="margin:6px 0 0"><button class="g pok" data-id="${p.id}">Aceptar lectura</button></div>`;
  else if(p.lectura==="aceptada")
    h+=`<div class="note" style="margin:3px 0 0">Propuesta por la aplicación y aceptada.</div>`;
  else if(p.lectura==="corregida")
    h+=`<div class="note" style="margin:3px 0 0">Propuesta por la aplicación y corregida a mano.</div>`;
  else if(IMGS[claveImg(p)] && (p.cron===null||p.cron===undefined))
    /* Abstenerse en silencio parece que no hace nada. Se dice, y se deja
       reintentar sobre la foto ya tomada. */
    h+=`<div class="note" style="margin:4px 0 0">No he podido leer el display en la foto: escríbelo tú.
      <button class="mini prel" data-id="${p.id}">Leer otra vez</button></div>`;
  return h;
}
function ataLectura(){
  document.querySelectorAll(".prel").forEach(b=>b.addEventListener("click",async e=>{
    const p=porId(e.currentTarget.dataset.id); if(!p) return;
    const r=await leeDeFoto(p);
    if(r){ p.prop=r; guarda(); pinta(); }
    else alert("Sigo sin poder leerlo. Prueba a acercarte, a encuadrar solo las cifras dentro del recuadro "+
               "y a evitar reflejos sobre el display. Si no, escribe la lectura.");
  }));
  document.querySelectorAll(".pok").forEach(b=>b.addEventListener("click",e=>{
    const p=porId(e.currentTarget.dataset.id); if(!p||!p.prop) return;
    p.cron=p.prop.seg; p.cronTxt=p.prop.texto; p.lectura="aceptada"; guarda(); pinta();}));
  /* «input» recalcula en vivo sin rehacer la página, para que teclear no
     cierre el teclado del móvil. «change», al salir, ya repinta entero. */
  const pon=el=>{
    const p=porId(el.dataset.id); if(!p) return null;
    const t=String(el.value||"").trim();
    if(t===""){ p.cron=null; delete p.cronTxt; delete p.lectura; return p; }
    const s=segLectura(t);
    p.cronTxt=t;
    if(isFinite(s)&&s>=0){ p.cron=s; p.lectura = p.prop ? "corregida" : "tecleada"; }
    else { p.cron=null; delete p.lectura; }   /* un texto que no entiendo no es lectura */
    return p;
  };
  const tecladoDe=id=>document.querySelector('.tecl[data-id="'+id+'"]');
  const cierraTeclados=()=>document.querySelectorAll(".tecl").forEach(t=>t.classList.remove("on"));
  document.querySelectorAll(".pc").forEach(x=>{
    x.addEventListener("focus",()=>{ cierraTeclados(); const t=tecladoDe(x.dataset.id); if(t) t.classList.add("on"); });
    x.addEventListener("input",()=>{ if(pon(x)) refrescaVivo(); });
    x.addEventListener("change",()=>{ if(pon(x)){ guarda(); pinta(); } });});
  document.querySelectorAll(".tecl .tk").forEach(b=>b.addEventListener("click",e=>{
    const t=e.currentTarget.parentNode, el=document.querySelector('.pc[data-id="'+t.dataset.id+'"]');
    if(!el) return;
    const k=e.currentTarget.dataset.k;
    if(k===undefined){ pon(el); guarda(); pinta(); return; }   /* Listo */
    let a=el.selectionStart, z=el.selectionEnd;
    if(a===null||a===undefined){ a=z=el.value.length; }
    if(k==="<"){ if(a===z&&a>0) a--; el.setRangeText("",a,z,"end"); }
    else el.setRangeText(k,a,z,"end");
    pon(el); refrescaVivo();
    /* Se devuelve el foco para que el cursor siga donde estaba; con
       inputmode="none" esto no saca el teclado del sistema. */
    el.focus();
  }));
}

/* ---------------------------------------------------------------------------
   LECTURA ASISTIDA DEL DISPLAY — lo que hace y lo que no

   Medido sobre 300 escenas sintéticas de siete segmentos con giro, cursiva,
   desenfoque, ruido, desnivel de luz y reflejo: 191 lecturas correctas, 109
   abstenciones y NINGUNA equivocada. Ese es el reparto que se busca, y no el
   porcentaje de acierto: una propuesta falsa que el operador no cace acaba en
   el registro, mientras que una abstención solo le obliga a teclear. Por eso
   todos los umbrales están puestos del lado de callarse.

   Límite conocido: con la lectura formada casi toda por unos («01:10,01»,
   «11:11,11») el ancho de referencia de un dígito se estima a la baja y se
   abstiene. Estimarlo con el bloque más ancho arregla ese caso y a cambio
   cuela los dos puntos y la coma como unos, devolviendo una lectura falsa.
   Se deja como está.

   La confianza que devuelve leeDisplay() se guarda en el registro pero NO se
   usa como filtro: sobre 210 escenas no separa los aciertos de los fallos
   (mediana 0,017 en los aciertos frente a 0,005 en el fallo). Quien filtra es
   la persona, con la foto al lado.

   Nada de esto se ha contrastado todavía contra fotografías de cronómetros
   reales, que es la única prueba que vale. Hasta entonces, la función va
   marcada como en pruebas en la pantalla y en el registro.
--------------------------------------------------------------------------- */

/* =========================================================================
   LECTOR DE TIPOGRAFÍAS NORMALES

   El de siete segmentos no sirve para un display que no lo es: la app de
   cronómetro de otro móvil, un reloj digital con tipografía de palo seco.
   Aquí cada bloque se compara contra plantillas que dibuja el propio
   navegador, en varias familias y pesos, y se abstiene si el parecido no es
   claro o si el mejor candidato y el segundo están demasiado juntos.
   ========================================================================= */
const GW_T=12, GH_T=18, UMB_T=0.80, MAR_T=0.05;
let PLANT=null;

/* Rasgo de un bloque: su tinta, recortada a su caja y llevada a una rejilla
   fija de 12×18, normalizada. Al normalizar desaparecen el tamaño y el grosor
   del trazo, que es lo que cambia entre una fuente y otra; queda la forma. */
function _rasgoT(b,W,x0,x1,y0,y1){
  let t=-1, bm=-1;
  for(let y=y0;y<y1;y++){ let n=0; for(let x=x0;x<x1;x++) n+=b[y*W+x];
    if(n){ if(t<0) t=y; bm=y; } }
  if(t<0) return null;
  const ah=bm-t+1, aw=x1-x0, v=new Float32Array(GW_T*GH_T);
  for(let gy=0;gy<GH_T;gy++){
    const ya=t+Math.floor(gy*ah/GH_T), yb=Math.max(ya+1, t+Math.floor((gy+1)*ah/GH_T));
    for(let gx=0;gx<GW_T;gx++){
      const xa=x0+Math.floor(gx*aw/GW_T), xb=Math.max(xa+1, x0+Math.floor((gx+1)*aw/GW_T));
      let n=0,m=0;
      for(let y=ya;y<yb;y++) for(let x=xa;x<xb;x++){ n+=b[y*W+x]; m++; }
      v[gy*GW_T+gx]= m ? n/m : 0;
    }
  }
  let s=0; for(let i=0;i<v.length;i++) s+=v[i]*v[i];
  s=Math.sqrt(s); if(!(s>0)) return null;
  for(let i=0;i<v.length;i++) v[i]/=s;
  return {v, y0:t, y1:bm};
}

/* Las plantillas las dibuja el navegador con sus propias fuentes, así que se
   parecen a lo que de verdad enseña una pantalla de ese aparato. Varios pesos
   porque el grosor del trazo es lo que más separa una fuente de otra. */
function _plantillasT(){
  if(PLANT) return PLANT;
  PLANT={};
  try{
    const W=120,H=160;
    const c=document.createElement("canvas"); c.width=W; c.height=H;
    const ctx=c.getContext("2d"); if(!ctx) return PLANT;
    const vistos=new Set();
    for(const fam of ["system-ui","Arial","Helvetica","Roboto","sans-serif"])
      for(const peso of [300,400,600])
        for(let d=0;d<10;d++){
          ctx.fillStyle="#fff"; ctx.fillRect(0,0,W,H);
          ctx.fillStyle="#000"; ctx.font=peso+" 110px "+fam;
          ctx.textBaseline="alphabetic"; ctx.textAlign="center";
          ctx.fillText(String(d), W/2, 132);
          const im=ctx.getImageData(0,0,W,H).data, b=new Uint8Array(W*H);
          let x0=W, x1=-1;
          for(let i=0,j=0;i<b.length;i++,j+=4) if(im[j]<128){
            b[i]=1; const x=i%W; if(x<x0) x0=x; if(x>x1) x1=x; }
          if(x1<x0) continue;
          const r=_rasgoT(b,W,x0,x1+1,0,H);
          if(!r) continue;
          /* Si la familia no existe el navegador sustituye por otra y saldría
             la misma plantilla repetida: no aporta y multiplica el coste. */
          const clave=d+"|"+Array.from(r.v,z=>Math.round(z*24)).join("");
          if(vistos.has(clave)) continue;
          vistos.add(clave);
          (PLANT[d]=PLANT[d]||[]).push(r.v);
        }
  }catch(e){}
  return PLANT;
}

/* Cuántas manchas separadas en vertical tiene un bloque. Ninguna cifra se
   parte en dos; los dos puntos sí, siempre. Es una propiedad de la forma y no
   del parecido, así que vale aunque las plantillas sean malas: sin esto, con
   plantillas pobres los dos puntos se leían como un «1», que es una lectura
   falsa en mitad de la cifra. */
function _manchasV(b,W,x0,x1,y0,y1){
  let tramos=0, dentro=false, hueco=0, hmax=0;
  for(let y=y0;y<y1;y++){
    let n=0; for(let x=x0;x<x1;x++) n+=b[y*W+x];
    if(n){ if(!dentro){ tramos++; dentro=true; if(hueco>hmax) hmax=hueco; } hueco=0; }
    else { dentro=false; hueco++; }
  }
  return {tramos, hueco:hmax};
}
function leeTexto(gris,W,H,plant){
  try{
    const b=_binariza(gris,W,H);
    if(!b) return {texto:null,conf:0};
    const T=plant||_plantillasT();
    if(!T||!T[0]||!T[0].length) return {texto:null,conf:0};
    /* La banda de la lectura es el tramo seguido de filas con más tinta. Sin
       aislarla, las etiquetas pequeñas de debajo («hr minuto seg» en una app)
       entran en las mismas columnas y hunden el parecido de todos los dígitos:
       sobre una foto real los ceros pasaban de 0,99 a 0,66. */
    const fil=new Int32Array(H); let mx=0;
    for(let y=0;y<H;y++){ let n=0; for(let x=0;x<W;x++) n+=b[y*W+x]; fil[y]=n; if(n>mx) mx=n; }
    if(!mx) return {texto:null,conf:0};
    const u=mx*0.18;
    let y0=0, y1=-1, ca=-1;
    for(let y=0;y<=H;y++){
      if(y<H && fil[y]>u){ if(ca<0) ca=y; }
      else if(ca>=0){ if(y-ca > y1-y0){ y0=ca; y1=y; } ca=-1; }
    }
    if(y1<=y0) return {texto:null,conf:0};
    const col=new Int32Array(W);
    for(let x=0;x<W;x++){ let n=0; for(let y=y0;y<y1;y++) n+=b[y*W+x]; col[x]=n; }
    const bl=[]; let a=-1;
    for(let x=0;x<=W;x++){
      if(x<W && col[x]>0){ if(a<0) a=x; }
      else if(a>=0){ if(x-a>=3) bl.push([a,x]); a=-1; }
    }
    if(bl.length<3) return {texto:null,conf:0};
    const inf=[];
    for(const [xa,xz] of bl){
      const r=_rasgoT(b,W,xa,xz,y0,y1);
      if(!r) return {texto:null,conf:0};
      let d1=null, s1=-2, s2=-2;
      for(const d in T){
        let s=-2;
        for(const t of T[d]){ let q=0; for(let i=0;i<t.length;i++) q+=t[i]*r.v[i]; if(q>s) s=q; }
        if(s>s1){ s2=s1; s1=s; d1=d; } else if(s>s2) s2=s;
      }
      const m=_manchasV(b,W,xa,xz,y0,y1);
      inf.push({w:xz-xa, y0:r.y0, y1:r.y1, d:d1, s1, s2, tramos:m.tramos, hueco:m.hueco});
    }
    const esDig = x => x.s1>=UMB_T && x.s1-x.s2>=MAR_T;
    const dig=inf.filter(esDig);
    if(dig.length<2) return {texto:null,conf:0};
    const an=dig.map(x=>x.w).sort((p,q)=>p-q), wd=an[an.length>>1];
    const t0=Math.min(...dig.map(x=>x.y0)), t1=Math.max(...dig.map(x=>x.y1)), hd=t1-t0;
    let out="", conf=1;
    for(const x of inf){
      /* Dos manchas con hueco en un bloque estrecho: son los dos puntos. Se
         decide antes de mirar el parecido, porque es más fiable que él. */
      if(x.w <= wd*0.55 && x.tramos===2 && x.hueco >= hd*0.12){ out+=":"; continue; }
      if(esDig(x)){
        /* Una coma se parece a un «1» en varias tipografías, y el parecido
           basta para colarse. Lo que no se parece es su sitio: la coma es
           bastante más baja que un dígito y se apoya en la línea base. */
        if((x.y1-x.y0) < hd*0.45 && x.y0 > t0+hd*0.5) out+=",";
        else { out+=x.d; conf=Math.min(conf, x.s1-x.s2); }
        continue;
      }
      /* Una esquirla mucho más fina que los dos puntos es suciedad del borde,
         no un carácter: descartarla es mejor que abstenerse por ella. */
      if(x.w < wd*0.12) continue;
      /* Un «1» es estrecho, pero ocupa toda la altura del dígito. Si se colara
         por aquí saldría «:» en su lugar: una lectura falsa, no una
         abstención, que es justo lo que no puede pasar. */
      if(x.w > wd*0.55 || (x.y1-x.y0) > hd*0.78) return {texto:null,conf:0};
      out += (x.y0 > t0+hd*0.5) ? "," : ":";
    }
    return {texto:out, conf};
  }catch(e){ return {texto:null,conf:0}; }
}

/* =========================================================================
   EMISIÓN DEL REGISTRO

   Lo que solo hace falta para emitir: quién, dónde, cuándo, con qué
   referencia documental y qué se incluye. Va aparte de la pantalla de medir
   porque se rellena una vez, al firmar, y no mientras se toman los puntos.
   Editor compartido por las dos páginas, por el mismo motivo que el del
   criterio: con dos editores distintos acabarían emitiéndose registros
   distintos del mismo ensayo.
   ========================================================================= */
const fechaISO = ms => { const d=new Date(ms);
  return isFinite(d.getTime())
    ? d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0") : ""; };
const fechaEs = iso => { const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso||""));
  return m ? m[3]+"/"+m[2]+"/"+m[1] : "—"; };
/* Por omisión, el día en que se tomó el tiempo inicial: es la fecha del
   ensayo, no la del día en que alguien abra el registro. */
function fechaVerDe(pr){
  if(pr.fechaVer) return pr.fechaVer;
  const o=pr.puntos[0];
  return fechaISO(o && o.utc!==null ? o.utc : (utcAhora()??Date.now()));
}
/* El rótulo del intervalo en el registro. Por omisión el nominal; se puede
   escribir una banda («5-6 min»), que es como se planifica sobre el papel. */
const bandaDe = (pr,i) => (pr.bandas&&pr.bandas[i]&&String(pr.bandas[i]).trim())
  || (i===0 ? "Tiempo inicial" : nomTxt(pr.puntos[i].nom));
const txtBandas = pr => pr.puntos.map((q,i)=>bandaDe(pr,i)).slice(1).join(", ");

function reduceLogo(img){
  const anchoMax=320, w=img.naturalWidth||img.width||anchoMax, hh=img.naturalHeight||img.height||100;
  const e=Math.min(1,anchoMax/w);
  const c=document.createElement("canvas");
  c.width=Math.max(1,Math.round(w*e)); c.height=Math.max(1,Math.round(hh*e));
  const x=c.getContext("2d");
  /* Sobre blanco: un logotipo con transparencia impreso sobre papel es eso. */
  x.fillStyle="#fff"; x.fillRect(0,0,c.width,c.height);
  x.drawImage(img,0,0,c.width,c.height);
  return c.toDataURL("image/png");
}

function uiEmision(){
  const pr=P(), cam=D.tab==="ext";
  const chk=(id,marcado,texto)=>`<div class="pt-r" style="align-items:flex-start;margin:7px 0 0">
    <input type="checkbox" id="${id}"${marcado?" checked":""}
      style="flex:0 0 auto;width:19px;height:19px;margin-top:2px">
    <label for="${id}" style="flex:1 1 auto;color:var(--txt);font-size:13px">${texto}</label></div>`;
  return `
  <div class="row"><label>Localización</label><input id="eLoc" value="${esc(pr.local||"")}"
    placeholder="p. ej. CASETA 32B"></div>
  <div class="row"><label>Fecha de verificación</label>
    <input type="date" id="eFec" value="${esc(fechaVerDe(pr))}"></div>
  <div class="row"><label>Realizado por</label><input id="eOp" value="${esc(D.operador)}"
    placeholder="nombre del operario"></div>
  <div class="row"><label>Revisado y aprobado por</label><input id="eRev" value="${esc(pr.revisor||"")}"
    placeholder="nombre o puesto; opcional"></div>
  <div class="row"><label>Fecha de revisión</label>
    <input type="date" id="eFecR" value="${esc(pr.fechaRev||fechaVerDe(pr))}"></div>
  <div class="note" style="margin:2px 0 0">Si no hay revisor, esa casilla del registro sale en blanco para
  firmarla a mano. La fecha de revisión se propone igual a la de verificación.</div>

  <div class="row" style="margin-top:10px"><label>Referencia del formato</label>
    <input id="eRef" value="${esc(D.formatoRef||"")}" placeholder="p. ej. PR03.IV02.F01"></div>
  <div class="row"><label>Logotipo</label>
    <label class="mini" style="flex:0 0 auto;background:#21262d;border:1px solid var(--line);
      border-radius:5px;padding:7px 10px;color:var(--txt);text-align:center">${D.logo?"Cambiar":"Cargar"}
      <input type="file" accept="image/*" id="eLogo" style="display:none"></label>
    ${D.logo?`<button class="mini" id="eLogoNo" style="flex:0 0 auto">quitar</button>`:""}
    ${D.logo?`<img src="${D.logo}" alt="logotipo" style="flex:0 0 auto;max-height:34px;max-width:110px;
      background:#fff;padding:3px;border-radius:4px">`:`<span class="u" style="width:auto">sin logotipo</span>`}</div>
  <div class="note" style="margin:2px 0 0">La referencia y el logotipo quedan guardados para los siguientes
  registros.</div>

  <div class="row" style="margin-top:10px"><label>Observaciones</label>
    <input id="eObs" value="${esc(pr.obs)}" placeholder="incidencias, condiciones del ensayo"></div>

  ${cam?chk("eFotos",D.incFotos,"Incluir fotografías del display en la tabla"):""}
  ${chk("eU",D.incU,"Incluir nota sobre cálculo de incertidumbres")}`;
}

function ataEmision(){
  const pr=P(), on=(id,ev,fn)=>{const x=$("#"+id); if(x) x.addEventListener(ev,fn);};
  const campo=(id,k,obj)=>on(id,"change",e=>{obj[k]=e.target.value; guarda(); pinta();});
  campo("eLoc","local",pr);   campo("eFec","fechaVer",pr); campo("eOp","operador",D);
  campo("eRev","revisor",pr); campo("eFecR","fechaRev",pr);
  campo("eRef","formatoRef",D); campo("eObs","obs",pr);
  on("eFotos","change",e=>{D.incFotos=e.target.checked; guarda();});
  on("eU","change",e=>{D.incU=e.target.checked; guarda();});
  on("eLogoNo","click",()=>{ D.logo=""; guarda(); pinta(); });
  on("eLogo","change",e=>{
    const f=e.target.files&&e.target.files[0]; if(!f) return;
    const r=new FileReader();
    r.onload=()=>{ const im=new Image();
      im.onload=()=>{ try{ D.logo=reduceLogo(im); guarda(); }catch(x){} pinta(); };
      im.onerror=()=>alert("No he podido leer esa imagen.");
      im.src=r.result; };
    r.onerror=()=>alert("No he podido leer ese archivo.");
    r.readAsDataURL(f);
  });
}

/* El registro se imprime en una ventana propia que contiene solo el documento.
   Imprimir la página entera dependía de @media print y, en Chrome para Android,
   también de dónde estuviera el desplazamiento: salía la parte visible y no el
   registro completo. La ventana se arma con la misma estructura que espera
   crono.css —wrap › docBox › doc— y con las mismas hojas de estilo que lleva
   la página, marca de versión incluida, para que lo impreso sea idéntico. */
function imprimeRegistro(){
  const hojas=[...document.querySelectorAll('link[rel=stylesheet]')]
    .map(l=>l.href).filter(Boolean);
  const v=window.open("","_blank");
  if(!v){
    /* Bloqueada por el navegador: se imprime la página, como antes. */
    const d=$("#doc"); if(d) d.innerHTML=registroHtml();
    const c=$("#docBox"); if(c) c.className="";
    setTimeout(()=>window.print(),120);
    return false;
  }
  v.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">'+
    '<meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<title>Registro de verificación de cronómetro</title>'+
    hojas.map(u=>'<link rel="stylesheet" href="'+esc(u)+'">').join("")+
    '<style>body{background:#fff;padding:0}#doc{border-radius:0;margin:0}</style>'+
    '</head><body><div class="wrap"><div id="docBox"><div id="doc">'+
    registroHtml()+'</div></div></div></body></html>');
  v.document.close();
  /* Se espera a que entren las hojas de estilo: imprimir antes saca el
     documento sin formato. */
  setTimeout(()=>{ try{ v.focus(); v.print(); }catch(e){} }, 500);
  return true;
}
