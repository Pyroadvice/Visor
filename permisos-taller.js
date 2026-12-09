/* PERMISOS DEL TALLER. **NO SE COPIA A PYROMANAGER.**

   Visor es el taller: aquí se desarrolla y se prueba, y las funciones que en
   clientes van por licencia tienen que poder verse. Este archivo las abre, y
   solo eso. En Pyromanager `window.PM_PERMISOS` lo rellena la licencia firmada
   que entrega el servidor, y este archivo no tiene que existir allí: si se
   copiara por descuido, abriría a todo el mundo lo que se cobra.

   Dos salvaguardas, por si acaso:
   · solo actúa en las direcciones del taller (GitHub Pages y local), así que
     servido desde app.pyroadvice.es no hace nada;
   · no pisa un PM_PERMISOS que ya exista.

   Los módulos que dependen de un permiso lo comprueban de forma ESTRICTA
   (`PM_PERMISOS.x === true`): sin permiso explícito, la función no aparece.
   Si un día Pyromanager copia un módulo y olvida rellenar el permiso, la
   función queda cerrada, no abierta. */
(function(){
  var h = location.hostname || "";
  var taller = /\.github\.io$/.test(h) || h==="localhost" || h==="127.0.0.1" || location.protocol==="file:";
  if(!taller || window.PM_PERMISOS) return;
  window.PM_PERMISOS = {
    grabacion: true
  };
})();
