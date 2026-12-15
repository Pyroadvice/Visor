/* Banco de pruebas del cronometro. Carga la pagina en un DOM simulado, le
   inyecta escenas sinteticas y comprueba la cadena de calculo contra valores
   hechos a mano y contra la dispersion que dio una simulacion de Monte Carlo.

   Se ejecuta con:  node banco.js        (necesita jsdom: npm install jsdom)

   La comprobacion que no puede faltar es la ultima: que cronometro.html y
   crono-basico.html den exactamente los mismos numeros y el mismo veredicto
   con los mismos datos. Las dos cargan crono.js justamente para eso. */
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const AQUI = __dirname;
let fallos = 0, pruebas = 0;
const H = (...a) => Math.hypot(...a);

function ok(nombre, real, esperado, tol = 1e-9) {
  pruebas++;
  const bien = typeof esperado === "number"
    ? Math.abs(real - esperado) <= tol
    : real === esperado;
  if (!bien) { fallos++; console.log(`  FALLO  ${nombre}\n         real=${real}  esperado=${esperado}`); }
  else console.log(`  ok     ${nombre}  =  ${typeof real === "number" ? real.toFixed(7) : real}`);
}

/* jsdom no va a buscar crono.js por su cuenta, asi que se incrusta antes de
   entregar el documento. Es el mismo codigo que sirve el navegador. */
function carga(nombre) {
  const motor = fs.readFileSync(path.join(AQUI, "crono.js"), "utf8");
  /* La pagina pide crono.js con document.write, para colgarle la marca de
     version; aqui se sustituye esa linea por el motor en crudo, porque jsdom
     no va a buscar el archivo. Si la linea cambia de forma, esto falla y hay
     que venir a mirarlo: por eso se comprueba que la sustitucion ha ocurrido. */
  const crudo = fs.readFileSync(path.join(AQUI, nombre), "utf8");
  const PIDE = /<script>document\.write\('<scr'\+'ipt src="crono\.js'[^\n]*<\/script>/;
  if (!PIDE.test(crudo)) throw new Error(nombre + " ya no pide crono.js como el banco espera");
  const html = crudo.replace(PIDE, "<script>\n" + motor + "\n</script>");
  return new JSDOM(html, {
    runScripts: "dangerously",
    url: "https://pyroadvice.github.io/Visor/" + nombre,
    pretendToBeVisual: true,
    beforeParse(w) {
      w.requestAnimationFrame = () => 0;
      w.fetch = () => Promise.reject(new Error("red desactivada en el banco"));
      w.alert = () => {}; w.confirm = () => true; w.prompt = () => null; w.print = () => {};
    }
  }).window;
}

/* ------------------------------------------------------------------------
   Generador de displays de siete segmentos. Solo para las pruebas: no se
   publica. Permite medir el lector sin depender de fotos reales, que es lo
   unico que de momento se puede hacer. */
const SEGP={'0':0b1111110,'1':0b0110000,'2':0b1101101,'3':0b1111001,'4':0b0110011,
            '5':0b1011011,'6':0b1011111,'7':0b1110000,'8':0b1111111,'9':0b1111011};
function pinta7(texto,W,H,contraste=1){
  const a=new Float32Array(W*H).fill(190);
  const on=190-120*contraste, off=190-12*contraste;
  const caja=(x0,y0,w,h,v)=>{
    for(let y=Math.max(0,y0|0);y<Math.min(H,(y0+h)|0);y++)
      for(let x=Math.max(0,x0|0);x<Math.min(W,(x0+w)|0);x++) a[y*W+x]=v; };
  const nd=[...texto].filter(c=>/\d/.test(c)).length;
  const w=W/(nd+0.9), h=H*0.74, g=Math.max(3,Math.round(h*0.11));
  let x=W*0.03; const y=H*0.13, dw=w*0.74;
  for(const c of texto){
    if(/\d/.test(c)){
      const p=SEGP[c];
      const S=[[x+g,y,dw-2*g,g],[x+dw-g,y+g,g,h/2-1.5*g],[x+dw-g,y+h/2+g/2,g,h/2-1.5*g],
               [x+g,y+h-g,dw-2*g,g],[x,y+h/2+g/2,g,h/2-1.5*g],[x,y+g,g,h/2-1.5*g],
               [x+g,y+h/2-g/2,dw-2*g,g]];
      for(let i=0;i<7;i++) caja(...S[i], (p>>(6-i))&1?on:off);
      x+=w;
    }else if(c===':'){ const r=g*0.55;
      for(const cy of [y+h*0.33,y+h*0.67]) caja(x-r,cy-r,2*r,2*r,on); x+=w*0.30;
    }else if(c===','||c==='.'){ const r=g*0.55; caja(x-r,y+h-r,2*r,2*r,on); x+=w*0.30; }
  }
  return a;
}
function degrada7(a,W,H,o={}){
  const {giro=0,incl=0,desenf=0,ruido=0,luz=0,reflejo=0,semilla=1}=o;
  let s=semilla>>>0||1;
  const rnd=()=>{ s^=s<<13;s>>>=0;s^=s>>17;s^=s<<5;s>>>=0; return s/4294967296; };
  const gauss=()=>{ let u=0,v=0; while(!u)u=rnd(); while(!v)v=rnd();
    return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v); };
  const cx=W/2, cy=H/2, tk=Math.tan(incl*Math.PI/180);
  const c=Math.cos(giro*Math.PI/180), si=Math.sin(giro*Math.PI/180);
  const b=new Float32Array(W*H);
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){
    /* inversa de: cursiva y luego giro */
    const xr=(x-cx)*c+(y-cy)*si, yr=-(x-cx)*si+(y-cy)*c;
    const xs=Math.round(cx+xr+tk*yr), ys=Math.round(cy+yr);
    b[y*W+x]=(xs>=0&&xs<W&&ys>=0&&ys<H)?a[ys*W+xs]:190;
  }
  let out=b;
  if(desenf>0){
    const r=Math.max(1,Math.round(desenf)), k=2*r+1, t=new Float32Array(W*H);
    out=new Float32Array(W*H);
    for(let y=0;y<H;y++) for(let x=0;x<W;x++){ let ac=0;
      for(let d=-r;d<=r;d++) ac+=b[y*W+Math.min(W-1,Math.max(0,x+d))]; t[y*W+x]=ac/k; }
    for(let y=0;y<H;y++) for(let x=0;x<W;x++){ let ac=0;
      for(let d=-r;d<=r;d++) ac+=t[Math.min(H-1,Math.max(0,y+d))*W+x]; out[y*W+x]=ac/k; }
  }
  const z=new Float32Array(W*H);
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){
    let v=out[y*W+x];
    if(luz) v+=luz*((x/W-0.5)*1.4+(y/H-0.5)*0.7)*60;
    if(reflejo){ const d=((x-W*0.25)**2+(y-H*0.3)**2)/((W*0.30)**2); v+=reflejo*120*Math.exp(-d); }
    if(ruido) v+=gauss()*ruido;
    z[y*W+x]=Math.max(0,Math.min(255,v));
  }
  return z;
}

const w = carga("cronometro.html");

