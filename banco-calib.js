/* banco-calib.js — Banco de la calibración ampliada (calib.js): node banco-calib.js

   Fabrica tomas sintéticas con óptica conocida y comprueba que el ajuste de dos
   tomas la recupera, que mide bien a otras inclinaciones y que avisa cuando
   debe y solo cuando debe. Generador con semilla: siempre salen los mismos
   números. No se copia a Pyromanager. */
"use strict";
const fs=require("fs"), path=require("path");
const S={calib:{},src:{w:1080,h:1920}};
const fmt=(v,n)=>(+v).toFixed(n).replace(".",","), vacio=v=>v===""||v===null||v===undefined;
const M=new Function("S","perfil","vacio","fmt",fs.readFileSync(path.join(__dirname,"calib.js"),"utf8")
  +";return {ajusta,ajustaDos,fitFull,registroCalib,inclCalib,conviene2,avisoAjuste,DOS_U}")(S,()=>null,vacio,fmt);
const G=Math.PI/180, F=1630, H=[0,36,70.6,106,141,176.1,210.8,245.8];
let sem=7; const rnd=()=>(sem=(sem*1664525+1013904223)%4294967296)/4294967296;
const N=()=>Math.sqrt(-2*Math.log(rnd()+1e-12))*Math.cos(2*Math.PI*rnd());
const fila=(el,t,c)=>{ const q=Math.tan((el-t)*G); return c.y0-F*q*(1+c.k*q*q); };
/* Toma a inclinación t. `mal` son los errores de lo ESCRITO, en cm o grados. */
function toma(c,t,mal={},ruido=1){
  const d=350, hc=150, p=[];
  for(const h of H){ const y=fila(Math.atan((h-hc)/d)/G, t+c.delta, c);
    if(y>20&&y<1900) p.push({h, y:y+ruido*0.5*N(), x:540}); }
  return {puntos:p, d:d+ruido*0.3*N()+(mal.d||0), hCam:hc+ruido*0.5*N()+(mal.h||0),
          sensor:t+ruido*0.1*N()+(mal.s||0), sensorRoll:0, w:1080, h:1920, fecha:"2027-01-01T10:00:00Z"};
}
const camara=()=>({y0:960+20*N(), k:0.003*N(), delta:0.5*N()});
/* Error, en %, de un artificio a 100 m con la cámara a t grados. */
function error(c,o,t){
  const D=100, hl=1.5, top=t+20, h=hl+D*Math.tan(top*G);
  const el=y=>Math.atan((o.y0-y)/o.f)+(t+o.delta)*G;
  const a=fila(Math.atan(-hl/D)/G,t+c.delta,c), b=fila(top,t+c.delta,c);
  return 100*(D*(Math.tan(el(b))-Math.tan(el(a)))/h-1);
}
const p95=v=>v.map(Math.abs).sort((a,b)=>a-b)[Math.floor(v.length*0.95)];
let fallos=0; const chk=(ok,t)=>{ console.log((ok?"OK    ":"FALLO ")+t); if(!ok) fallos++; };

{ const c={y0:930,k:0,delta:1.1};
  const o=M.ajustaDos([toma(c,0,{},0),toma(c,20,{},0)]);
  chk(Math.abs(o.f-F)<0.5&&Math.abs(o.y0-930)<0.5&&Math.abs(o.delta-1.1)<0.01&&o.cuadra, "sin ruido recupera f, y₀ y δ");
  for(const e of [8,-6]){ const q=M.ajustaDos([toma(c,0,{h:e},0),toma(c,20,{h:e},0)]), z=q.causas.find(k=>k.k==="lente");
    chk(!q.cuadra&&z&&Math.abs(z.v+e)<0.7, "lente escrita "+e+" cm de más → propone sumar "+(z?fmt(z.v,1):"—")+" cm"); } }

function serie(n,mal,mal2,t2,causa){
  const r={e1:[],e2:[],av:0,ac:0};
  for(let i=0;i<n;i++){ const c=camara(), a=toma(c,0,mal), b=toma(c,t2,mal2);
    const f=M.fitFull(a.puntos,a.d,a.hCam), o=M.ajustaDos([a,b]);
    r.e1.push(error(c,{f:f.f,y0:f.y0,delta:f.phi-a.sensor},28)); r.e2.push(error(c,o,28));
    if(!o.cuadra){ r.av++; r.ac+=o.causas.some(z=>z.k===causa); } }
  r.ac=r.av?r.ac/r.av:0; r.av/=n; return r; }
for(const t2 of [20,-20]){
  let r=serie(300,{},{},t2);
  chk(p95(r.e2)<0.8&&r.av<0.05, "bien medida, 0° y "+t2+"°: error a 28° "+fmt(p95(r.e1),2)+" % → "+fmt(p95(r.e2),2)
    +" %; aviso sin motivo "+fmt(100*r.av,1)+" %");
  for(const [txt,k,a,b] of [["lente 8 cm en las dos","lente",{h:8},{h:8}],["lente 8 cm en la 1.ª","h1",{h:8},{}],
      ["lente 8 cm en la 2.ª","h2",{},{h:8}],["distancia 6 cm en la 1.ª","d1",{d:6},{}],
      ["distancia 6 cm en la 2.ª","d2",{},{d:6}],["inclinación 1° en la 2.ª","inc",{},{s:1}]]){
    r=serie(100,a,b,t2,k);
    chk(r.av>0.9&&r.ac>0.9, "   "+txt+": avisa "+fmt(100*r.av,0)+" %, y nombra la causa "+fmt(100*r.ac,0)+" %"); }
}

{ const c={y0:930,k:0,delta:1.1}, a=toma(c,0,{},0), b=toma(c,20,{},0), g=x=>Object.assign({camaraId:"c",tipo:"full"},x);
  S.calib=g({...b, t1:a}); let o=M.ajusta();
  chk(!o.err&&o.tipo==="dos"&&M.avisoAjuste(o,1920)===null, "por la vía de la página");
  const D=M.registroCalib(o);
  chk(D.sensor===0&&D.puntos.length===a.puntos.length&&D.res.length===D.puntos.length&&D.toma2.sensor===20
    &&D.toma2.res.length===D.toma2.puntos.length, "el registro guarda las dos tomas");
  chk(M.inclCalib({datos:D}).length===2&&!M.conviene2({datos:D},35), "ampliada: no se aconseja ampliar");
  const u={datos:{sensor:-3}};
  chk(!M.conviene2(u,6.9)&&M.conviene2(u,7.1)&&M.conviene2(u,-13.1)&&!M.conviene2({datos:{sensor:null}},40)
    &&!M.conviene2(u,null), "el umbral cuenta desde la inclinación calibrada");
  S.calib=g({...toma(c,6,{},0), t1:a}); chk(/al menos 10/.test(M.ajusta().err||""), "rechaza una segunda toma a 6°");
  S.calib=g({...b, hCam:"", t1:a}); chk(/altura de la lente/.test(M.ajusta().err||""), "exige volver a medir la altura de la lente");
  S.calib=g({...a}); o=M.ajusta(); chk(o.tipo==="full"&&Math.abs(o.f-F)<0.01&&!M.registroCalib(o).toma2, "con una toma todo sigue como estaba");
}
console.log(fallos?"\n"+fallos+" FALLO(S)":"\nTODO BIEN"); process.exit(fallos?1:0);
