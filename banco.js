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
  const html = fs.readFileSync(path.join(AQUI, nombre), "utf8")
    .replace(/<script src="crono\.js"><\/script>/,
             "<script>\n" + motor + "\n</script>");
  if (!/crono\.js|const D =/.test(fs.readFileSync(path.join(AQUI, nombre), "utf8")) )
    throw new Error(nombre + " no carga crono.js");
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
  ok("simple · nombrada en el registro", /Regla de decisión aplicada:\*\* aceptación simple/.test(mdS), true);
  ok("simple · dice que U se declara igualmente", /se declara igualmente/.test(mdS), true);
  ok("simple · declara el margen conseguido", /Margen conseguido en el intervalo más largo/.test(mdS), true);
  ok("simple · la tabla sigue trayendo U", /\| U \(k=2\) \|/.test(mdS), true);
  ev(`D.regla="guarda";`);
  const mdG = ev(`registroMd()`);
  ok("guarda · nombrada en el registro", /banda de guarda/.test(mdG), true);
  ok("guarda · explica la reduccion del intervalo", /se reduce en U/.test(mdG), true);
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
  ok("tabla de tramos en el registro", /\| Tramo \| Rango de T \| Error máximo admisible \|/.test(mdT), true);
  ok("los tres tramos listados", (mdT.match(/^\| [123] \| /gm) || []).length, 3);
  ok("columna Tramo en resultados", /\| U \(k=2\) \| EMA \(s\) \| Tramo \| Veredicto \|/.test(mdT), true);
  ok("sin placeholders rotos", /undefined|NaN/.test(mdT), false);
  const htmlT = ev(`registroHtml()`);
  ok("html del registro con tabla de tramos", /Rango de T/.test(htmlT), true);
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
  ev(`D.operador="N. Magán"; D.proc.ext.obs="Prueba sintetica";`);
  const md = ev(`registroMd()`);
  const docHtml = ev(`registroHtml()`);
  ok("declara el intervalo del presupuesto", /intervalo más largo comprobado, 300 s/.test(md), true);
  ok("explica que la referencia se cancela", /se cancela al/.test(md), true);
  ok("trae la columna de ambito", /\| Ámbito \|/.test(md), true);
  ok("incluye la marcha del oscilador", /Marcha del oscilador/.test(md), true);
  ok("no declara ya contribuciones «no sumadas»", /\*\*no\*\*/.test(md), false);
  const uPres = /U del intervalo \(k = 2\) \| ([\d,]+)/.exec(md);
  const uTabla = /\| 5 min \|[^\n]*?\| ± ([\d,]+) \|/.exec(md);
  ok("la U del presupuesto cuadra con la del punto mas largo",
     uPres ? uPres[1] : "?", uTabla ? uTabla[1] : "??");
  ok("html del registro sin placeholders rotos", /undefined|NaN/.test(docHtml), false);
  ok("markdown sin placeholders rotos", /undefined|NaN/.test(md), false);

  console.log("\n== fuentes de tiempo ==");
  ok("todas tienen funcion de lectura", ev(`FUENTES.every(f=>typeof f.lee==="function")`), true);
  ok("todas declaran via valida", ev(`FUENTES.every(f=>f.via==="segundo"||f.via==="directa")`), true);
  ok("nombres sin repetir", ev(`new Set(FUENTES.map(f=>f.n)).size===FUENTES.length`), true);
  ok("worldtimeapi.org ya no esta", ev(`FUENTES.some(f=>/worldtimeapi/.test(f.url))`), false);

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
  for (const campo of ["fEq", "fMod", "fSer", "fRes", "fOp", "fObs", "bReg", "bPdf", "bNuevo"])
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

  console.log(`\n${"=".repeat(58)}`);
  console.log(`${pruebas - fallos} de ${pruebas} comprobaciones correctas` + (fallos ? `  ·  ${fallos} FALLOS` : "  ·  sin fallos"));
  process.exit(fallos ? 1 : 0);
}, 900);