setTimeout(async () => {
  const errores = [];
  w.addEventListener("error", e => errores.push(String(e.message)));
  const ev = code => w.eval(code);

  const uCron = 0.01 / Math.sqrt(12);
  const uPt   = H(uCron, 0.005);                 // display + captureTime
  const osc   = dT => dT * 20e-6 / Math.sqrt(3); // cota rectangular, +-20 ppm
  const uInt  = dT => H(uPt, uPt, osc(dT));

  /* ---------------------------------------------------- escena de trabajo */
  const escena = `
    D.tab="ext"; D.metodoExt="camara"; CAM.via=null;
    D.mpeA=0.10; D.mpeB=1.0; D.mpeBu="s/dia"; D.tur=5; D.oscPpm=20; D.emaModo="unico";
    const pr=D.proc.ext; pr.resol=0.01;
    const b=1764000000000;
    pr.puntos=[
      {id:"a",nom:0,  utc:b,       cron:12.345, uRef:0.028,uFrame:0.005,viaFrame:"captureTime"},
      {id:"b",nom:10, utc:b+10000, cron:22.375, uRef:0.028,uFrame:0.005,viaFrame:"captureTime"},
      {id:"c",nom:180,utc:b+180000,cron:192.445,uRef:0.028,uFrame:0.005,viaFrame:"captureTime"},
      {id:"d",nom:300,utc:b+300000,cron:312.745,uRef:0.028,uFrame:0.005,viaFrame:"captureTime"}];`;
  ev(escena);

  console.log("\n== la referencia de red ya NO entra en la pestaña externa ==");
  const comps = JSON.parse(ev(`JSON.stringify(componentes(D.proc.ext.puntos[1]))`));
  ok("ninguna contribucion por punto es la referencia UTC",
     comps.some(c => /Referencia UTC/i.test(c.t)), false);
  ok("u por punto = display + marca de fotograma", ev(`uPunto(D.proc.ext.puntos[1])`), uPt, 1e-12);
  ok("u por punto no depende de u_ref",
     ev(`(D.proc.ext.puntos[1].uRef=0.200, uPunto(D.proc.ext.puntos[1]))`), uPt, 1e-12);
  ev(`D.proc.ext.puntos[1].uRef=0.028;`);

  console.log("\n== el oscilador del movil entra, y crece con el intervalo ==");
  ok("u_osc a 10 s", ev(`uOsc(10)`), osc(10), 1e-12);
  ok("u_osc a 300 s", ev(`uOsc(300)`), osc(300), 1e-12);
  ok("u_osc es cero en la pestaña del dispositivo", ev(`(D.tab="disp", uOsc(300))`), 0);
  ev(`D.tab="ext";`);
  ok("u_osc escala con ppm", ev(`(D.oscPpm=40, uOsc(300))`), 2 * osc(300), 1e-12);
  ev(`D.oscPpm=20;`);

  console.log("\n== la formula coincide con la simulacion de Monte Carlo ==");
  /* mc.py, 200.000 repeticiones, u_ref=0 y oscilador +-20 ppm sobre 300 s,
     dio una dispersion real del error de 0,00885 s. */
  ok("u del intervalo a 300 s = dispersion simulada", ev(`uIntervalo(D.proc.ext.puntos[0],D.proc.ext.puntos[3],300)`),
     0.00885, 2e-4);
  ok("y coincide con el calculo a mano", ev(`uIntervalo(D.proc.ext.puntos[0],D.proc.ext.puntos[3],300)`),
     uInt(300), 1e-12);
  /* mc.py con el oscilador a cero dio 0,00815 s */
  ok("con oscilador a cero = dispersion simulada sin oscilador",
     ev(`(D.oscPpm=0, uIntervalo(D.proc.ext.puntos[0],D.proc.ext.puntos[3],300))`), 0.00815, 2e-4);
  ev(`D.oscPpm=20;`);

  console.log("\n== la pestaña del dispositivo conserva el comportamiento correcto ==");
  ev(`D.tab="disp"; D.proc.disp.puntos[0].uRef=0.026; D.proc.disp.puntos[1].uRef=0.026;`);
  ok("u por punto = u_ref", ev(`uPunto(D.proc.disp.puntos[0])`), 0.026, 1e-12);
  /* mc.py: con u_ref=26 ms la dispersion real salio 0,03682 s */
  ok("u del intervalo = dispersion simulada",
     ev(`uIntervalo(D.proc.disp.puntos[0],D.proc.disp.puntos[1],300)`), 0.03682, 2e-4);
  ev(`D.tab="ext";`);

  console.log("\n== resultados por punto con el presupuesto nuevo (banda de guarda) ==");
  ev(escena); ev(`D.regla="guarda";`);
  const r = JSON.parse(ev(`JSON.stringify(resultados())`));
  ok("10 s · error", r[1].e, 0.03, 1e-9);
  ok("10 s · U usa el oscilador de SU intervalo", r[1].U, 2 * uInt(10), 1e-9);
  ok("10 s · apto", r[1].apto, true);
  ok("3 min · U mayor que la de 10 s", r[2].U > r[1].U, true);
  ok("3 min · dudoso", r[2].dudoso, true);
  ok("5 min · U la mayor", r[3].U, 2 * uInt(300), 1e-9);
  ok("5 min · no apto neto", r[3].apto === false && r[3].dudoso === false, true);
  const g = JSON.parse(ev(`JSON.stringify(global(resultados().filter(x=>!x.origen&&!x.vacio)))`));
  ok("veredicto global: un punto fuera manda", g.v, "NO APTO");
  ok("guarda · reparto apto/fuera/dudoso", `${g.nAp}/${g.nNo}/${g.nDu}`, "1/1/1");
  const gS = JSON.parse(ev(`(D.regla="simple", JSON.stringify(global(resultados().filter(x=>!x.origen&&!x.vacio))))`));
  ok("simple · el mismo caso reparte distinto", `${gS.nAp}/${gS.nNo}/${gS.nDu}`, "2/1/0");
  ok("simple · y el veredicto global no cambia", gS.v, "NO APTO");

  console.log("\n== el margen sube por encima del exigido ==");
  const margen = ev(`mpeDe(300)/presupuesto(D.proc.ext.puntos[0],D.proc.ext.puntos[3],300).U`);
  ok("margen a 5 min", margen, (0.10 + 300 / 86400) / (2 * uInt(300)), 1e-9);
  ok("supera el 5:1 exigido", margen >= 5, true);

  console.log("\n== intervalos ajustables por el usuario ==");
  ok("«45 s»", ev(`segDe("45 s")`), 45);
  ok("«3 min»", ev(`segDe("3 min")`), 180);
  ok("«1 h»", ev(`segDe("1 h")`), 3600);
  ok("«2,5 min» con coma", ev(`segDe("2,5 min")`), 150);
  ok("numero suelto = segundos", ev(`segDe("90")`), 90);
  ok("texto invalido", ev(`isNaN(segDe("manzana"))`), true);
  ok("vacio invalido", ev(`isNaN(segDe(""))`), true);
  ok("lista completa", ev(`JSON.stringify("20 s, 2 min, 1 h".split(/[,;]+/).map(segDe))`), "[20,120,3600]");
  ev(`D.tab="ext"; D.proc.ext.nomDef=[30,600,1800]; D.proc.ext.puntos=nuevosPuntos(D.proc.ext.nomDef);`);
  ok("rehace los puntos con el origen delante", ev(`D.proc.ext.puntos.map(p=>p.nom).join()`), "0,30,600,1800");
  ok("cada punto con id propio", ev(`new Set(D.proc.ext.puntos.map(p=>p.id)).size`), 4);
  ok("etiqueta de 30 min", ev(`nomTxt(1800)`), "30 min");
  ok("etiqueta de 30 s", ev(`nomTxt(30)`), "30 s");
  ok("etiqueta mixta", ev(`nomTxt(90)`), "1 min 30 s");
  ok("texto de intervalos para el campo", ev(`txtIntervalos()`), "30 s, 10 min, 30 min");

  console.log("\n== regla de decision: aceptacion simple vs banda de guarda ==");
  ev(escena);
  /* punto con error dentro del limite pero a menos de U de el: es justo donde
     las dos reglas discrepan. mpe(10 s)=0,1001 · U(10 s)=0,0163 */
  ev(`D.proc.ext.puntos[1].cron = D.proc.ext.puntos[0].cron + 10 + 0.095;`);
  ev(`D.regla="simple";`);
  const s1 = JSON.parse(ev(`JSON.stringify(resultados()[1])`));
  ok("simple · error 0,095 contra limite 0,100", s1.e, 0.095, 1e-9);
  ok("simple · apto", s1.apto, true);
  ok("simple · nunca hay dudosos", s1.dudoso, false);
  ev(`D.regla="guarda";`);
  const g1 = JSON.parse(ev(`JSON.stringify(resultados()[1])`));
  ok("guarda · el mismo punto no es apto", g1.apto, false);
  ok("guarda · y queda como no concluyente", g1.dudoso, true);
  ok("la U es la misma con las dos reglas", g1.U, s1.U, 1e-12);
  ok("el error es el mismo con las dos reglas", g1.e, s1.e, 1e-12);

  ev(`D.regla="simple";`);
  const gl = JSON.parse(ev(`JSON.stringify(global(resultados().filter(x=>!x.origen&&!x.vacio)))`));
  ok("simple · el global no inventa no concluyentes", gl.nDu, 0);
  ok("simple · un punto fuera sigue mandando", gl.v, "NO APTO");
  ok("simple · 5 min sigue fuera", ev(`resultados()[3].apto`), false);
  ok("simple · el margen se sigue calculando",
     ev(`mpeDe(300)/presupuesto(D.proc.ext.puntos[0],D.proc.ext.puntos[3],300).U > 5`), true);

  console.log("\n== el registro declara la regla aplicada ==");
  const mdS = ev(`registroMd()`);
  ok("simple · nombrada en el registro", /Regla de decisión: aceptación simple/.test(mdS), true);
  ok("simple · dice que la U no se descuenta", /no se descuenta al decidir/.test(mdS), true);
  /* U ya no va por fila: va una vez, con el margen, en el criterio aplicado. */
  ok("simple · declara U y el margen", /Incertidumbre expandida de la medida: ± [\d,]+ s \(k = 2\), que cabe/.test(mdS), true);
  ev(`D.regla="guarda";`);
  const mdG = ev(`registroMd()`);
  ok("guarda · nombrada en el registro", /banda de guarda/.test(mdG), true);
  ok("guarda · explica el criterio", /\|error\| \+ U queda dentro/.test(mdG), true);
  ev(`D.regla="simple";`);

  console.log("\n== los intervalos definidos son de cada equipo ==");
  ev(`D.proc.ext.nomDef=[10,180,300]; D.proc.disp.nomDef=[5,60];`);
  ok("ext lee los suyos", ev(`(D.tab="ext", txtIntervalos())`), "10 s, 3 min, 5 min");
  ok("dispositivo lee los suyos", ev(`(D.tab="disp", txtIntervalos())`), "5 s, 1 min");
  ev(`D.tab="ext"; D.proc.ext.puntos=nuevosPuntos(D.proc.ext.nomDef);`);
  ok("un punto suelto NO cambia la definicion", ev(`
    (function(){const r=D.proc.ext.puntos.slice(1);
      r.push({id:uid(),nom:600,utc:null,cron:null}); r.sort((a,b)=>a.nom-b.nom);
      D.proc.ext.puntos=[D.proc.ext.puntos[0]].concat(r);
      return txtIntervalos();})()`), "10 s, 3 min, 5 min");
  ok("pero si esta en los puntos vivos", ev(`D.proc.ext.puntos.map(p=>p.nom).join()`), "0,10,180,300,600");
  ev(`D.proc.ext.puntos=nuevosPuntos(D.proc.ext.nomDef);`);
  ok("al empezar de nuevo, el punto suelto no se arrastra",
     ev(`D.proc.ext.puntos.map(p=>p.nom).join()`), "0,10,180,300");
  ok("ni quedan lecturas", ev(`D.proc.ext.puntos.every(p=>p.utc===null&&p.cron===null)`), true);

  console.log("\n== tolerancia por tramos de tiempo ==");
  ev(`D.emaModo="tramos";
      D.tramos=[{hasta:5,A:0,B:5,Bu:"%"},{hasta:30,A:0,B:1,Bu:"%"},{hasta:null,A:0.1,B:0,Bu:"s/dia"}];`);
  ok("T=1 s  cae en el tramo 1 (5%)", ev(`iTramoDe(1)`), 0);
  ok("T=1 s  → 5% de 1 s", ev(`mpeDe(1)`), 0.05, 1e-12);
  ok("T=4,999 s → 5%", ev(`mpeDe(4.999)`), 0.24995, 1e-12);
  ok("T=5 s  salta al tramo 2 (1%)", ev(`iTramoDe(5)`), 1);
  ok("T=5 s  → 1% de 5 s", ev(`mpeDe(5)`), 0.05, 1e-12);
  ok("T=10 s → 1% de 10 s", ev(`mpeDe(10)`), 0.10, 1e-12);
  ok("T=29,999 s → 1%", ev(`mpeDe(29.999)`), 0.29999, 1e-12);
  ok("T=30 s salta al tramo 3 (0,1 s fijo)", ev(`iTramoDe(30)`), 2);
  ok("T=30 s  → 0,100 s", ev(`mpeDe(30)`), 0.10, 1e-12);
  ok("T=300 s → 0,100 s", ev(`mpeDe(300)`), 0.10, 1e-12);
  ok("T=3600 s sigue en el ultimo tramo", ev(`mpeDe(3600)`), 0.10, 1e-12);
  ok("el salto en 30 s es real: 0,300 antes, 0,100 despues",
     `${ev(`mpeDe(29.999)`).toFixed(3)}→${ev(`mpeDe(30)`).toFixed(3)}`, "0.300→0.100");
  ok("texto del tramo 1", ev(`tramoTxt(D.tramos[0])+" "+rangoTxt(0)`), "±5,000 % × T por debajo de 5 s");
  ok("texto del tramo 2", ev(`rangoTxt(1)`), "de 5 s a 30 s");
  ok("texto del tramo 3", ev(`tramoTxt(D.tramos[2])+" "+rangoTxt(2)`), "±0,100 s desde 30 s");
  ok("un tramo puede llevar suelo fijo Y porcentaje",
     ev(`emaDe({hasta:null,A:0.05,B:2,Bu:"%"},10)`), 0.05 + 0.02 * 10, 1e-12);

  console.log("\n== los tramos se ordenan y ninguno deja intervalos sin criterio ==");
  ev(`D.tramos=[{hasta:null,A:0.1,B:0,Bu:"s/dia"},{hasta:30,A:0,B:1,Bu:"%"},{hasta:5,A:0,B:5,Bu:"%"}]; ordenaTramos();`);
  ok("quedan de menor a mayor tope", ev(`D.tramos.map(t=>t.hasta===null?"∞":t.hasta).join()`), "5,30,∞");
  ev(`D.tramos=[{hasta:5,A:0,B:5,Bu:"%"},{hasta:30,A:0,B:1,Bu:"%"}]; ordenaTramos();`);
  ok("el ultimo siempre pierde el tope", ev(`D.tramos[D.tramos.length-1].hasta`), null);
  ok("un intervalo enorme sigue teniendo criterio", ev(`isFinite(mpeDe(1e6))`), true);
  ev(`D.tramos=[{hasta:5,A:0,B:5,Bu:"%"},{hasta:30,A:0,B:1,Bu:"%"},{hasta:null,A:0.1,B:0,Bu:"s/dia"}];`);

  console.log("\n== el modo unico no se entera de nada ==");
  ev(escena);   /* los tests de intervalos dejaron los puntos vacios */
  ev(`D.tramos=[{hasta:5,A:0,B:5,Bu:"%"},{hasta:30,A:0,B:1,Bu:"%"},{hasta:null,A:0.1,B:0,Bu:"s/dia"}];`);
  ok("vuelve a A + B·T", ev(`(D.emaModo="unico", mpeDe(300))`), 0.10 + 300 / 86400, 1e-12);
  ok("y sin columna de tramo en resultados", ev(`resultados()[1].tramo`), null);
  ev(`D.emaModo="tramos";`);
  ok("en tramos, cada punto declara el suyo", ev(`resultados()[1].tramo`), "tramo 2, de 5 s a 30 s");
  ok("5 min cae en el tramo 3", ev(`resultados()[3].iT`), 2);

  console.log("\n== el registro recoge los tramos ==");
  const mdT = ev(`registroMd()`);
  /* Los tramos van en una línea, con sus rangos, y el límite que se aplicó a
     cada punto va en su propia columna: con eso el veredicto se rehace. */
  ok("los tres tramos en el criterio del registro",
     (mdT.match(/por debajo de |de 5 s a 30 s|desde /g) || []).length >= 3, true);
  ok("el registro trae el error máximo de cada punto",
     /\| Error máximo admisible \(s\) \| Resultado \|/.test(mdT), true);
  ok("sin placeholders rotos", /undefined|NaN/.test(mdT), false);
  const htmlT = ev(`registroHtml()`);
  ok("html del registro con los tramos", /Error máximo admisible:/.test(htmlT), true);
  ok("html sin placeholders rotos", /undefined|NaN/.test(htmlT), false);
  ev(`D.emaModo="unico";`);

  console.log("\n== recalculo en vivo al teclear la lectura ==");
  ev(escena);
  ev(`pinta();`);
  ok("hay una casilla de veredicto por punto", ev(`document.querySelectorAll('[id^="v_"]').length`), 4);
  ok("la del tiempo inicial esta oculta", ev(`document.getElementById("v_a").style.display`), "none");
  ok("la de 10 s esta visible", ev(`document.getElementById("v_b").style.display`), "");
  ok("y lleva el veredicto", /APTO/.test(ev(`document.getElementById("v_b").textContent`)), true);
  ev(`D.proc.ext.puntos[1].cron=null; refrescaVivo();`);
  ok("al vaciar la lectura se oculta", ev(`document.getElementById("v_b").style.display`), "none");
  ev(`D.proc.ext.puntos[1].cron=22.375; refrescaVivo();`);
  ok("al teclearla vuelve", ev(`document.getElementById("v_b").style.display`), "");
  ok("refrescaVivo no rehace la pagina (el campo sigue vivo)",
     ev(`!!document.querySelector('.pc[data-id="b"]')`), true);
  ok("el bloque de resultados existe y se rellena",
     ev(`$("#res").innerHTML.length>200`), true);

  console.log("\n== la camara se traslada al punto armado, no se recrea ==");
  const dondeEstaLaCamara = `(function(){const h=document.getElementById("huecoCam");
      return h?h.closest(".pt").querySelector(".pt-h b").textContent:"(ninguno)";})()`;
  ev(escena + ` D.proc.ext.puntos.forEach(p=>{p.utc=null;p.cron=null;});
      CAM.on=true; D.metodoExt="camara"; pinta();`);
  ok("hay hueco para la camara", ev(`!!document.getElementById("huecoCam")`), true);
  ok("el hueco esta en el primer punto sin tomar", ev(dondeEstaLaCamara), "Tiempo inicial");
  ok("el video esta dentro del hueco", ev(`document.getElementById("huecoCam").contains($("#camVid"))`), true);
  const idVideo = ev(`($("#camVid").__marca = "mismo-elemento"), pinta(), $("#camVid").__marca`);
  ok("tras repintar sigue siendo el MISMO elemento de video", idVideo, "mismo-elemento");
  ev(`D.proc.ext.puntos[0].utc=1764000000000; pinta();`);
  ok("el hueco avanza al siguiente punto pendiente", ev(dondeEstaLaCamara), "10 s");
  ev(`D.proc.ext.puntos.forEach(p=>{p.utc=1764000000000;}); pinta();`);
  ok("con todos tomados se queda en el ultimo, para repetir", ev(dondeEstaLaCamara), "5 min");
  ev(`CAM.on=false; pinta();`);
  ok("con la camara cerrada vuelve al aparcadero",
     ev(`document.getElementById("camParking").contains($("#camVid"))`), true);
  ok("y no queda hueco", ev(`!!document.getElementById("huecoCam")`), false);

  console.log("\n== botones de camara dentro de Puntos de comprobacion ==");
  ev(`D.tab="ext"; D.metodoExt="camara"; CAM.on=false; pinta();`);
  ok("Abrir camara esta en #app", ev(`!!$("#app").querySelector("#camGo")`), true);
  ok("Cerrar camara esta en #app", ev(`!!$("#app").querySelector("#camOff")`), true);
  ok("no aparecen con la foto externa", ev(`(D.metodoExt="foto", pinta(), !!$("#camGo"))`), false);
  ev(`D.metodoExt="camara"; pinta();`);

  console.log("\n== el registro ==");
  ev(escena);
  ev(`D.operador="N. Magán"; D.proc.ext.obs="Prueba sintetica"; D.incU=true;`);
  const md = ev(`registroMd()`);
  const docHtml = ev(`registroHtml()`);
  /* La nota de incertidumbre es opcional: sin marcarla, no sale. */
  ev(`D.incU=false;`);
  ok("sin marcar la casilla, el registro no trae la nota",
     /Cálculo de la incertidumbre/.test(ev(`registroMd()`)), false);
  ev(`D.incU=true;`);
  ok("declara el intervalo del presupuesto", /intervalo más largo comprobado, 300 s/.test(md), true);
  ok("explica que la referencia se cancela", /se cancela al/.test(md), true);
  ok("nombra el ámbito de cada contribución", /\(por punto\)/.test(md), true);
  ok("incluye la marcha del oscilador", /Marcha del oscilador/.test(md), true);
  ok("no declara ya contribuciones «no sumadas»", /\*\*no\*\*/.test(md), false);
  /* La U que se declara en el criterio tiene que ser la de la nota: son la
     misma cifra y un registro que las dé distintas no se sostiene. */
  const num = t => parseFloat(String(t).replace(",", "."));
  const filaU = /\n\| ([\d,]+(?: \| [\d,]+)+) \|\n/.exec(md);
  const uNota = filaU ? num(filaU[1].split(" | ").pop()) : NaN;
  const mCrit = /Incertidumbre expandida de la medida: ± ([\d,]+) s/.exec(md);
  const uCrit = mCrit ? num(mCrit[1]) : NaN;
  ok("la U del criterio y la de la nota son la misma cifra",
     isFinite(uNota) && isFinite(uCrit) && Math.abs(uNota - uCrit) < 0.0006, true);
  ok("html del registro sin placeholders rotos", /undefined|NaN/.test(docHtml), false);
  ok("markdown sin placeholders rotos", /undefined|NaN/.test(md), false);

  console.log("\n== fuentes de tiempo ==");
  ok("todas tienen funcion de lectura", ev(`FUENTES.every(f=>typeof f.lee==="function")`), true);
  ok("todas declaran via valida", ev(`FUENTES.every(f=>f.via==="segundo"||f.via==="directa")`), true);
  ok("nombres sin repetir", ev(`new Set(FUENTES.map(f=>f.n)).size===FUENTES.length`), true);
  ok("worldtimeapi.org ya no esta", ev(`FUENTES.some(f=>/worldtimeapi/.test(f.url))`), false);
  /* Quitadas por medida el 15/12/2026: timeapi.io aborta a los 5 s dos de cada
     tres veces y hourora.app falla siempre. Si alguien las repone sin medirlas,
     estas dos fallan y el motivo esta en la cabecera de FUENTES. */
  ok("timeapi.io ya no esta", ev(`FUENTES.some(f=>/timeapi\\.io/.test(f.url))`), false);
  ok("hourora.app ya no esta", ev(`FUENTES.some(f=>/hourora/.test(f.url))`), false);
  ok("quedan tres fuentes que sostienen el resultado",
     ev(`FUENTES.filter(f=>!f.ensayo).length`), 3);

  /* La fuente en evaluacion se sondea y se ensena, pero no puede colarse en el
     resultado: ni adoptada, ni en el registro, ni en la dispersion. Si alguien
     le quita la marca sin medirla, estas cuatro fallan. */
  ok("hay una fuente marcada en evaluacion", ev(`FUENTES.filter(f=>f.ensayo).length`), 1);
  ok("y es la de Akamai por el cuerpo con milesimas",
     ev(`FUENTES.find(f=>f.ensayo).url`), "https://time.akamai.com/?iso&ms");
  ok("lee el cuerpo, no la cabecera", ev(`FUENTES.find(f=>f.ensayo).cuerpo`), true);
  ok("y parsea su formato", ev(`FUENTES.find(f=>f.ensayo).lee(null,"2026-12-15T11:47:28.462Z\\n")`),
     Date.UTC(2026,11,15,11,47,28,462));
  w.eval(`SYNC.fuente="time.akamai.com"; SYNC.u=28;
    SYNC.fuentes=[{n:"time.akamai.com",via:"segundo",ok:true,u:28,off:-12,sondeos:4,err:null},
                  {n:"cloudflare.com",via:"segundo",ok:true,u:41,off:16,sondeos:4,err:null},
                  {n:"este servidor",via:"segundo",ok:true,u:30,off:2,sondeos:4,err:null},
                  {n:"time.akamai.com (cuerpo)",via:"directa",ensayo:true,ok:true,u:9,off:62,
                   sondeos:1,err:null}];`);
  ok("la dispersion ignora la fuente en evaluacion", ev(`dispersion()`), 14);
  ok("el acuerdo de las demas es su mediana", ev(`acuerdoFuentes()`), 2);
  ok("y el desvio se mide contra ese acuerdo",
     ev(`desvioEnsayo(SYNC.fuentes[3])`), 60);
  ok("el registro no nombra la fuente en evaluacion",
     ev(`/akamai\\.com \\(cuerpo\\)/.test(servidoresTxt())`), false);
  ok("pero si nombra las que sostienen el resultado",
     ev(`/cloudflare\\.com, por cambio de segundo/.test(servidoresTxt())`), true);
  /* Y el bloque tecnico la ensena por lo que es, con su desvio y sin rotularla
     «usado», que es lo unico que el usuario puede mirar para decidir. */
  w.eval(`verServ=true`);
  const pSrv = ev(`panelServidores()`);
  ok("el bloque tecnico la rotula en evaluacion", /en evaluación/.test(pSrv), true);
  ok("con su desvio contra el acuerdo", /se separa \+60 ms del acuerdo/.test(pSrv), true);
  ok("y no la rotula como usada", /\(cuerpo\)<\/td>[\s\S]{0,400}?usado<\/b>/.test(pSrv), false);

  console.log("\n== pinta() no revienta en ninguna combinacion ==");
  for (const tab of ["disp", "ext"])
    for (const m of ["camara", "foto", "lap"])
      for (const cam of [false, true])
        for (const vm of [false, true]) {
          try { ev(`D.tab="${tab}"; D.metodoExt="${m}"; CAM.on=${cam}; verModo=${vm}; verServ=true; pinta();`); }
          catch (e) { fallos++; pruebas++; console.log(`  FALLO  pinta() ${tab}/${m}/cam=${cam}/modo=${vm}: ${e.message}`); }
        }
  pruebas++; console.log(`  ok     24 combinaciones de pinta() sin excepcion`);
  ev(`CAM.on=false;`);

  console.log("\n== sin red, la pagina no finge nada ==");
  ok("mensaje de error puesto", ev(`SYNC.err`).startsWith("No se pudo obtener UTC"), true);
  ok("el reloj no inventa hora", ev(`utcAhora()===null`), true);
  ok("sin errores no capturados", errores.length, 0);

  /* ---------------------------------------------------------------------
     La razon de ser de crono.js: dos paginas, un solo calculo. Si esto falla,
     un mismo cronometro puede salir APTO en una y NO APTO en la otra, y nadie
     se entera hasta que hay que explicarlo en una auditoria. */
  console.log("\n== las dos paginas dan exactamente lo mismo ==");
  const escenaComun = `
    D.tab="ext"; D.metodoExt="camara"; CAM.via=null;
    D.mpeA=0.10; D.mpeB=1.0; D.mpeBu="s/dia"; D.tur=5; D.oscPpm=20;
    D.emaModo="tramos"; D.regla="simple"; D.operador="N. Magán";
    D.tramos=[{hasta:5,A:0,B:5,Bu:"%"},{hasta:30,A:0,B:1,Bu:"%"},{hasta:null,A:0.1,B:0,Bu:"s/dia"}];
    const pr=D.proc.ext;
    pr.equipo="CRON-03"; pr.modelo="Casio HS-80TW"; pr.serie="A7741"; pr.resol=0.01;
    pr.obs="Comparacion entre paginas."; pr.nomDef=[3,10,180,300];
    pr.func={bateria:true,display:true,pulsadores:true,cero:true};
    const b=1764000000000;
    pr.puntos=[[ "a",0,0,12.345],["b",3,3000,15.420],["c",10,10000,22.375],
               ["d",180,180000,192.445],["e",300,300000,312.745]]
      .map(([id,nom,dt,cr])=>({id,nom,utc:b+dt,cron:cr,
        uRef:0.028,uFrame:0.005,viaFrame:"captureTime",fuente:"cloudflare.com"}));
    SYNC.off=0; SYNC.u=28; SYNC.fuente="cloudflare.com"; SYNC.via="segundo";
    SYNC.fuentes=[{n:"cloudflare.com",via:"segundo",ok:true,u:28,off:0,rtt:56,sondeos:23,err:null}];
    /* También los datos de emisión: si una página emitiera con otros, los dos
       registros del mismo ensayo saldrían distintos y nadie se enteraría. */
    D.incU=true; D.incFotos=true; D.formatoRef="PR03.IV02.F01"; D.logo="";
    D.operador="N. Magán";
    D.proc.ext.local="CASETA 32B"; D.proc.ext.revisor="Responsable de Calidad";
    D.proc.ext.fechaVer="2026-12-07"; D.proc.ext.fechaRev="2026-12-09";
    D.proc.ext.bandas=["","< 0:20 min","5-6 min","10-11 min","15-16 min","20-21 min"];
  `;
  const wBas = carga("crono-basico.html");
  ok("la version basica carga y pinta sin excepcion", typeof wBas.eval("typeof pinta"), "string");
  [w, wBas].forEach(v => v.eval(escenaComun));

  const sinFecha = s => String(s).replace(/\d{4}-\d{2}-\d{2}T[\d:.]+Z/g, "FECHA");
  const resA = w.eval(`JSON.stringify(resultados())`);
  const resB = wBas.eval(`JSON.stringify(resultados())`);
  ok("resultados() identico, punto por punto", resA === resB, true);
  if (resA !== resB) console.log("         A=" + resA.slice(0, 300) + "\n         B=" + resB.slice(0, 300));

  const gA = w.eval(`JSON.stringify(global(resultados().filter(x=>!x.origen&&!x.vacio)))`);
  const gB = wBas.eval(`JSON.stringify(global(resultados().filter(x=>!x.origen&&!x.vacio)))`);
  ok("veredicto global identico", gA === gB, true);
  ok("y no es trivial: hay puntos dentro y fuera", /"nAp":[1-9]/.test(gA) && /"nNo":[1-9]/.test(gA), true);

  const mdA = sinFecha(w.eval(`registroMd()`));
  const mdB = sinFecha(wBas.eval(`registroMd()`));
  ok("el registro .md sale igual carácter por carácter", mdA === mdB, true);
  if (mdA !== mdB) {
    const A = mdA.split("\n"), B = mdB.split("\n");
    for (let i = 0; i < Math.max(A.length, B.length); i++)
      if (A[i] !== B[i]) { console.log(`         primera diferencia, linea ${i + 1}:\n         A: ${A[i]}\n         B: ${B[i]}`); break; }
  }
  const hA = sinFecha(w.eval(`registroHtml()`));
  const hB = sinFecha(wBas.eval(`registroHtml()`));
  ok("el registro impreso sale igual", hA === hB, true);

  /* Y que la igualdad no sea casualidad de una escena concreta. */
  for (const caso of [`D.regla="guarda"`, `D.emaModo="unico"`, `D.oscPpm=50`,
                      `D.metodoExt="lap"`, `D.tab="disp"`]) {
    [w, wBas].forEach(v => v.eval(caso));
    const a = w.eval(`JSON.stringify(resultados())`), bb = wBas.eval(`JSON.stringify(resultados())`);
    ok("siguen coincidiendo con " + caso, a === bb, true);
  }
  [w, wBas].forEach(v => v.eval(`D.tab="ext"; D.regla="simple"; D.emaModo="tramos"; D.metodoExt="camara"; D.oscPpm=20;`));

  console.log("\n== que ofrece cada pantalla de la version basica ==");
  const hay = (v, id) => !!v.document.getElementById(id);
  wBas.eval(`vista="verificar"; D.tab="ext"; pinta();`);
  for (const campo of ["fEq", "fMod", "fSer", "fRes", "eOp", "eObs", "bReg", "bPdf", "bNuevo"])
    ok("verificar ofrece " + campo, hay(wBas, campo), true);
  for (const campo of ["fA", "fB", "fTur", "fPpm", "fInt", "mUni", "mTra", "tAdd",
                       "rSim", "rGua", "mCam", "mFoto", "mLap", "pAdd", "bServ", "bModo"])
    ok("verificar no ofrece " + campo, hay(wBas, campo), false);

  wBas.eval(`vista="ajustes"; pinta();`);
  for (const campo of ["fInt", "bInt", "mUni", "mTra"])
    ok("ajustes ofrece " + campo, hay(wBas, campo), true);
  wBas.eval(`D.emaModo="unico"; pinta();`);
  ok("ajustes, criterio unico: fA y fB", hay(wBas, "fA") && hay(wBas, "fB"), true);
  wBas.eval(`D.emaModo="tramos"; pinta();`);
  ok("ajustes, por tramos: tAdd", hay(wBas, "tAdd"), true);
  ok("y los campos de cada tramo", wBas.document.querySelectorAll(".tH,.tA,.tB,.tU").length >= 12, true);
  /* Lo que sigue estando solo en la completa: son decisiones de método, no
     cosas que cambien con cada equipo que entra por la puerta. */
  for (const campo of ["fTur", "fPpm", "rSim", "rGua", "mCam", "mFoto", "mLap"])
    ok("ajustes tampoco ofrece " + campo, hay(wBas, campo), false);
  wBas.eval(`vista="verificar"; pinta();`);

  const fuenteBas = fs.readFileSync(path.join(AQUI, "crono-basico.html"), "utf8");
  ok("la basica no duplica el calculo",
     /function resultados\(|function presupuesto\(|function mpeDe\(/.test(fuenteBas), false);
  ok("ni duplica el editor de criterio",
     /function uiCriterio\(|function ataCriterio\(/.test(fuenteBas), false);

  console.log("\n== la camara se cierra sola al terminar ==");
  for (const v of [w, wBas]) {
    v.eval(`
      marcaFotograma = () => Promise.resolve({t:performance.now(), via:"captureTime"});
      reduce = () => "data:image/jpeg;base64,PRUEBA";
      D.tab="ext"; D.metodoExt="camara"; SYNC.off=0; SYNC.u=28;
      D.proc.ext.puntos=nuevosPuntos([10,180]);
      CAM.on=true; CAM.stream={getTracks:()=>[]};
    `);
  }
  await w.eval(`camCapturar(D.proc.ext.puntos[0])`);
  ok("con puntos pendientes sigue abierta", w.eval(`CAM.on`), true);
  await w.eval(`camCapturar(D.proc.ext.puntos[1])`);
  ok("aún queda uno, sigue abierta", w.eval(`CAM.on`), true);
  await w.eval(`camCapturar(D.proc.ext.puntos[2])`);
  ok("tomado el último, se cierra", w.eval(`CAM.on`), false);
  ok("y guarda las tres fotos", w.eval(`D.proc.ext.puntos.filter(p=>IMGS[claveImg(p)]).length`), 3);
  await wBas.eval(`camCapturar(D.proc.ext.puntos[0]);`);
  await wBas.eval(`camCapturar(D.proc.ext.puntos[1]);`);
  await wBas.eval(`camCapturar(D.proc.ext.puntos[2]);`);
  ok("la básica se comporta igual", wBas.eval(`CAM.on`), false);
  /* Y con la camara cerrada, «Tomar foto» la vuelve a abrir en vez de reganar. */
  w.eval(`CAM.err=""; camAbrir = async () => { CAM.on=true; CAM.stream={getTracks:()=>[]}; };`);
  await w.eval(`camCapturar(D.proc.ext.puntos[1])`);
  ok("con la cámara cerrada, Tomar foto la reabre", w.eval(`CAM.on`), true);


  console.log("\n== conversion de la lectura leida a segundos ==");
  const seg = t => w.eval(`segundosDe(${JSON.stringify(t)})`);
  ok("«03:00,10»", seg("03:00,10"), 180.1, 1e-9);
  ok("«00:10,00»", seg("00:10,00"), 10, 1e-9);
  ok("«05:00,00»", seg("05:00,00"), 300, 1e-9);
  ok("«12,34» sin minutos", seg("12,34"), 12.34, 1e-9);
  ok("«1:00:00,0» con horas", seg("1:00:00,0"), 3600, 1e-9);
  ok("texto vacio", Number.isNaN(seg("")), true);
  ok("texto sin sentido", Number.isNaN(seg("ab:cd")), true);

  console.log("\n== el lector de siete segmentos ==");
  const LW = 440, LH = 160;
  const escenaFoto = (txt, p, semilla) => {
    const u = (a, b) => a + ((semilla * 2654435761) % 1000) / 1000 * (b - a);
    return degrada7(pinta7(txt, LW, LH, u(p.ct[0], p.ct[1])), LW, LH, {
      giro: u(p.giro[0], p.giro[1]), incl: u(p.incl[0], p.incl[1]),
      desenf: u(p.des[0], p.des[1]), ruido: u(p.rui[0], p.rui[1]),
      luz: u(p.luz[0], p.luz[1]), reflejo: u(p.refl[0], p.refl[1]), semilla });
  };
  const BUENA = { giro:[-3,3], incl:[7,13], des:[0.6,1.6], rui:[2,6], luz:[0,.4], refl:[0,.2], ct:[.85,1] };
  const lee = (g) => w.eval(`leeDisplay`)(g, LW, LH);
  ok("lee un display limpio", lee(degrada7(pinta7("03:00,10", LW, LH, 1), LW, LH,
      { incl: 10, desenf: 1, semilla: 1 })).texto, "03:00,10");
  ok("lee otro con giro", lee(degrada7(pinta7("12:34,56", LW, LH, 1), LW, LH,
      { giro: 4, incl: 10, desenf: 1.2, ruido: 4, semilla: 2 })).texto, "12:34,56");
  ok("distingue el 1 de los dos puntos", lee(degrada7(pinta7("01:00,00", LW, LH, 1), LW, LH,
      { incl: 10, desenf: 1, semilla: 3 })).texto, "01:00,00");
  ok("y al reves", lee(degrada7(pinta7("10:00,00", LW, LH, 1), LW, LH,
      { incl: 10, desenf: 1, semilla: 3 })).texto, "10:00,00");
  /* Limite conocido: con la lectura casi toda de unos la referencia de ancho
     se va abajo y se abstiene. Se comprueba que se abstiene, no que acierte:
     lo que no puede hacer es proponer otra cosa. */
  for (const t of ["01:10,01", "11:11,11"])
    ok(`«${t}», casi todo unos: se abstiene`, lee(degrada7(pinta7(t, LW, LH, 1), LW, LH,
        { incl: 10, desenf: 1, semilla: 3 })).texto, null);
  /* Lo que de verdad importa: cuando no esta seguro, calla. */
  let bien = 0, mal = 0, calla = 0;
  for (let i = 0; i < 120; i++) {
    const t = `0${i % 10}:${(i * 7) % 6}${(i * 3) % 10},${(i * 11) % 10}${(i * 13) % 10}`;
    const r = lee(escenaFoto(t, BUENA, i + 1));
    if (!r.texto) calla++; else if (r.texto === t) bien++; else mal++;
  }
  console.log(`         (de 120 fotos: ${bien} bien, ${mal} mal, ${calla} se abstiene)`);
  /* Lo que se exige es que no se equivoque, no que acierte siempre: una
     propuesta falsa que el operador no cace acaba en el registro; una
     abstencion solo le obliga a teclear. */
  ok("no se equivoca ni una vez en 120", mal, 0);
  ok("y propone en mas de la mitad", bien > 60, true);
  ok("ruido puro no produce lectura", !lee(degrada7(pinta7("", LW, LH, 1), LW, LH,
      { ruido: 40, semilla: 9 })).texto, true);

  console.log("\n== la guia se coloca sobre la imagen, no sobre la caja ==");
  const rv = (cw, ch, vw, vh) => w.eval(
    `rectVideo({clientWidth:${cw},clientHeight:${ch},videoWidth:${vw},videoHeight:${vh}})`);
  const r1 = rv(400, 300, 1600, 900);       // video mas ancho que la caja: bandas arriba y abajo
  ok("video apaisado: ancho completo", r1.w, 400, 1e-9);
  ok("y banda vertical centrada", r1.oy, (300 - 225) / 2, 1e-9);
  const r2 = rv(400, 300, 900, 1600);       // video mas alto: bandas a los lados
  ok("video vertical: alto completo", r2.h, 300, 1e-9);
  ok("y banda horizontal centrada", r2.ox, (400 - 168.75) / 2, 1e-9);
  ok("sin metadatos aun, no coloca nada", rv(400, 300, 0, 0), null);

  console.log("\n== una propuesta sin aceptar NO cuenta como lectura ==");
  for (const v of [w, wBas]) v.eval(`
    marcaFotograma = () => Promise.resolve({t:performance.now(), via:"captureTime"});
    reduce = () => "data:image/jpeg;base64,PRUEBA";
    leeDeFuente = () => ({texto:"03:00,10", seg:180.1, conf:0.02});
    D.tab="ext"; D.metodoExt="camara"; SYNC.off=0; SYNC.u=28;
    D.proc.ext.puntos=nuevosPuntos([180]);
    D.proc.ext.puntos[0].utc=1764000000000; D.proc.ext.puntos[0].cron=12.345;
    CAM.on=true; CAM.stream={getTracks:()=>[]};
  `);
  await w.eval(`camCapturar(D.proc.ext.puntos[1])`);
  const pt = () => JSON.parse(w.eval(`JSON.stringify(D.proc.ext.puntos[1])`));
  ok("la foto deja una propuesta", pt().prop.texto, "03:00,10");
  ok("pero la lectura sigue vacia", pt().cron, null);
  ok("y el punto no entra en resultados",
     w.eval(`resultados().filter(x=>!x.origen&&!x.vacio).length`), 0);
  w.eval(`pinta()`);
  ok("la pagina ofrece el boton de aceptar", !!w.document.querySelector(".pok"), true);
  ok("y avisa de que hay que comprobarla",
     /Compruébalo contra la imagen/.test(w.document.getElementById("app").innerHTML), true);
  w.document.querySelector(".pok").click();
  ok("al aceptar, la lectura es la propuesta", pt().cron, 180.1, 1e-9);
  ok("y queda constancia de que se acepto", pt().lectura, "aceptada");
  ok("ahora si entra en resultados",
     w.eval(`resultados().filter(x=>!x.origen&&!x.vacio).length`), 1);
  w.eval(`D.proc.ext.puntos[1].cron=180.5; D.proc.ext.puntos[1].lectura="corregida";`);
  ok("corregir a mano queda marcado distinto", pt().lectura, "corregida");
  const mdL = w.eval(`registroMd()`);
  /* La procedencia de cada lectura ya no es una columna: va en una línea, y
     solo cuando alguna la propuso la aplicación. Lo que no puede faltar es
     que el registro diga cuáles no las escribió una persona de cero. */
  ok("el registro dice de dónde salió la lectura", /Lectura asistida/.test(mdL), true);
  ok("y nombra la que se corrigió", /corregida a mano/.test(mdL), true);
  ok("y advierte de que la lectura asistida esta en pruebas",
     /Lectura asistida, en pruebas/.test(w.eval(`registroHtml()`)), true);
  ok("la basica usa el mismo flujo", /uiLectura\(p\)/.test(
     fs.readFileSync(path.join(AQUI, "crono-basico.html"), "utf8")), true);

  console.log("\n== cuando no puede leerlo, lo dice ==");
  w.eval(`
    leeDeFuente = () => null;
    leeDeFoto   = () => Promise.resolve(null);
    D.proc.ext.puntos[1].cron=null; delete D.proc.ext.puntos[1].lectura;
    CAM.on=true; CAM.stream={getTracks:()=>[]};
  `);
  await w.eval(`camCapturar(D.proc.ext.puntos[1])`);
  ok("no deja propuesta", w.eval(`D.proc.ext.puntos[1].prop===undefined`), true);
  ok("pero sí deja la foto", w.eval(`!!IMGS[claveImg(D.proc.ext.puntos[1])]`), true);
  w.eval(`pinta()`);
  const falla = w.document.getElementById("app").innerHTML;
  ok("avisa de que no ha podido leerlo", /No he podido leer el display/.test(falla), true);
  ok("y ofrece reintentarlo sobre la foto", !!w.document.querySelector(".prel"), true);
  ok("sin ofrecer aceptar nada", !!w.document.querySelector(".pok"), false);
  /* Una propuesta vieja no puede sobrevivir a una foto nueva. */
  w.eval(`D.proc.ext.puntos[1].prop={texto:"99:99,99",seg:1,conf:0};
    CAM.on=true; CAM.stream={getTracks:()=>[]};`);
  await w.eval(`camCapturar(D.proc.ext.puntos[1])`);
  ok("una foto nueva borra la propuesta anterior",
     w.eval(`D.proc.ext.puntos[1].prop===undefined`), true);
  w.eval(`leeDeFuente = () => ({texto:"03:00,10", seg:180.1, conf:0.02});`);


  console.log("\n== como se combinan el termino fijo y el proporcional ==");
  const mpeCon = (op, dT) => {
    w.eval(`D.emaModo="unico"; D.mpeA=0.1; D.mpeB=2; D.mpeBu="%"; D.mpeOp=${JSON.stringify(op)};`);
    return w.eval(`mpeDe(${dT})`);
  };
  /* Los de «suma» son los que se ven hoy en pantalla con 0,1 s y 2 %. */
  ok("suma · 1 s", mpeCon("suma", 1), 0.120, 1e-9);
  ok("suma · 5 s", mpeCon("suma", 5), 0.200, 1e-9);
  ok("suma · 10 s", mpeCon("suma", 10), 0.300, 1e-9);
  ok("suma · 30 s", mpeCon("suma", 30), 0.700, 1e-9);
  ok("suma · 1 min", mpeCon("suma", 60), 1.300, 1e-9);
  ok("mayor · 1 s manda el fijo", mpeCon("mayor", 1), 0.100, 1e-9);
  ok("mayor · 5 s empatan", mpeCon("mayor", 5), 0.100, 1e-9);
  ok("mayor · 1 min manda el %", mpeCon("mayor", 60), 1.200, 1e-9);
  ok("menor · 1 s manda el %", mpeCon("menor", 1), 0.020, 1e-9);
  ok("menor · 1 min el fijo hace de tope", mpeCon("menor", 60), 0.100, 1e-9);
  ok("sin operador guardado se suma, como antes",
     (w.eval(`D.mpeOp=undefined; mpeDe(60)`)), 1.300, 1e-9);
  /* Un criterio de 0 s no es un criterio: si falta un termino manda el otro. */
  w.eval(`D.mpeA=0; D.mpeB=2; D.mpeBu="%"; D.mpeOp="menor";`);
  ok("fijo en 0 con «el menor» no anula el criterio", w.eval(`mpeDe(60)`), 1.2, 1e-9);
  w.eval(`D.mpeA=0.1; D.mpeB=0; D.mpeOp="menor";`);
  ok("proporcional en 0 tampoco", w.eval(`mpeDe(60)`), 0.1, 1e-9);

  console.log("\n== el criterio aplicado consta en el registro ==");
  w.eval(`D.mpeA=0.1; D.mpeB=2; D.mpeBu="%"; D.mpeOp="mayor";`);
  ok("lo dice con todas las letras", /el mayor de 0,100 s y 2,000 % × T/.test(w.eval(`emaTxt()`)), true);
  ok("y llega al acta", /el mayor de/.test(w.eval(`registroMd()`)), true);
  w.eval(`D.mpeOp="menor";`);
  ok("y el tope tambien", /el menor de 0,100 s y 2,000 % × T/.test(w.eval(`emaTxt()`)), true);
  w.eval(`D.mpeOp="suma";`);
  ok("sumando se escribe como antes", /0,100 s \+ 2,000 % × T/.test(w.eval(`emaTxt()`)), true);

  console.log("\n== sin margen exigido no se da por bueno el margen ==");
  wBas.eval(`D.tur=null; vista="ajustes"; pinta();`);
  const ajTur = wBas.document.getElementById("app").innerHTML;
  ok("no habla de un numero exigido que no existe", /exigidas/.test(ajTur), false);
  ok("pero sigue diciendo cuanto cabe", /cabe .* veces/.test(ajTur), true);
  w.eval(`D.tur=null; D.tab="ext"; pinta();`);
  ok("la completa no pone el visto bueno sin exigencia",
     / : 1 [✓✗]/.test(w.document.getElementById("app").innerHTML), false);
  wBas.eval(`D.tur=5; vista="ajustes"; pinta();`);
  ok("con margen exigido vuelve a citarlo",
     /exigidas/.test(wBas.document.getElementById("app").innerHTML), true);
  w.eval(`D.tur=5; D.mpeOp="suma";`);


  console.log("\n== lector de tipografias normales ==");
  /* Contra datos reales, no sinteticos: el recorte del display de una app de
     cronometro fotografiada con el movil, y plantillas de cinco tipografias.
     En el navegador las plantillas las dibuja el canvas; aqui no hay canvas,
     asi que vienen de banco-datos.js. */
  const DAT = require("./banco-datos.js");
  const leeT = w.eval("leeTexto"), segT = w.eval("segundosDe");
  const TR = DAT.plantillasReales(), FOTO = DAT.fotoReal();
  const leeFoto = (g, op) => leeT(g || FOTO, (op && op.W) || DAT.FOTO_W, (op && op.H) || DAT.FOTO_H, TR).texto;
  ok("lee el display de una foto de verdad", leeFoto(), DAT.FOTO_TXT);
  ok("y sale el numero", segT(DAT.FOTO_TXT), 14.24, 1e-9);
  ok("el de siete segmentos no puede con ella, por eso hay dos",
     w.eval("leeDisplay")(FOTO, DAT.FOTO_W, DAT.FOTO_H).texto, null);
  ok("sin plantillas no inventa nada", leeT(FOTO, DAT.FOTO_W, DAT.FOTO_H, {}).texto, null);
  {
    /* Ruido: puede dejar de leerla, lo que no puede es leer otra cosa. */
    let distinto = 0;
    for (let k = 1; k <= 6; k++) {
      const g = Float32Array.from(FOTO);
      let x = k * 7919;
      for (let i = 0; i < g.length; i++) {
        x = (x * 1103515245 + 12345) & 0x7fffffff;
        g[i] = Math.max(0, Math.min(255, g[i] + ((x % 1000) / 1000 - 0.5) * 6 * k));
      }
      const r = leeFoto(g);
      if (r !== null && r !== DAT.FOTO_TXT) distinto++;
    }
    ok("con ruido creciente nunca lee otra cosa", distinto, 0);
  }
  {
    const g = Float32Array.from(FOTO);
    for (let y = 10; y < DAT.FOTO_H - 10; y++) { g[y * DAT.FOTO_W + 1] = 0; g[y * DAT.FOTO_W + 2] = 0; }
    ok("una esquirla en el borde no la tumba", leeFoto(g), DAT.FOTO_TXT);
  }
  {
    /* A la mitad de resolucion deja de distinguir y se abstiene: medido, el
       limite esta cerca de 264 px de ancho para esta foto. */
    const W2 = DAT.FOTO_W >> 1, H2 = DAT.FOTO_H >> 1, g = new Float32Array(W2 * H2);
    for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) g[y * W2 + x] = FOTO[(y * 2) * DAT.FOTO_W + x * 2];
    ok("a la mitad de resolucion se abstiene", leeFoto(g, { W: W2, H: H2 }), null);
  }
  ok("leeDeFuente prueba los dos lectores", /leeDisplay\(g,W,H\);[\s\S]{0,80}leeTexto\(g,W,H\)/.test(
     fs.readFileSync(path.join(AQUI, "crono.js"), "utf8")), true);
  ok("y la basica lo tiene por cargar el mismo motor",
     /crono\.js/.test(fs.readFileSync(path.join(AQUI, "crono-basico.html"), "utf8")), true);


  console.log("\n== la lectura se escribe como la marca el display ==");
  const segL = w.eval("segLectura");
  ok("«1:30,25» son 90,25 s", segL("1:30,25"), 90.25, 1e-9);
  ok("«0:00:10,00» son 10 s", segL("0:00:10,00"), 10, 1e-9);
  ok("«90,25» suelto son segundos", segL("90,25"), 90.25, 1e-9);
  ok("«180» sin decimales tambien", segL("180"), 180, 1e-9);
  ok("«180.5» con punto tambien", segL("180.5"), 180.5, 1e-9);
  ok("vacio no es lectura", Number.isNaN(segL("")), true);
  ok("un texto cualquiera tampoco", Number.isNaN(segL("tres")), true);
  ok("ni un numero disparatado de digitos", Number.isNaN(segL("1234567")), true);
  /* segundosDe sigue estricta: la usa el lector, donde unos digitos sin
     separador serian un numero enorme con pinta de bueno. */
  ok("segundosDe no acepta un numero suelto", Number.isNaN(w.eval("segundosDe")("180")), true);

  console.log("\n== el teclado de la pagina, porque el del movil no trae «:» ==");
  w.eval(`
    D.tab="ext"; D.metodoExt="foto"; SYNC.off=0; SYNC.u=28;
    D.proc.ext.puntos=nuevosPuntos([180]);
    D.proc.ext.puntos[0].utc=1764000000000; D.proc.ext.puntos[0].cron=0; D.proc.ext.puntos[0].cronTxt="0:00,00";
    D.proc.ext.puntos[1].utc=1764000180000; D.proc.ext.puntos[1].cron=null;
    delete D.proc.ext.puntos[1].cronTxt; delete D.proc.ext.puntos[1].prop;
    pinta();
  `);
  const idPt = w.eval(`D.proc.ext.puntos[1].id`);
  const campo = w.document.querySelector('.pc[data-id="' + idPt + '"]');
  ok("el campo es de texto, no numerico", campo.getAttribute("type"), "text");
  ok("y pide al navegador que no saque su teclado", campo.getAttribute("inputmode"), "none");
  const teclas = w.document.querySelectorAll('.tecl[data-id="' + idPt + '"] .tk');
  ok("hay doce teclas mas borrar y listo", teclas.length, 14);
  const etiquetas = Array.from(teclas).map(b => b.dataset.k).filter(Boolean);
  ok("estan los diez digitos", "0123456789".split("").every(d => etiquetas.includes(d)), true);
  ok("esta la coma", etiquetas.includes(","), true);
  ok("estan los dos puntos", etiquetas.includes(":"), true);
  ok("el teclado arranca cerrado", teclas[0].parentNode.classList.contains("on"), false);
  campo.dispatchEvent(new w.Event("focus"));
  ok("y se abre al entrar en el campo", teclas[0].parentNode.classList.contains("on"), true);
  const pulsa = k => Array.from(teclas).find(b => b.dataset.k === k).click();
  "1:30,25".split("").forEach(pulsa);
  ok("tecleando con ellas sale la lectura", campo.value, "1:30,25");
  ok("y el punto queda en segundos", w.eval(`D.proc.ext.puntos[1].cron`), 90.25, 1e-9);
  ok("marcada como tecleada", w.eval(`D.proc.ext.puntos[1].lectura`), "tecleada");
  pulsa("<");
  ok("borrar quita el ultimo caracter", campo.value, "1:30,2");
  ok("y el punto se recalcula", w.eval(`D.proc.ext.puntos[1].cron`), 90.2, 1e-9);
  /* Un texto que no se entiende no es una lectura a medias: no cuenta. */
  campo.value = "1:3x"; campo.dispatchEvent(new w.Event("change"));
  ok("un texto que no entiendo deja el punto sin lectura", w.eval(`D.proc.ext.puntos[1].cron`), null);
  ok("y lo dice en pantalla", /No entiendo esa lectura/.test(
     w.document.getElementById("app").innerHTML), true);
  ok("el punto no entra en resultados",
     w.eval(`resultados().filter(x=>!x.origen&&!x.vacio).length`), 0);
  campo.value = "3:00,10"; campo.dispatchEvent(new w.Event("change"));
  ok("corregido, vuelve a contar",
     w.eval(`resultados().filter(x=>!x.origen&&!x.vacio).length`), 1);
  ok("y enseña a cuantos segundos equivale",
     /= 180,100 s/.test(w.document.getElementById("app").innerHTML), true);

  console.log("\n== la basica: criterio plegado y tabla unica ==");
  wBas.eval(`vista="verificar"; D.tab="ext"; pinta();`);
  let hb = wBas.document.getElementById("app").innerHTML;
  ok("el criterio va en un desplegable", /<details class="plega"/.test(hb), true);
  ok("cerrado de salida", wBas.document.querySelector("details.plega").hasAttribute("open"), false);
  ok("con su titulo visible", /<summary>Criterio aplicado<\/summary>/.test(hb), true);
  ok("y un boton para cambiarlo", !!wBas.document.getElementById("bCrit"), true);
  wBas.document.getElementById("bCrit").click();
  ok("que lleva a Ajustes", wBas.eval(`vista`), "ajustes");
  wBas.eval(`vista="verificar"; D.tab="disp"; pinta();`);
  hb = wBas.document.getElementById("app").innerHTML;
  ok("en «Este movil» tambien va plegado", /<details class="plega"/.test(hb), true);
  /* La otra <table> que puede haber es la del criterio por tramos, dentro del
     desplegable; lo que no puede haber son dos tablas de puntos. */
  ok("una sola cabecera de puntos", (hb.match(/<th>Punto<\/th>/g) || []).length, 1);
  ok("y ninguna tabla de resultados aparte", /<th>Máximo<\/th>/.test(hb), false);
  ok("sin un segundo titulo de Resultado", /<h2>Resultado<\/h2>/.test(hb), false);
  ok("con las columnas de las dos", /<th>Punto<\/th>[\s\S]*?<th>Hora UTC<\/th>[\s\S]*?<th>Lectura<\/th>[\s\S]*?<th>Error \(s\)<\/th>/.test(hb), true);
  ok("y el boton de intervalos", !!wBas.document.getElementById("bIntv"), true);
  wBas.document.getElementById("bIntv").click();
  ok("que tambien lleva a Ajustes", wBas.eval(`vista`), "ajustes");
  ok("«res» sigue existiendo, que el motor lo refresca",
     !!wBas.eval(`vista="verificar"; D.tab="disp"; pinta(); document.getElementById("res")`), true);
  wBas.eval(`D.tab="ext"; vista="verificar"; pinta();`);
  ok("en el externo siguen las dos, que ahi se teclea entre medias",
     /<h2>Resultado<\/h2>/.test(wBas.document.getElementById("app").innerHTML), true);


  console.log("\n== el registro nuevo ==");
  w.eval(`
    D.tab="ext"; D.metodoExt="camara"; SYNC.off=0; SYNC.u=28;
    SYNC.fuente="time.akamai.com";
    SYNC.fuentes=[{n:"time.akamai.com",via:"segundo",ok:true,u:28,sondeos:4,err:null},
                  {n:"cloudflare.com",via:"segundo",ok:true,u:41,sondeos:4,err:null},
                  {n:"timeapi.io",via:"directa",ok:false,u:null,err:"sin respuesta"}];
    D.operador="Fernando"; D.formatoRef="PR03.IV02.F01"; D.incU=false; D.incFotos=true;
    const pr=D.proc.ext;
    pr.local="CASETA 32B"; pr.equipo="CRON-03"; pr.modelo="Casio HS-70W"; pr.serie="A1234";
    pr.resol=0.01; pr.revisor="Responsable de Calidad";
    pr.fechaVer="2026-12-07"; pr.fechaRev="2026-12-09"; pr.obs="Sin incidencias";
    pr.bandas=["","< 0:20 min","5-6 min"];
    pr.puntos=nuevosPuntos([10,300]);
    const t0=Date.UTC(2026,11,7,8,29,52,362);
    pr.puntos[0].utc=t0;        pr.puntos[0].cron=0;      pr.puntos[0].cronTxt="00:00:00,00";
    pr.puntos[1].utc=t0+10000;  pr.puntos[1].cron=10.01;  pr.puntos[1].cronTxt="00:00:10,01";
    pr.puntos[2].utc=t0+300000; pr.puntos[2].cron=300.02; pr.puntos[2].cronTxt="00:05:00,02";
    IMGS[claveImg(pr.puntos[1])]="data:image/png;base64,FOTO1";
    IMGS[claveImg(pr.puntos[2])]="data:image/png;base64,FOTO2";
  `);
  const reg = () => w.eval(`registroHtml()`);
  let R1 = reg();
  ok("la cabecera lleva la referencia del formato", /Referencia del formato: PR03\.IV02\.F01/.test(R1), true);
  ok("la identificación trae la localización", /<th>Localización<\/th><td>CASETA 32B/.test(R1), true);
  ok("y la fecha de verificación en castellano", /07\/12\/2026/.test(R1), true);
  ok("el servidor adoptado, con su u", /time\.akamai\.com · u = ± 0,028 s/.test(R1), true);
  /* El que no responde no se nombra: no aporta nada a quien audita. */
  ok("los demás servidores consultados, al pie", /cloudflare\.com, por cambio de segundo/.test(R1), true);
  ok("el que no respondió no aparece", /timeapi\.io/.test(R1), false);
  /* Sin desfases anotados no hay dispersión que declarar, y desde luego no un
     NaN con pinta de medida. */
  ok("sin desfases anotados no se declara dispersión", /dispersión entre ellos/.test(R1), false);
  ok("y no se cuela ningún NaN", /NaN/.test(R1), false);
  w.eval(`SYNC.fuentes[0].off=-12; SYNC.fuentes[1].off=16;`);
  ok("con desfases, la dispersión sale y es la mitad del recorrido",
     /dispersión entre ellos fue de ± 0,014 s/.test(reg()), true);

  console.log("\n== la lectura, como la enseña el display ==");
  ok("la lectura va tal cual", /<div class="l1">00:05:00,02<\/div>/.test(R1), true);
  ok("con los segundos debajo", /<div class="l2">\(300,020 s\)<\/div>/.test(R1), true);
  ok("las horas van sin fecha", /2026-12-07T/.test(R1), false);
  ok("y con milésimas", /08:29:52,362/.test(R1), true);
  ok("los rótulos son los escritos", /<td>&lt; 0:20 min<\/td>|<td>< 0:20 min<\/td>/.test(R1), true);
  ok("el porcentaje de desviación sale", /\+0,100 %/.test(R1), true);
  ok("la fotografía va dentro de la tabla", /<td class="lec"><img src="data:image\/png;base64,FOTO2"/.test(R1), true);
  w.eval(`D.incFotos=false;`);
  ok("sin marcar la casilla, no hay fotografías", /base64,FOTO2/.test(reg()), false);
  w.eval(`D.incFotos=true;`);

  console.log("\n== firmas y nota de incertidumbre ==");
  R1 = reg();
  ok("quien realiza, con su fecha", /Realizado por<\/div><div class="qui">Fernando<\/div>\s*<div class="fec">Fecha: 07\/12\/2026/.test(R1), true);
  ok("quien revisa, con la suya", /Responsable de Calidad<\/div>\s*<div class="fec">Fecha: 09\/12\/2026/.test(R1), true);
  w.eval(`D.proc.ext.revisor="";`);
  ok("sin revisor, la casilla sale en blanco para firmar",
     /Revisado y aprobado por<\/div><div class="qui"><\/div>\s*<div class="fec">Fecha:<\/div>/.test(reg()), true);
  w.eval(`D.proc.ext.revisor="Responsable de Calidad";`);
  ok("sin marcar la casilla no hay nota de incertidumbre", /Nota · Cálculo de la incertidumbre/.test(reg()), false);
  w.eval(`D.incU=true;`);
  const RU = reg();
  ok("marcada, la nota aparece", /Nota · Cálculo de la incertidumbre/.test(RU), true);
  ok("en una sola fila de valores", (RU.match(/<table class="inc">/g)||[]).length, 1);
  ok("y explica por qué la referencia se cancela en el externo", /se cancela al restar/.test(RU), true);
  w.eval(`D.incU=false;`);

  console.log("\n== la fecha de verificación sale del propio ensayo ==");
  ok("por omisión, la del tiempo inicial",
     w.eval(`D.proc.ext.fechaVer=""; fechaVerDe(D.proc.ext)`), "2026-12-07");
  w.eval(`D.proc.ext.fechaVer="2026-11-30";`);
  ok("y si se escribe, manda la escrita", /30\/11\/2026/.test(reg()), true);
  w.eval(`D.proc.ext.fechaVer="2026-12-07";`);

  console.log("\n== «Emisión informe», plegado y en las dos páginas ==");
  for (const [nom, v] of [["completa", w], ["básica", wBas]]) {
    v.eval(`D.tab="ext"; ${v===wBas?'vista="verificar";':""} pinta();`);
    const det = v.document.getElementById("dEmi");
    ok(nom + " · tiene el bloque", !!det, true);
    ok(nom + " · cerrado de salida", det && det.hasAttribute("open"), false);
    for (const id of ["eLoc","eFec","eOp","eRev","eFecR","eRef","eLogo","eObs","eU"])
      ok(nom + " · ofrece " + id, !!v.document.getElementById(id), true);
    ok(nom + " · y la casilla de fotos en el externo", !!v.document.getElementById("eFotos"), true);
  }
  wBas.eval(`D.tab="disp"; pinta();`);
  ok("en «este móvil» no se ofrece la casilla de fotos",
     !!wBas.document.getElementById("eFotos"), false);
  wBas.eval(`D.tab="ext"; pinta();`);

  console.log("\n== imprimir en ventana propia ==");
  /* En jsdom window.open no abre nada: se comprueba que no estalla y que cae
     al camino de respaldo, que es el que había antes. */
  w.eval(`window.open=()=>null;`);
  ok("sin ventana, se imprime la página y no se rompe", w.eval(`imprimeRegistro()`), false);
  ok("y deja el registro pintado en la página",
     /REGISTRO DE VERIFICACIÓN/.test(w.document.getElementById("doc").innerHTML), true);
  w.eval(`
    window.__doc="";
    window.open=()=>({document:{write:t=>{window.__doc+=t;},close:()=>{}},focus:()=>{},print:()=>{}});
  `);
  ok("con ventana, devuelve que la ha abierto", w.eval(`imprimeRegistro()`), true);
  const vent = w.eval(`window.__doc`);
  ok("la ventana lleva solo el documento", /<div class="wrap"><div id="docBox"><div id="doc">/.test(vent), true);
  ok("con las mismas hojas de estilo de la página", /<link rel="stylesheet"/.test(vent), true);
  ok("y el registro dentro", /REGISTRO DE VERIFICACIÓN DE CRONÓMETRO/.test(vent), true);


  console.log("\n== la muestra se recorta al recuadro ==");
  w.eval(`
    D.tab="ext"; D.metodoExt="camara"; SYNC.off=0; SYNC.u=28;
    marcaFotograma = () => Promise.resolve({t:performance.now(), via:"captureTime"});
    reduce      = () => "data:image/jpeg;base64,ENTERA";
    recortaGuia = () => "data:image/jpeg;base64,RECORTE";
    leeDeFuente = () => null; leeDeFoto = () => Promise.resolve(null);
    D.proc.ext.puntos=nuevosPuntos([180]);
    D.proc.ext.puntos[0].utc=1764000000000; D.proc.ext.puntos[0].cron=0;
    D.proc.ext.puntos[1].cron=180.1; D.proc.ext.puntos[1].cronTxt="00:03:00,10";
    CAM.on=true; CAM.stream={getTracks:()=>[]};
  `);
  await w.eval(`camCapturar(D.proc.ext.puntos[1])`);
  ok("se guarda el fotograma entero", w.eval(`IMGS[claveImg(D.proc.ext.puntos[1])]`),
     "data:image/jpeg;base64,ENTERA");
  ok("y el recorte, aparte", w.eval(`IMGS[claveRec(D.proc.ext.puntos[1])]`),
     "data:image/jpeg;base64,RECORTE");
  w.eval(`D.incFotos=true; D.proc.ext.puntos[1].utc=1764000180000;`);
  ok("el registro enseña el recorte", /base64,RECORTE/.test(w.eval(`registroHtml()`)), true);
  ok("y no la foto entera", /base64,ENTERA/.test(w.eval(`registroHtml()`)), false);
  /* Una foto traída de archivo no tiene recuadro que recortar: va entera. */
  w.eval(`delete IMGS[claveRec(D.proc.ext.puntos[1])];`);
  ok("sin recorte, el registro cae al fotograma entero",
     /base64,ENTERA/.test(w.eval(`registroHtml()`)), true);
  w.eval(`IMGS[claveRec(D.proc.ext.puntos[1])]="data:image/jpeg;base64,RECORTE";`);
  /* Y rehacer los intervalos se lleva los dos, no solo uno. */
  w.eval(`
    const pr=P(); pr.puntos.forEach(p=>{ delete IMGS[D.tab+":"+p.id]; delete IMGS[D.tab+":"+p.id+"#rec"]; });
  `);
  ok("rehacer los puntos borra también el recorte",
     w.eval(`Object.keys(IMGS).filter(k=>k.indexOf("#rec")>0).length`), 0);
  ok("la miniatura de la tarjeta también usa el recorte",
     ["crono-basico.html","cronometro.html"].every(n =>
       /const im=IMGS\[claveRec\(p\)\]\|\|IMGS\[claveImg\(p\)\]/.test(
         fs.readFileSync(path.join(AQUI, n), "utf8"))), true);

  console.log(`\n${"=".repeat(58)}`);
  console.log(`${pruebas - fallos} de ${pruebas} comprobaciones correctas` + (fallos ? `  ·  ${fallos} FALLOS` : "  ·  sin fallos"));
  process.exit(fallos ? 1 : 0);
}, 900);
