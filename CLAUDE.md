# Visor pirotécnico — contexto del proyecto

Herramientas propias de **Pyroadvice** (Nicolás) para control de calidad en
pirotecnia. Se publican en GitHub Pages desde la rama `main`.

Habla en **español**, tono técnico y directo.

## Qué hay aquí

| Archivo | Qué es |
|---|---|
| `index.html` | Portal: elige herramienta |
| `visor.html` | Verificación de alturas, versión completa: foto, vídeo, en vivo, cámaras, calibración, bloque técnico |
| `basico.html` | Lo mismo en versión reducida: medir y, tras la pestaña Ajustes, equipos, ensayos y datos |
| `cronometro.html` | Verificación de cronómetros contra UTC, versión completa: criterio por tramos, regla de decisión, presupuesto de incertidumbre, servidores de tiempo |
| `crono-basico.html` | Lo mismo en versión reducida: identificar el equipo, tomar los puntos y emitir el registro, y tras el botón Ajustes los intervalos y el error máximo admisible |
| `crono.js` | **El motor del cronómetro**: fuentes UTC, incertidumbre, criterio, regla de decisión, resultados, registro, el editor de criterio e intervalos (`uiCriterio`/`ataCriterio`) y el lector del display (`leeDisplay`) |
| `crono.css` | Estilos de las dos páginas del cronómetro, incluido el registro impreso |
| `banco.js` | Banco de pruebas del cronómetro: `node banco.js` |
| `banco-datos.js` | Datos reales para el banco: plantillas de dígitos y la foto de un display. Solo lo usa `banco.js` |
| `banco-calib.js` | Banco de la calibración ampliada: `node banco-calib.js` (sin dependencias, unos 5 s) |
| `nivel.html` | Diagnóstico de sensores |
| `modelo.js` | **El modelo de medida**: `geom()`, `medidas()` y la distancia efectiva (`dObl()`, `dEfectiva()`, `dHoriz()`) |
| `calib.js` | **El ajuste de calibración**: `ajusta()`, `ajustaDos()` (calibración ampliada), `ajustaRoll()`, `sospechosa()`, `escalas()`, `registroCalib()` |
| `ensayos.js` | Configuraciones de ensayo guardadas y distancia sugerida |
| `datos.js` | Exportar e importar perfiles, cámaras y configuraciones |
| `pantalla.js` | Pantalla completa, su superposición, y mantener la pantalla encendida mientras se mide |
| `alta.js` | **El asistente de alta de cámara**, compartido: conduce el recorrido, no calcula nada |
| `version.js` | `selloVersion()` y la autodetección de versión vieja en caché |
| `verif.js` | Verificación de funcionamiento: tramos, criterio, estado del equipo, veredicto y **la pantalla de verificar** (`uiVerif()`, `uiVerifPlegado()`, `ataVerif()`), compartida por las dos páginas |
| `registro.js` | **Los tres registros en hoja**: ensayo, verificación y certificado, más los datos de emisión |
| `registro.css` | Estilos de los registros impresos de los visores |
| `grabacion.js` | **Grabación del ensayo**, módulo opcional de la reducida: grabar, guardar en el móvil, reproducir con marcas y avanzar fotograma a fotograma. Solo aparece con `PM_PERMISOS.grabacion === true` |
| `permisos-taller.js` | Abre en el taller las funciones que en clientes van por licencia. **No se copia a Pyromanager** |
| `ayuda.js` | **Pestaña Ajustes · Ayuda** de la reducida: abre la guía y comunica incidencias con datos de diagnóstico |
| `guia.pdf` | La guía de uso que abre la pestaña Ayuda. Se sustituye por cada versión revisada. **Lleva la versión en la portada y al pie** con la numeración de Pyromanager, que es la que ven los clientes: «Guía 0.13 · para la app 0.13»; si se revisa la guía sin cambiar la app, «0.13.1», «0.13.2»… (decisión del usuario). Empieza con un índice enlazado con números de página |
| `PYROMANAGER.md` | Qué archivos se copian a Pyromanager y cuáles no |
| `prueba-sin-grabacion.py` | Comprueba la reducida sin la grabación antes de copiarla a Pyromanager |

**La que se usa sobre el terreno es la reducida** (`basico.html`). Lo dijo el
usuario. La completa sigue siendo el banco de trabajo —foto, vídeo, bloque
técnico, trazabilidad— y donde se audita el método, pero el ensayo se hace con
la reducida: cuando un arreglo de interfaz valga para las dos, se pone en las
dos; cuando haya que elegir dónde invertir el cuidado, es ahí. Esto no afecta
al cálculo, que es el mismo archivo para las dos.

**Y la completa va camino de quedarse obsoleta**, también dicho por el usuario
(diciembre de 2026): «no es la que se va a utilizar». Mientras exista, lo que se
toque en un `.js` compartido tiene que seguir funcionando en ella —se carga en
las dos y un fallo ahí rompe el banco de trabajo—, pero las mejoras de interfaz
van a la reducida y **no se trasladan a la completa por sistema**. Retirarla o
congelarla es decisión suya: no la borres ni la dejes de cargar sin hablarlo.

El cronómetro se desarrolla en su propia conversación y no comparte código
con los visores: si trabajas en los visores, no lo toques, y al revés. Son
dos mundos, cada uno con su motor (`modelo.js`+`calib.js` por un lado,
`crono.js` por el otro) y sus claves de almacenamiento (`vpd.*` y `cron.*`).

**La misma regla vale dentro de cada mundo.** `cronometro.html` y
`crono-basico.html` cargan `crono.js`, igual que `visor.html` y `basico.html`
cargan los suyos, y por el mismo motivo: lo que decide un veredicto —
presupuesto de incertidumbre, tramos del error máximo admisible, regla de
decisión — vive en un solo sitio. `banco.js` comprueba que las dos páginas
dan el mismo `resultados()` y el mismo registro carácter por carácter; si
alguna vez falla esa comprobación, es que alguien ha duplicado cálculo.

**El editor de criterio también está compartido** (`uiCriterio()`,
`ataCriterio()`, `uiIntervalos()`, `ataIntervalos()`). La reducida deja tocar
intervalos y error máximo porque cambian con cada equipo y quien la usa puede
no tener instalada la completa; con dos editores distintos podrían acabar
admitiendo criterios distintos para el mismo cálculo. Lo que sigue solo en la
completa son decisiones de método, no de equipo: regla de decisión, margen
exigido, sistemática de comparación, marcha del oscilador y servidores.

`visor.html` y `basico.html` **cargan los mismos cuatro `.js`**. Eso es
deliberado: son dos herramientas para el mismo ensayo y, con una copia del
modelo cada una, acabarían dando números distintos sin que nadie se enterase
hasta tener que explicarlo en una auditoría. **No dupliques el modelo ni el
ajuste.** Si tocas uno, has tocado las dos páginas: compruébalo en las dos.

Los `.js` compartidos esperan de la página que los usa: `S`, `perfil()`,
`tiltUsado()`, `rollUsado()`, `vacio()`, `fmt()`, `ROLL_AVISO`. El contrato
está escrito en la cabecera de cada archivo.

## Visor es el taller; los clientes usan Pyromanager

Los clientes **no usan Visor**. Usan Pyromanager (repositorio privado,
`app.pyroadvice.es`), que solo recibe **versiones cerradas** de Visor cuando el
usuario las aprueba: se copian los archivos de la reducida, se sube la versión
0.XX y se publica. Allí viven las cuentas, la licencia firmada, el límite de
teléfonos y el permiso por cliente. Por eso:

- **Lo que se publica en Visor no llega a los clientes** hasta ese paso, y los
  probadores prueban la versión de Pyromanager. Visor puede verse a medias.
- **Nada de claves, licencias ni lógica de cuentas en Visor.** Una función de
  pago se escribe como **módulo aparte** que la reducida carga si existe y
  enseña solo si `window.PM_PERMISOS.<función> === true`. En Pyromanager ese
  objeto lo rellena la licencia; aquí, `permisos-taller.js`.
- **La comprobación es estricta**: sin permiso explícito, la función no
  aparece. Si un módulo llega a algún sitio donde nadie rellenó el permiso,
  queda cerrado, no abierto. Y `permisos-taller.js` solo actúa en
  `*.github.io` o en local, y no pisa un `PM_PERMISOS` que ya exista: aunque se
  copiara por descuido a `app.pyroadvice.es`, no abriría nada.
- La protección de verdad —que el código de pago no se descargue sin permiso—
  es de Pyromanager, no de la bandera.
- **Qué se copia a Pyromanager está en `PYROMANAGER.md`**, y antes de copiar se
  pasa `python3 prueba-sin-grabacion.py`, que carga la reducida sin
  `grabacion.js` ni `permisos-taller.js` y falla si asoma algo de grabar.
  **La grabación va a Pyromanager como modo premium, cliente a cliente**
  (decisión del usuario, 20-dic-2026): se copia `grabacion.js` y la licencia
  rellena `PM_PERMISOS.grabacion` según la casilla del panel. Las fases que
  quedan se siguen trabajando en Visor; cada versión que se lleve, con
  `prueba-sin-grabacion.py` pasado para comprobar que sin permiso no asoma.
- No muevas Visor a otro alojamiento ni lo hagas privado por esto: no hace
  falta.

## El modelo, en una línea

Altura = `(r_punto − r_origen) · d`, con `r = tan(atan(−v/f) + φ)`, donde `v`
es la fila desbalanceada respecto al centro óptico. La focal se guarda
relativa a la altura del fotograma (`fRel`), de modo que un cambio de
resolución con la misma relación de aspecto no rompe nada; un cambio de
**campo de visión** sí.

`d` es la horizontal **perpendicular al plano de imagen**, no la oblicua desde
la lente y no la distancia en planta. Las tres se confunden sobre el terreno.

## Decisiones ya tomadas. No las deshagas sin hablarlo

**La distancia se puede dar oblicua, y entonces se deduce la horizontal.**
`S.med.dModo` vale `"horiz"` u `"obl"`. En oblicuo se escribe L, de la lente a
la marca de origen, que es lo único que se puede medir con cinta o telémetro, y
`dEfectiva()` despeja `d = L/√(1 + r₀² + (a₀/d)²)`: la fila del origen da r₀ y
su columna da el escorado a₀/d. Es exacta, no una aproximación de ángulo
pequeño; verificado con escena sintética hasta la sexta cifra, incluido origen a
12 m de escorado y 15 m de distancia (oblicua 19,3466 m → 15,000000 m). Así
desaparecen el desnivel lente-origen, la pendiente del terreno y el encuadre
lateral. Lo que se corrige no es despreciable en artículos bajos, que son los
que obligan a acercarse: una fuente de 5,5 m a su distancia óptima sobra 2,6 %
por el desnivel; un artículo de 3 m, 8,4 %. A 105 m, 0,007 %.

En oblicuo **no se pide ni el desnivel ni la altura de la lente**, y no es un
olvido: el desnivel va dentro de la oblicua y `r₀` dice en qué proporción, así
que el triángulo está cerrado con L y la marca. Sale al revés, deducido
(`Δh = r₀·d`), y se enseña como comprobación de plausibilidad: si no se parece a
la altura de la lente sobre el origen, lo que está mal es la distancia escrita o
la inclinación, no el cálculo. Verificado: desnivel real −1,5 m → deducido
−1,5000 m.

La **distancia fija de una configuración de ensayo es siempre horizontal**, y al
aplicarla el modo de medida vuelve a horizontal. Una distancia planificada se
replantea sobre el terreno antes de tener la cámara puesta, así que no puede ser
oblicua a una lente que todavía no está en ningún sitio.

En oblicuo la `d` es deducida, así que los términos del presupuesto que mueven
φ, la focal o la fila del origen **mueven también la d** (`dPar()` en
`medidas()`). Si no, se contabiliza media derivada. Pesa poco (0,12 % a 6,6 m)
pero se nota en `cPhi`.

**Al calibrar no hay modo oblicuo, y no es un olvido.** Allí φ es justamente lo
que resuelve el ajuste, así que r₀ no se conoce de antemano y la conversión
sería circular. La calibración pide la horizontal de la lente a la superficie de
referencia, perpendicular a ella, más la altura de la lente. Se podría iterar
(ajustar → recalcular d → reajustar), pero calibrando estás en el taller con el
suelo a nivel y no hace falta.

Todo lo que solo necesita el número usa `dHoriz()`: dibujo de referencias,
ángulo vertical, encuadre, diagnóstico de escala, informe. **No leas `S.med.d`
directamente**: en modo oblicuo no es la distancia del modelo.

**El alta de cámara es un recorrido, no tres pestañas** (`alta.js`). Antes
había que ir a Cámaras a detectar y añadir, a Calibrar a capturar, marcar,
ajustar y guardar, y el resultado aparecía en Perfiles, una cuarta pantalla
donde no habías estado; y la lista de cámaras ponía «sin calibrar» mientras la
única acción de la fila era «borrar», o sea decía lo que faltaba sin dejar
hacerlo. Ahora: un botón «Añadir una cámara», cinco pasos con banda de progreso
—objetivo, apuntar, marcar, ajustar, lista— y cada fila con su acción siguiente,
«calibrar» o «recalibrar», que entra en el asistente por el paso 2.

`alta.js` **no calcula**: conduce. El marcado y el ajuste siguen siendo los de
`calib.js` y la pantalla de calibrar de cada página, con `altaBanda()` encima en
los pasos 3 y 4. Un asistente con su propio ajuste serían dos calibraciones que
pueden discrepar. La página pone los ganchos, porque las dos navegan distinto
(`S.modo` en la completa, `S.vista`/`S.sub` en la reducida): `altaIr()`,
`altaCierraCam()` y `capturaParaCalib()`, que es **la misma función que usa el
botón de capturar de esa página**, no una copia.

**El paso 2 se pinta donde está el visor en vivo**, no en la pestaña del
asistente: en la reducida, la vista de medir; en la completa, la pestaña En
vivo. El lienzo con el directo es el de esa pantalla, así que dejar el paso 2 en
Ajustes era pedirle al operador que apuntara a la pared a ciegas. Es lo mismo
que ya hacía el botón de abrir la cámara desde Calibrar.

**Y el paso 2 cuenta los fallos de apertura** (`S.liveErr`, `S.camDistinta`). El
aviso de error vive en la pantalla de medir, que durante el asistente no se está
pintando: sin esto, un permiso denegado o una lente ocupada se vivían como «le
doy y no pasa nada».

**Las dos páginas tienen vocabularios de estilo disjuntos**: `nota` y `ver v-no`
en la reducida, `note` y `verdict v-no` en la completa, y `res`/`kv` solo en la
completa. Un archivo compartido que escriba el de una **sale sin formato en la
otra**, que es lo que le pasó a la banda del asistente. `alta.js` emite los dos
nombres (`CL_NOTA`, `CL_MAL`) y evita `res`/`kv`. Si añades interfaz compartida,
haz lo mismo o unifica los estilos, pero no escribas uno solo.

**El paso 1 enseña la imagen de la cámara elegida** (`altaPrevAbre()`,
`altaPrevCierra()`, `_altaPrev`). El navegador nombra las lentes a su manera
—«camera2 0, facing back»— y con el nombre no se sabe cuál es la gran angular;
el usuario: «si no, no se sabe qué cámara es». El desplegable arranca sin
elegir y, al elegir, se abre esa lente en un `<video>` del propio paso. Es un
flujo aparte y **se cierra siempre antes de que se abra otro**: al cambiar de
lente, al pulsar Siguiente, al cancelar, al pintar cualquier paso que no sea el
1 y al principio de `abreCamara()` de las dos páginas. Con dos flujos vivos
Android da `NotReadableError` y la cascada acaba en la frontal.

**En la reducida la vista previa es el visor de arriba**, no un vídeo aparte:
lo pidió el usuario. La página pone el gancho `altaVistaPrevia(devId)`, que
abre exactamente esa lente —sin la cascada de `abreCamara()`, que podría caer
en otra y enseñar una imagen que no es la del nombre elegido— como fuente en
vivo de la página, sin perfil. Ese flujo **se queda abierto para el paso 2**:
elegir y apuntar son la misma lente, y cerrarla y reabrirla entre medias era un
punto más donde fallar. Lo cierran la página al cancelar (`altaCierraCam()`) o
al abrir otra lente. **En el paso 2 no hay «Recargar Cámara»**: lo quitó el
usuario por redundante. Para una imagen negra o congelada se pulsa Atrás, que
vuelve al paso 1 con la lente cerrada y el desplegable sin elegir —si quedara
elegida, volver a escoger la misma opción no dispararía ningún cambio—. La completa no pone el gancho y sigue con el `<video>` del
paso; `altaPrevCierra()` solo cierra ese.

**Y el zoom se elige viéndolo.** Era una casilla donde teclear un número sin
saber si la lente lo admitía; el usuario dudaba de que tuviera sentido, y en esa
forma no lo tenía. Ahora, si la pista declara `zoom` en `getCapabilities()`,
sale un deslizador con su rango aplicado en directo y lo elegido se guarda con
la cámara; si no lo declara, se dice que esa lente va tal cual y la cámara se
guarda con `zoom:null`. Textos del usuario: «Selección de Cámara» como título y
como etiqueta, y «Detectar Cámaras del Dispositivo».

**La pantalla de calibrar no deja cambiar de cámara** (reducida). A ella se
llega desde el alta o desde la fila de la cámara, así que la cámara ya está
decidida y la toma va atada a ella: sale como dato fijo, y el selector solo
aparece si no hay ninguna asociada. Lo señaló el usuario: «no tiene mucho
sentido si ya estás en el proceso de calibración de una cámara en particular».
Textos suyos en esa pantalla: «Cámara → superficie de referencia», «Altura del
objetivo de la cámara», «Inclinación frontal», «Inclinación lateral», «Marcas
de referencia» y el botón **«Calibrar»** (antes «Ajustar»), y el paso 4 de la
banda del alta se llama igual (`ALTA_PASOS`).

**«Otra captura», dentro del alta, vuelve al paso 2** con la misma lente
abierta en el visor (reducida). Antes vaciaba la imagen y dejaba la pantalla
genérica de calibrar —«Abrir la cámara · Cargar foto · Cargar vídeo»—, que en
mitad del alta parecía otro sitio y ofrecía cosas que ahí no tocan; lo vio el
usuario. Se conservan las alturas escritas y se borran las posiciones, que eran
de la toma anterior. Fuera del alta, o con una cámara ajena, hace lo de antes.

La cámara se crea al terminar el paso 1, no al final: a partir de ahí la captura
tiene a qué atarse, y un alta interrumpida deja el objetivo hecho en vez de nada.
Cancelar la conserva, marcada «sin calibrar», que es la verdad; «Atrás» desde el
paso 2 sí la deshace, porque aún no se ha capturado y dejarla sembraría
duplicados cada vez que alguien corrige el nombre.

Comprobado en jsdom el recorrido entero en las dos páginas, con escena
sintética: el ajuste recupera f = 1500,0 px con rms 0,000 px, el perfil queda
atado a la cámara, la cámara queda elegida y la fila pasa a ofrecer
«recalibrar».

**En la reducida, Ajustes son tres pestañas: Cámaras · Ensayos · Datos.** Eran
cinco —Cámaras, Perfiles, Calibrar, Ensayos, Datos— y el usuario lo dijo así:
«se repiten acciones y hay demasiadas pestañas». Tenía razón en lo concreto:

- **Cámaras y Perfiles eran la misma lista dicha dos veces.** Para un objetivo
  de este móvil había una fila en cada pestaña con el mismo nombre, una con
  «calibrar» y otra con «verificar». Como un objetivo tiene una sola
  calibración y su zoom es fijo, cámara y perfil son **una sola fila**.
- **Calibrar ya no era una pestaña de verdad**: `uiCalibB()` pintaba la banda
  del asistente, así que la mitad de las veces *era* el paso 3-4 del alta. Ahora
  no tiene botón de pestaña: se llega desde la fila del equipo («calibrar»,
  «recalibrar») o desde «Añadir». Mientras se calibra, la pestaña resaltada es
  Cámaras. Tras guardar una calibración fuera del asistente **se vuelve a la
  lista**: quedarse en la pantalla de calibrar, ya vacía, era un callejón.
- **El ciclo de vida de un objetivo estaba en tres sitios**: se añadía en
  Cámaras, se verificaba en Perfiles y se usaba en Medir.

**Cada fila es una cámara** (`equipos()`): una cámara (lente) de este
dispositivo con su calibración, o una cámara ajena calibrada desde foto o vídeo.

**La pestaña y la lista se llaman «Cámaras», y todo va en femenino**
(«calibrada», «verificada»), por decisión del usuario: se habla de cámaras. Se
llamaron «Equipos» una versión y por dentro siguen así —`S.sub="equipos"`,
`equipos()`, `estadoEquipo()`, `uiEquipos()`—, que son nombres de código y no se
leen. **«Equipo» sí se queda en los registros y en la verificación**: allí es el
término metrológico —equipo de medida, equipo patrón, estado del equipo— y
significa el conjunto que mide, no una fila de esta lista. **Todo perfil sale
una vez**: el que no es la calibración de ninguna cámara existente aparece como
fila propia —cámara ajena, objetivo borrado o calibración que no se usa—, así
que nada queda escondido sin poder verse ni borrarse.

**Y cada fila lleva una acción, la siguiente que toca** (`estadoEquipo()`): sin
calibrar → «calibrar»; calibrada sin verificar → «verificar»; verificada APTO y
en plazo → «medir»; verificada con otro veredicto, o fuera de plazo →
«verificar». El resto va detrás de «⋯». Verificar es **recomendado, no
obligatorio** —decisión del usuario—, por eso «medir» sigue a mano en «⋯» y en el
selector de la pantalla de medir.

**La verificación se anota en el perfil al emitir su registro** (`p.verif`,
desde `vfImp` en `verif.js`): fecha y veredicto, el que sea. Un NO CONCLUYENTE
también es una verificación hecha, y la lista tiene que decirlo así en vez de
seguir enseñando la anterior. Emitir el registro es lo que deja constancia, por
eso es ahí y no al marcar puntos.

**Repetir la verificación tiene su propio plazo** (`periodicidadVerif`, «Repetir
la verificación cada», en el editor de criterio), vacío por omisión. El usuario
pidió recomendarla «según criterio del cliente atendiendo al uso». **No es el
mismo plazo que `periodicidad`**, que es el de la calibración y sale en el
registro como «Antigüedad de la calibración»; por eso esa etiqueta pasó de
«Periodicidad del plan» a «Recalibrar cada»: al lado de la otra no decía de qué
plan. Vacío, la lista informa la fecha y no juzga; fijado y vencido, la fila
dice «repetir antes del …», con la fecha límite, en ámbar y su acción vuelve a ser
«verificar».

**El asistente termina ofreciendo verificar**, en las dos páginas porque
`alta.js` es compartido: «Verificar ahora · Medir con ella · Volver a la
lista». Con una condición escrita que no es adorno: **contra referencias
distintas de las que calibraron**. Con las mismas marcas sale bien por
construcción, porque el ajuste se hizo para encajar con ellas, y encadenar la
verificación justo detrás del ajuste, en el mismo sitio, invita a hacer
exactamente eso. Si no hay más remedio, que se anote en observaciones.

La completa **conserva sus pestañas de siempre**: el usuario pidió la
reorganización solo para la reducida, que es la de campo, y la completa navega
distinto (`S.modo`). Las dos comparten almacén, así que lo que se crea en una
sale en la otra.

Comprobado en jsdom con un almacén realista —objetivo verificado, objetivo sin
calibrar, cámara ajena, una calibración duplicada de las de antes y una huérfana
de un objetivo borrado—: las cinco filas con su estado y su acción, el plazo de
verificación, el menú «⋯», las cuatro acciones, la anotación al emitir el
registro y la recalibración que sustituye y borra la verificación.

**Lo que está resaltado en el selector de cámara es lo que abre el botón.** Se
lee con `camaraElegida()`, nunca con `S.camaraId` a pelo. El `<option>` solo
lleva `selected` si coincide con `S.camaraId`, así que con ese campo vacío
(primer arranque) o apuntando a una cámara borrada el navegador resaltaba la
primera por su cuenta y el botón intentaba abrir `""` o un identificador muerto:
`camara()` devolvía null, la cascada caía a `facingMode` y se abría otra lente
sin zoom guardado y sin perfil. El síntoma era «el botón no responde a la
primera, hay que seleccionar la cámara que ya estaba seleccionada».

**La lente abierta se cierra antes de pedir otra**, y **la cascada ya no
acepta la frontal sin pelear.** Con el flujo anterior todavía vivo, Android
devuelve `NotReadableError` al pedir otra lente de la misma cámara; la cascada
caía al siguiente intento y acababa abriendo la de autorretrato. El usuario lo
vio así: «selecciono el gran angular y me abre la cámara de autorretrato». Dos
cosas lo producían y las dos están arregladas: `abreCamara()`/`abreDirecto()`
cierran el flujo antes de pedir, y el segundo intento exige
`facingMode:{exact:"environment"}` —`{ideal:…}` es una preferencia, no una
condición: con la trasera ocupada el navegador entrega la frontal y se queda
tan ancho—. Los intentos sueltos, que son para aparatos que no declaran
facingMode (una webcam de portátil), van después, y **si acaban abriendo una
frontal se dice en pantalla** (`S.camFrontal`, leído de
`track.getSettings().facingMode`). Al cerrar antes de pedir, un fallo deja sin
flujo: por eso el `catch` anula `S.src` solo si era en vivo, para que no quede
una vista congelada aparentando que mide. Una foto o un vídeo cargados no se
tocan.

**WebKit (iPhone, iPad) abre la cámara de otra manera** (`ES_IOS`). El usuario
probó en un iPhone y no abría ninguna cámara. Sin el aparato delante, lo que se
ha hecho es cerrar los tres caminos conocidos por los que WebKit falla donde
Android funciona:

- **Parar un flujo y pedir otro seguido falla a menudo** con «Could not start
  video source» (`AbortError` o `NotReadableError`): el hardware tarda en
  soltarse. `asegurarPermiso()` hacía exactamente eso —abrir de tanteo para
  que se concedan los permisos, parar, y volver a abrir la lente buena—, así
  que **en iOS se salta**. Y tras cerrar se esperan 250 ms antes de pedir.
- **El `deviceId` de iOS está atado al origen Y a la sesión**: el guardado en
  otra sesión, o traído de un Android por importación, no existe aquí y
  `exact` falla. Por eso **en iOS se pide primero por `facingMode`** y el
  deviceId queda de segundo; en Android, al revés.
- **`getUserMedia` tiene que salir dentro del gesto del usuario.** Un
  `setTimeout` por medio rompe esa cadena y en iPhone la petición se rechaza
  sin preguntar nada. No queda ninguno antes de abrir cámara: si hace falta
  repintar, se repinta después de pedirla.

Además, **la cascada da dos vueltas**: si todos los intentos fallan con
`AbortError` o `NotReadableError`, espera 500 ms y repite una vez, que es lo
que hace falta cuando otra aplicación acaba de soltar la cámara.

**Y el mensaje de error lleva el nombre técnico entre corchetes.** Parece ruido
y no lo es: sin tener el aparato delante, «[AbortError]» frente a
«[NotAllowedError]» es la diferencia entre una cámara que no se suelta y un
permiso denegado, y el operador puede leerlo y decirlo por teléfono. **Esto está
sin comprobar en un iPhone real**: lo que hay son las tres causas conocidas
tapadas y el fallo hecho diagnosticable.

iPadOS se declara «Macintosh», así que `ES_IOS` mira también si hay táctil: un
Mac con pantalla táctil no existe y un iPad sí.

**Las aperturas de cámara van en cola y manda la última** (`camEnCola()`, en la
reducida; enero de 2027). En un iPhone real salió «The operation was aborted.
[AbortError]» al elegir la lente en el alta y, al rato, abría. Reproducido con
el motor de Safari (WebKitGTK): si se elige otra lente mientras la primera se
está abriendo, la segunda le quita el `<video>` a la primera, su `play()` falla
con ese mensaje y el error se queda en pantalla. No lo daba `getUserMedia`, así
que ninguna de las tres causas de arriba lo tapaba. Ahora cada apertura pregunta
con `vale()` si sigue siendo la última y, si no, suelta su flujo y se calla;
`cierraCamara()` anula también la que esté en marcha (por dentro se usa
`sueltaCamara()`, que no anula). El paso 1 dice «Abriendo la cámara…». Que fuera
eso mismo lo que pasó en aquel iPhone es lo más probable, no está comprobado en
él; un corte del sistema da el mismo error y por eso `ponFlujo()` reintenta.

**En iPhone, si el `deviceId` guardado está a la vista, se pide ese**, y solo si
no lo está se va por `facingMode`. Un iPhone ofrece varias traseras (triple,
gran angular, teleobjetivo) y por la cara se abría siempre la misma, que puede
no ser la calibrada. Tras conceder el permiso se vuelve a mirar y se cambia.

**El inclinómetro del iPhone tenía dos fallos, y el primero tapaba el segundo.**
El permiso se pedía al cargar, sin toque, y WebKit lo rechaza sin preguntar: la
insignia se quedaba en «—» y se medía con 0° supuestos. Ahora se pide en el
primer toque (`permisoSensores()`, `SENS.permiso`). Y WebKit da la gravedad con
el signo contrario al de Android (visto en su código, `WebCoreMotionManager.mm`):
la frontal habría salido invertida y la lateral en 180°. Lo corrige
`signoGrav()`, solo en iOS y comparando con la orientación, en `basico.html`,
`visor.html` y `nivel.html` (esta es autónoma y lleva su copia). El fallo se vio
en un iPhone real antes de publicar el arreglo: frontal −0,26°, lateral +179,46°
con el móvil a plomo.

**La pantalla completa en iPhone es de la página** (`.fsprop`, en
`pantalla.js`): Safari no la da para elementos, así que el visor se amplía a
toda la ventana con la misma barra. `fsActivo()` cuenta las dos. Como no hay
gesto del sistema para salir, **la barra lleva siempre una salida**, también
donde no hay nada que marcar.

**El permiso de cámara se pide antes de usar un `deviceId` guardado**
(`asegurarPermiso()`). Mientras no está concedido, `enumerateDevices()` devuelve
los `deviceId` vacíos y uno guardado en otra sesión puede haber caducado;
pedirlo como `exact` falla y la cascada cae a otra lente en silencio, que es el
camino por el que volvía el error de escala del 46 %. Si tras conceder el
permiso el identificador guardado no está en la lista, se marca `camDistinta` y
se avisa. La petición mínima extra solo ocurre cuando no se ven
identificadores: en la segunda apertura no se repite.

**El enfoque se lee pero no se toca, y el `f` del modelo depende de él.** `f`
no es la focal nominal de la lente: es la distancia imagen, y v = f·s/(s−f), de
modo que calibrar enfocando a `s` y medir al infinito desplaza la escala en
≈f_lente/s. Calculado: con la principal de 6 mm, 0,60 % a 1 m, 0,24 % a 2,5 m y
0,06 % a 10 m; con un tele de 5×, 2,04 % a 1 m y 0,81 % a 2,5 m. La u(f)
declarada es 0,40 %, así que una calibración de pared cercana se come buena
parte del presupuesto y un tele se lo salta. **Calibra a la mayor distancia que
puedas y mide enfocando parecido.** `leeEnfoque()` y `enfoqueTexto()` enseñan en
qué modo y a qué distancia está, **en las cinco vistas que abren la cámara**:
En vivo, Cámaras y Calibrar de la completa, y Medir y Ajustes·Calibrar de la
reducida. Ponerlo solo en la de medir no servía, porque donde uno mira la cámara
pensando en el enfoque es al definirla y al calibrar. El volcado en crudo de lo
que informa el navegador está en el bloque técnico. Si no informa, lo dice.

**La distancia de enfoque que llega del navegador casi nunca es una distancia.**
Android entrega `LENS_FOCUS_DISTANCE` en dioptrías (1/m), donde **0 es el
infinito**, y Chromium invierte solo el rango de capacidades para darlo en
metros; el valor en vivo llega a menudo como 0. Android admite además declarar
la escala `UNCALIBRATED`, y entonces el número no corresponde a ninguna unidad
física. En un S26+ real se leyó `automático continuo · enfocado a 0,00 m`, que
es una cifra falsa con aspecto de medida. Ahora un 0 o un valor no finito se
dan por **sin lectura utilizable**. No vuelvas a imprimir ese 0 como metros.

**Y en pantalla ordinaria el enfoque calla** (`enfoqueAviso()`). Un dato que
en un aparato vale siempre lo mismo no informa: estorba. Solo habla cuando hay
algo que hacer al respecto —una distancia utilizable, o un modo distinto del
continuo de siempre— y en las pantallas de calibrar queda el consejo de método,
que no depende de ninguna lectura: **captura lo más lejos que permitan las
marcas**. La descripción completa y el volcado en crudo siguen en el bloque
técnico, que es donde va lo que justifica el método.

`focusMode` y `focusDistance` solo existen en
Chrome para Android, iOS Safari no los expone. Pendiente de decidir: guardar la
distancia de enfoque en el perfil y avisar si al medir no se parece a la de la
calibración, y ofrecer fijar el enfoque donde el navegador lo permita.

**Lectura del inclinómetro ≠ ángulo del eje óptico.** `tiltLeido()` y
`rollLeido()` son la desviación respecto al plomo: valen 0,00° con el móvil
recto y son lo único que se enseña en la insignia y en las cifras grandes.
`tiltUsado()` y `rollUsado()` les suman δ y δρ y son lo que entra en el
modelo. Mezclarlas hizo que un δ mal calibrado contestara «35°» a la pregunta
«¿lo tengo recto?». La cadena completa va solo en Trazabilidad.

**δ solo se mide si la propia app capturó el fotograma.** Una foto no guarda
el ángulo del aparato, y una lectura tomada antes o después de disparar no es
la de la toma. Calibrando desde archivo, δ es recomendable pero no
obligatorio, y sin él el perfil se guarda con δ = 0 y el ángulo se escribe al
medir. δ por encima de `DELTA_MAX` (3°) se marca como no creíble: la
desalineación mecánica es de décimas de grado.

**La altura de la lente se da con respecto a la marca de altura 0, no desde el
suelo** (etiqueta «Altura de la lente con respecto a la marca de altura 0»,
redacción del usuario; diciembre de 2026). Al calibrar, esa altura y el centro
óptico y₀ son casi indistinguibles: un error en una se esconde en el otro y el
ajuste sale igual de bueno. El usuario la midió desde el suelo con la altura 0
sobre el rodapié (8 cm) y el y₀ salió 71 px fuera de su sitio; con δ
compensándolo, a la inclinación de la calibración todo cuadraba, y al medir
inclinado no: +1,7 % a −14°, −1,6 % a +30°, con el error igual en todas las
marcas, que parecía un fallo de distancia. Recalibrado bien: +0,4 % a 0° y
−0,3 % a −16°. **Dejar y₀ libre es lo correcto**: fijarlo en el centro empeoró
la calibración a 2 px y las medidas a +1 %; el centro óptico de esa lente está
en la fila 927 de 1920.

**Y un ajuste con error alto no pasa por «correcto»** (`avisoAjuste()`, en
`calib.js`, el mismo juicio en las dos páginas). El límite era el 0,4 % del alto
(7,7 px a 1920) y dejó pasar un reajuste solo de δ con 5,7 px y una tendencia
limpia de −7 a +10 px: la óptica del perfil no encajaba con aquella toma
inclinada. Ahora es el 0,15 % del alto con suelo de 1,5 px (una calibración
buena da 0,4–0,6 px), y si es un reajuste de δ el aviso dice que hace falta una
calibración completa y aplicar la δ pide confirmación. La guía dice además que
**si se mide inclinado se verifique inclinado**: este fallo no se ve a 0°.

**La calibración se puede ampliar con una toma inclinada, y es opcional**
(`ajustaDos()`, enero de 2027; idea del usuario: opcional y con aviso). Con una
sola toma un error en la altura de la lente no se ve; con dos inclinaciones las
tomas dejan de cuadrar. Lo que hay que saber antes de tocarlo:
- **Si todo está bien medido no mejora la medida** (0,5 % → 0,4 % a 28°, con
  escena sintética). Es un seguro contra datos mal medidos: 8 cm en la altura de
  la lente dan un 2,8 % a 28° y con una toma nada lo delata.
- **Si no cuadran, no se corrige solo**: se listan las causas posibles con su
  cifra (`causasTxt()`) y no deja guardar. 5 cm de error en la distancia de una
  toma dejan casi la misma huella que 8 cm en la altura de la lente, y corregir
  la que no era empeoraba la calibración. Por eso los dos datos de la primera
  toma se pueden editar en esa pantalla.
- **Las lecturas entran con holgura** (`DOS_U`), no como exactas: con el
  inclinómetro fijo, la calibración de dos tomas sale peor que la de una.
- **Parte siempre de la calibración guardada** (`ampliaCalib()`, `S.calib.t1`),
  así que dejarla a medias no pierde nada. Se entra desde el final del alta o
  desde «⋯» en la lista. Distancia y altura de la lente empiezan vacías: la
  lente se mueve al inclinar el móvil y hay que volver a medirlas.
- **En `p.datos` la principal es la primera toma** y la inclinada va en
  `toma2`. Solo en la reducida; la completa mide con ella pero no la ofrece.
- **El aviso al medir cuenta 10° desde la inclinación calibrada, no desde la
  vertical** (`INCL_AMPLIA`, `conviene2()`), solo con cámaras de una toma y sin
  bloquear: el fallo se anula al ángulo de la calibración y crece al alejarse.
  Los 10° son recomendación propia, no requisito de norma: con 8 cm de error, ahí
  se pasa del 1 %.
Sin probar todavía con tomas reales.

**`ajustaRoll()` fija x₀ en el centro del fotograma.** Dejarlo libre es
degenerado: sobre un tramo vertical corto la curva de perspectiva es casi una
recta en `y`, absorbe toda la inclinación y ρ sale siempre cero. Verificado
con escena sintética: ρ real 0,75° → ajuste libre 0,000°, ajuste con x₀ fijo
0,750°. El precio es un sesgo de unos 0,09° por lo que se desconoce de x₀, y
está declarado como incertidumbre.

**`sospechosa()` prueba marcas sueltas y parejas.** Una marca mala se
encuentra dejando fuera una cada vez; dos no, porque con la otra dentro el
ajuste sigue malo y ninguna parece culpable. Pasa al teclear una fila de
alturas: es fácil saltarse una y correr las siguientes.

**Y no acusa a nadie si el ajuste ya es bueno** (`SOSP_MIN_PX`, 1 px). La regla
—una marca es sospechosa si quitarla baja el error a la mitad— es relativa, y
con errores de décimas de píxel siempre hay una marca cuya salida lo baja a la
mitad: salía «la marca X desentona» con calibraciones de 0,36 px. Por debajo de
1 px de error no se busca culpable. Comprobado con escena sintética: siete
marcas con ruido de ±0,5 px → rms 0,36 px, ningún aviso; una altura tecleada
182 en vez de 172 → rms 15,1 px y señala esa marca.

**`escalas()` no depende del ajuste y por eso es más fiable que su error.**
Compara la escala aparente en px/cm entre marcas consecutivas; la que se sale
más del 15 % sale en rojo antes de pulsar Ajustar.

**Las verticales del mundo convergen.** `traza()` lleva el término
`1/(r·senφ + cosφ)` y parte de la tangente lateral del origen. Sin eso, la
vertical de referencia no cruza marcas que sí están a plomo.

**`abreDirecto` nunca se cablea como manejador de evento.** Recibiría el
Event en el primer parámetro, que es el deviceId; un Event es truthy, la
petición falla, la cascada cae a `facingMode` y se abre otra cámara sin el
zoom guardado. Eso produjo medidas con un 46 % de error de escala.

**Los campos de ángulo son `type="text"` con `inputmode="decimal"`.** Un
`type="number"` descarta un «−» a medio teclear y el teclado de Android no
trae tecla de menos. Llevan un botón ± al lado y `numDe()` admite coma.

**El veredicto de conformidad no se despacha con un «cumple».** Se compara el
intervalo medido ± U con el admisible y se distinguen tres casos: dentro,
fuera, o cruzando el límite. En el tercero se dice que depende de la regla de
decisión acordada, porque esa regla la fija el criterio acordado y no el
instrumento.

**Un ángulo que no se midió no se escribe como «—».** Sin lectura del
inclinómetro ni valor escrito, `geom()` mide igualmente con φ = 0, así que el
guion del informe ocultaba un supuesto que sí había entrado en el cálculo.
Medido: con 0,80° reales a 125 m, declararlos da 103,6 m y callarlos da
102,3 m — **1,1 m de sesgo invisible frente a una U de ±2,46 m**. Ahora el
informe escribe «0,00° (supuesto…)» y añade una salvedad destacada diciendo que
ese sesgo no está en el presupuesto. Decisión del usuario: **no se bloquea la
emisión del informe**, porque hay material de archivo donde el dato no existe;
lo que no se admite es callarlo.

**El criterio del 4 % se refiere a la altura que se verifica**, no a la más
pequeña que se haya marcado de paso: en alturas pequeñas la incertidumbre
relativa se dispara sin que nada vaya mal.

**Un objetivo tiene una sola calibración: recalibrar la sustituye o no se
guarda.** Lo decidió el usuario: el zoom de un objetivo es fijo y no se toca
desde la aplicación, así que no hay dos calibraciones legítimas del mismo. Antes
se ofrecía «conservar las dos», y con dos el modelo seguía usando la **vieja**
(`perfilDeCamara()` toma la primera que encuentra): la recalibración no surtía
efecto y nada lo decía. La completa además prometía «tendrás que elegir a mano
cuál usas», y tampoco era verdad: al abrir la lente se reponía la primera.
Ahora, en las dos páginas, se sustituye o no se guarda. En la reducida vale
también para una **cámara ajena** que se recalibra desde su fila
(`S.calib.sustituyeId`), que antes creaba un perfil nuevo al lado. Y al
sustituir **se borra la verificación** anotada: una verificación vale para la
calibración que verificó.

Los duplicados que ya existan de antes salen en la lista de equipos como
«no se usa (del …): X mide con la del …», con las dos fechas y en ámbar.
**No se dice cuál es la vieja**: las creadas con el antiguo «conservar las dos»
son justamente las nuevas, y la que se usa es la primera.

**La pantalla no se apaga mientras hay una fuente en vivo** (`despiertaPide()`
y `despiertaSuelta()`, en `pantalla.js`). Midiendo se mira por la pantalla sin
tocarla, a veces un minuto esperando el disparo, y con el apagado automático en
15 o 30 segundos se apaga justo durante la observación: eso no es una molestia,
es perder el ensayo. Se pide solo con cámara o vídeo abiertos — mantenerlo
siempre gastaría batería mientras alguien lee el bloque técnico — y se suelta al
cerrar.

Tres cosas del Screen Wake Lock que no conviene olvidar: el navegador **suelta
el bloqueo solo** al ocultarse la página, así que hay que volver a pedirlo en
`visibilitychange`; **puede negarlo**, típicamente con poca batería, y eso no es
una avería; y en iOS de la 16.4 a la 18.3 **no surte efecto dentro de una
aplicación instalada en la pantalla de inicio** (fallo de WebKit 254545), con la
18.4 como primera versión completa.

**Y una cuarta: pedirlo tarda, y mientras tanto no se sabe nada** (`_despPide0`).
`navigator.wakeLock.request()` devuelve una promesa y la página se pinta justo
después de llamarla, así que en ese primer pintado `_despLock` todavía es null.
Sin esa marca, la pantalla declaraba «no se ha podido mantener la pantalla
encendida» mientras el navegador aún lo estaba concediendo, y como nada repinta
al resolverse, **el aviso falso se quedaba puesto**. El usuario lo vio así en un
S26+ donde el bloqueo sí funcionaba. `despiertaEstado()` devuelve `null`
mientras la petición está en vuelo: no se sabe, así que no se dice.

**El estado de la pantalla encendida no se pinta en la vista de medir.** Salía
al abrir la cámara, en amarillo, compitiendo con los avisos que sí obligan a
hacer algo —lente equivocada, permiso denegado, sin calibrar—, y cuando el
bloqueo se concede, que es casi siempre, no dice nada que el operador no vea
solo. «Molesta más de lo que aporta», dijo el usuario, y es el mismo criterio
que ya se aplicó al enfoque. Vive donde se diagnostica: el pie de Ajustes en la
reducida, junto al sello de versión, y el bloque técnico en la completa. Ahí se
dice en los dos sentidos, conseguido o no.

**El aviso de pantalla completa del navegador tapa los botones, así que la
barra se aparta** (`fsApartaAviso()`, en `pantalla.js`). Chrome para Android
pinta abajo «para salir de la pantalla completa, arrastra desde arriba…», justo
encima de `.fsbar`: el operador ve los botones medio tapados y no sabe si puede
pulsarlos. Es interfaz del navegador y **no se puede quitar ni mover desde la
página**; lo que sí se puede es apartarse. La barra sube 104 px mientras el
aviso está en pantalla y vuelve a su sitio a los 4,5 s, que es lo que dura el
cartel. Dejarla subida siempre costaría ese trozo de visor para siempre por un
aviso de cuatro segundos. Se engancha a `fullscreenchange` y a
`orientationchange`, porque el aviso vuelve a salir al girar el aparato, y al
salir de pantalla completa se quita la clase para que no se quede subida.

**Y desde pantalla completa también se captura** (`data-fs="cap"` en la barra
de medir, `ccap` en la de calibrar). Midiendo se trabaja a pantalla completa, y
para congelar el fotograma había que salir, buscar el botón abajo y volver a
entrar: tres pasos en mitad de una observación, con la cámara abierta y el
artículo en el aire. Lo pidió el usuario y costó poco, porque la barra ya
existía y la función también. Tres cosas que lo hacen seguro: **solo sale con
fuente en directo**, que es lo único que se puede congelar; llama a `congela()`
—y a `capturaParaCalib()` en la de calibrar—, **las mismas funciones que los
botones de la página**, no copias; y **capturar no echa de pantalla completa**,
porque el elemento que está a pantalla completa es `#lienzo` y `pinta()` solo
reescribe `#pan` y `#nivel`. La barra lleva `flex-wrap`, así que el botón de
más no estrecha a los otros: pasa a una segunda fila si no cabe.

**Va el primero de la barra y en naranja** (`.fsbar button.n`), por petición del
usuario: es lo que se pulsa antes que nada, y el naranja no lo usa ningún otro
botón, así que no compite con el azul de «marca elegida» ni con el verde de
«fijar». Tercer color con significado propio en esa barra, y ya no caben más.

**Lo primero es elegir el origen de la imagen, y hasta entonces no se enseña
nada más** (la reducida, `pinta()`). La pantalla arrancaba con el bloque de
cámara ya montado —perfil, «Abrir cámara»— y la configuración de ensayo
debajo, junto a los tres botones de origen. Y «Abrir cámara» no hacía nada:
**su id `bAbr` estaba repetido** con el del botón «Cámara» de arriba, y `on()`
ata solo al primero — el mismo fallo que ya tuvieron «Congelar» y «Cerrar». El
usuario lo describió exacto: «da la sensación como si la aplicación fallase».
Ahora el paso 1 va con su número, **«Cámara» a un lado y, bajo la etiqueta
«Imágenes de archivo», «Foto» y «Vídeo» alineados por abajo con él**: con los
tres en fila parecían alternativas de la misma familia, cuando lo que son es la
otra manera de traer imágenes. Con un solo botón por acción el id no puede
repetirse. Elegida la fuente, los tres botones siguen ahí con **la elegida
marcada** y debajo «Capturar Instantánea» y «Cerrar». Sin fuente no se pinta
ni perfil, ni ensayo, ni marcas, ni informe: lo único que queda es lo que
explica por qué «Cámara» podría no funcionar —que no haya ninguna definida, o
que la elegida esté sin calibrar—.

**Los tres botones van en rejilla de tres columnas iguales**, no en `flex`: el
par de archivo lleva su propia separación dentro, así que con `flex` salían 4 px
más estrechos que «Cámara» y la fila quedaba desigual. La etiqueta «Imágenes de
archivo» va centrada sobre ese par, no sobre la fila entera.

**La opción activa se marca con filo verde y fondo oscuro, no con fondo verde
lleno** (`button.sel`). El verde lleno ya significa otra cosa en esa misma
pantalla —«Fijar el origen», que es *pulsa aquí ahora*—, y dos verdes llenos con
significados distintos a la vez se leen mal. El filo dice *esto está activo* sin
disputarle el sitio al otro.

**Sin ninguna cámara definida, el botón dice «Añadir Cámara» y abre el asistente
de alta** (paso 1, en Ajustes · Cámaras), no la versión completa; antes decía
«Ir a Ajustes» y dejaba en la lista, a un toque más del único paso posible. Mandar a la completa era de cuando aquí no se podían crear ni
calibrar cámaras; desde `alta.js` el alta está en la reducida («Añadir una
cámara»), así que el texto y el destino apuntaban a un sitio donde ya no hace
falta ir. El id `bAju` se pinta en dos ramas de `pinta()` que nunca coexisten
—sin fuente se hace `return` antes de la segunda—, así que la regla del id único
se cumple.

**Los textos de esas dos pantallas los escribió el usuario, uno a uno.** De ahí
las mayúsculas iniciales de «Distancia Observación», «Perfil Ensayo» o
«Seleccionar Perfil Cámara Calibrada», que no siguen el estilo de frase del
resto: no es un descuido, es su redacción, y no se «corrige» sin hablarlo. Lo
mismo con «Capturar Instantánea» en lugar de «Congelar», y con la nota de
distancia, que define los dos modos —horizontal e inclinada— en vez de explicar
solo el que esté puesto. Esa nota cierra con **«si hay desnivel o pendiente, usa
el modo Inclinada»**, que es lo único que dice *cuándo* cambiar de modo; estuvo
fuera una versión y el usuario la pidió de vuelta.

**Las dos opciones se llaman «Horizontal (recomendada)» e «Inclinada»** (diciembre
de 2026), en la pantalla de medir y en la de verificar, y la nota las define con
la redacción que fijó el usuario para la guía de uso: la horizontal, a nivel desde
el objetivo hasta la vertical del punto de disparo, que en terreno llano se mide
por el suelo desde justo debajo de la cámara; la inclinada, en línea recta desde
el objetivo hasta el punto de altura 0, la que da el telémetro, para cuando hay
desnivel y no se puede medir la horizontal. Antes eran «Horizontal sobre Origen» e
«Inclinada Lente-Origen», y «sobre Origen» confundía. **Guía y aplicación dicen
lo mismo**: si cambias uno, cambia el otro.

**El perfil de ensayo se elige en «Marcas en Pantalla»**, no junto a la
distancia (diciembre de 2026, petición del usuario): es lo que dibuja la altura
declarada, su tolerancia y las oblicuas, que nacen del origen, así que se elige
donde se marca. Van con él «Crear Perfil de Ensayo», «Usar X m» y la línea de
altura declarada y ángulo vertical, que dependen de él. El apartado de arriba
queda solo con la distancia y se titula «Configuración de Ensayo».

**El punto único de observación se dice** (`sesgoUnPunto(d, Δ)` en
`modelo.js`; diciembre de 2026, pedido del usuario). Con una sola cámara se
supone que el artificio sube a la distancia escrita; si se acerca Δ a la
cámara, la altura sale un Δ/(d−Δ) de más, y si se aleja, un Δ/(d+Δ) de menos
(a 100 m, 10 m dan +11 % y −9 %; 7° de desviación hacia la cámara a 85 m ya
son unos 10 m). La desviación lateral, la que se ve, no afecta. Es un sesgo de
sentido y tamaño desconocidos, así que **no entra en la U**: se dice, como el
ángulo supuesto. Va en tres sitios con la cifra de 10 m a la distancia real:
una nota bajo el veredicto en la pantalla de medir, una salvedad fija en el
registro en hoja y el punto 2 de las salvedades del informe en markdown. Y en
la guía, un aviso al principio de la fase 4. Lo que lo corrige de verdad son
dos cámaras (Pendiente).

**Más textos del usuario en la pantalla de medir**: el selector de ensayo abre
con «— ninguno seleccionado —» y lleva debajo **«Crear Perfil de Ensayo»**, que
abre Ajustes · Ensayos con el editor de uno nuevo ya abierto; el apartado de
marcas se titula «Marcas en Pantalla», con una nota fija que explica cómo poner
la cruz y qué es el origen de alturas (antes solo salía mientras no hubiera
origen); los botones dicen **«Altura 0»** y **«Pulsar para fijar altura 0»**
—y los de los puntos, «Fijar el Punto N»—. Se probó «Capturar Origen Alturas» y
el usuario prefirió «Fijar»: «capturar» ya es congelar la imagen.

**Los botones del origen dicen «altura 0», no «origen»** (diciembre de 2026,
elegido por el usuario). Los probadores no entendían qué era «seleccionar el
origen»; «Altura 0» y «Pulsar para fijar altura 0» dicen qué hacer (antes
«Punto de altura 0» y «Fijar altura 0 aquí», una tarde: el usuario los acortó
al verlos en el móvil). La
palabra «origen» **se queda** en la línea dibujada («ORIGEN · ALTURA 0»), en la
nota fija («El origen de alturas es el punto de altura 0…»), en el informe y en
el registro, que es lo que une los botones con lo que se firma. La pantalla de
verificar usa lo mismo («Altura 0», «Altura 0 ✓», «Pulsar para fijar altura
0»). Y la barra de pantalla completa también: su botón del origen dice
«Altura 0» (el verde sigue siendo «Fijar», que ahí no cabe más).

**Al medir se ofrecen tres marcas numeradas de entrada** (`MARCAS_MIN`, en la
cabecera de la reducida), no una y el «+»: con una sola había que adivinar que
se podían añadir más. La fila es «Altura 0» · 1 · 2 · 3 · «+», con los números a
44 px y «Altura 0» con el resto; el botón de fijar ocupa el doble que «Quitar»
porque su texto es largo (`.selMar`, `.fijMar`). Las marcas sin fijar salen en
la tabla con «—» y no entran en el informe.

**Al fijar una marca se pasa a la siguiente que falte** (`fijaAqui()`), como ya
se hacía al fijar la altura 0: Altura 0 → 1 → 2 → 3. Con todas puestas la
selección se queda donde está, para poder retocar. Pedido del usuario (diciembre
de 2026): fijaba el 1 y tenía que ir a buscar el 2 a mano. Vale también en la
pantalla de verificar y en la barra de pantalla completa, que usan la misma
función.

**Tras capturar hay «Nueva Captura»** (`nuevaCaptura()`, `esCapturaPropia()`),
en la pantalla de medir, en la de verificar (el botón del paso 1 cambia de
nombre) y en la barra de pantalla completa («Nueva»). Antes solo quedaba quitar
las marcas y, para repetir la toma, volver a abrir la cámara. Reabre la misma
lente y quita las posiciones, que eran de la imagen anterior; conserva nombres y
alturas reales, como «Otra captura» del alta. Solo sale con un fotograma
congelado aquí de una cámara de este móvil: una foto o un vídeo de archivo, o una
captura guardada, no tienen lente que reabrir.

**La tabla de marcas lleva el número de cada una y el nombre es opcional**
(columnas «N.º · Nombre (opcional) · Altura · ±»). La casilla del nombre decía
«tipo de control» de texto de ayuda, y con tres filas vacías desde el
principio los probadores la leían como un dato que había que rellenar. Ahora
dice «p. ej. apertura», y el número de la fila es el del botón de arriba. La completa conserva sus textos. **«Capturar Instantánea» va en
naranja**, como el de la barra de pantalla completa: es la misma acción y el
naranja ya significa «capturar». La regla `button.n` está en la hoja de la
página; la de `pantalla.js` solo cubre `.fsbar`.

**Ese modo se llama «Inclinada» en todas partes**: las dos páginas, la pantalla
de verificar, los dos informes y el registro. `S.med.dModo` sigue valiendo
`"obl"` por dentro, que es nombre de variable y no se lee en ningún sitio.
**Si escribes «oblicua» en un texto que ve el usuario, lo has roto.**

Y hay un motivo de más para que no vuelva: **«oblicuas», en plural, es otra cosa
en esta aplicación** —las líneas que salen del punto de disparo y acotan la
desviación de trayectoria, `S.med.obliq`, el botón «Oblicuas», la columna de las
configuraciones de ensayo—. Mientras la distancia también se llamaba oblicua,
las dos cosas compartían palabra. Ahora no. Ese plural **sí se queda**: no lo
renombres pensando que se escapó del cambio anterior.

**Una etiqueta que no cabe se pone encima del campo, a lo ancho** (`.row.ancha`,
`flex-wrap` y `label` al 100 %). La columna de etiquetas son 112 px fijos, a
propósito: alineadas, el ojo baja por los campos sin saltar. Pero «Seleccionar
Perfil Cámara Calibrada» partía en tres líneas y era lo más apretado de la
pantalla. La clase está suelta para poder ponérsela a cualquier fila que se
quede corta, en vez de ensanchar la columna para todas.

**Y el título «CÁMARA» de ese apartado ya no está.** Lo quitó el usuario: la
etiqueta de debajo dice «Seleccionar Perfil Cámara Calibrada», así que el título
repetía la palabra y no separaba nada que no estuviera claro.

**La página se encoge lo que ocupen las barras del sistema** (`#wrap`, relleno
con `env(safe-area-inset-*)`). Con `viewport-fit=cover`, Chrome para Android en
modo de borde a borde pinta la página también debajo de la barra de navegación,
y `100dvh` la cuenta: el usuario vio la nota de debajo de «Cámara, Foto, Vídeo»
cortada por esa barra en la primera pantalla. No se puede reproducir en un
navegador de escritorio, donde esos márgenes valen 0.

No bastó: siguió cortándose. Ahora además el alto de `#wrap` sale de
`visualViewport.height` (`fijaAlto()`, variable `--alto`), que es lo que se ve de
verdad, y **sin imagen elegida el visor cede un 5 % del alto** (`#wrap.sinf`,
relleno bajo el panel), de margen bajo la nota. Se probó dejarlo en un 38 % fijo
y sobraba media pantalla: el usuario pidió «un 5-10 %», y luego concretó el 5 %. Al elegir fuente vuelve
a ocupar lo que sobra.

**La cabecera dice «Verificación Alturas»**, sin «de», redacción del usuario, y
la lista de Ajustes · Cámaras va sin título: las pestañas ya dicen dónde estás.

**Un editor que se abre fuera de la pantalla parece un botón roto.** El de
configuraciones de ensayo se pinta debajo de la lista, y en el móvil «editar»
parecía no hacer nada: el usuario lo dio por averiado. Ahora la vista baja
hasta el editor (`S._irEditor`, `scrollIntoView` sobre `#edTit`), el título
dice qué se edita y la fila marca «editando». Vale para «Nuevo Perfil de
Ensayos» y para «Crear Perfil de Ensayo» desde Medir. Si añades otro editor que
se abra lejos del botón, haz lo mismo.

**Ajustes tiene una cuarta pestaña, Ayuda** (`ayuda.js`), pedida por el
usuario en lugar de dar un teléfono de contacto. Abre la guía (`guia.pdf`, con
`VIS_V` pegado para no servir una vieja) y monta una incidencia: el mensaje del
usuario, la imagen del visor y capturas de la galería, y un bloque de datos
que la aplicación sabe sola —versión, modelo si `userAgentData` lo da,
navegador, sensores y su lectura, último error de cámara, cámaras y sus
calibraciones—, visible antes de enviar. **No hay servidor**: una página de
GitHub Pages no manda correos, así que se entrega todo a `navigator.share`
(Gmail, WhatsApp… con adjuntos) y, si el navegador no comparte archivos, a un
`mailto:` con las imágenes descargadas para adjuntarlas a mano. **Nada pasa
por un servicio ajeno**: el usuario no quiere las imágenes de sus clientes
fuera. El destinatario es `window.PM_CONTACTO`, que define Pyromanager; vacío,
el usuario lo elige al compartir. Cada lectura del diagnóstico va protegida:
un fallo ahí no puede impedir mandar el mensaje.

**Un id en el HTML sale una sola vez.** Congelar y Cerrar se pintaban dos
veces en la reducida, en Imagen y otra vez en Cámara, con los mismos `bFre` y
`bCie`: `on()` ata solo al primero, así que el segundo par eran botones muertos
que además ocupaban pantalla. Visto en una captura del usuario.

**Importar nunca borra.** Ante choque de identificador se pregunta, y por
omisión se conserva lo de aquí y lo de fuera entra aparte.

**GitHub Pages sirve el HTML con `cache-control: max-age=600`.** Diez minutos
en los que el navegador usa su copia guardada, y en un móvil no hay recarga
forzada cómoda: un cambio publicado y una pantalla que no cambia son
indistinguibles, y se pierde el tiempo buscando un fallo que no existe. Por eso
las dos páginas enseñan `selloVersion()`, que es `document.lastModified` del
documento que el navegador está usando de verdad, venga de la red o de la
caché: al pie de Ajustes en la reducida y en el bloque técnico de la completa.
**Antes de diagnosticar que un cambio no surte efecto, comprueba esa fecha.**

**En la reducida el pie de Ajustes es para el cliente**: solo «Versión
dd/mm/aaaa · hh:mm», centrada y discreta, sin la explicación del «?v=», que era
para quien desarrolla —en la aplicación instalada ni hay barra de direcciones— y
que sobra desde que la recarga es automática. La fecha se queda porque es lo
que se pregunta por teléfono. La pantalla encendida solo se menciona si falla.
En la completa el sello sigue en el bloque técnico con su explicación.

**Y eso vale para el HTML, no para los `.js`: cada archivo es una entrada de
caché independiente.** El navegador puede quedarse con el **HTML nuevo y un
`.js` viejo**, y entonces la página enseña lo que pide el HTML nuevo con el
comportamiento del archivo viejo. Pasó con el botón naranja de capturar: salía
en su sitio —marcado en el HTML nuevo— y **gris**, porque la regla de color vive
en `pantalla.js` y el navegador aún tenía el de antes. El servidor servía el
naranja; el móvil, no. Se tarda una vuelta entera en descartar que el código
esté mal.

Por eso **las dos páginas piden sus nueve `.js` con la fecha del documento
pegada a la dirección** (`VIS_V`, en la cabecera), igual que ya hacía el
cronómetro con `CRON_V`. Van los diez archivos en bloque: mientras el HTML venga
de la caché su fecha no cambia y se usan los `.js` que traía; cuando el HTML se
renueva, cambia la marca y los arrastra a todos. Va con `document.write` a
propósito, que es lo único que conserva el orden síncrono sin reestructurar el
arranque. `registro.css` no lo necesita: ya se pide con `?v=Date.now()` desde
`registro.js`.

**Consecuencia para las pruebas en jsdom**: las páginas ya **no llevan
`<script src>`**, así que un banco que sustituya esas etiquetas por el código en
línea no encuentra nada, carga una página sin motor y pasa sin probar nada. Hay
que sustituir **el bloque del cargador** —el `<script>` que define `VIS_V`— y
**comprobar que la sustitución ocurre**, como hace `banco.js` con `CRON_V`.

**Y la página se despega sola** (`compruebaVersion()`, en `version.js`). Al
cargar hace una petición a su propia dirección saltándose la caché y compara el
`last-modified` del servidor con `document.lastModified`; si el servidor es más
nuevo, se recarga una vez con un `?v=` distinto, que estrena entrada de caché.
Hacía falta porque un acceso directo de la pantalla de inicio tiene su propio
almacén y puede quedarse clavado en una versión anterior mucho más de diez
minutos, sin forma cómoda de forzarlo desde el móvil. Salvaguardas: una recarga
por sesión como máximo (`sessionStorage`), margen de 2 s para el redondeo, y si
no hay red o algo lanza, se calla. **No lo conviertas en un service worker**
sin hablarlo: sería lo canónico, pero añade un almacén más que mantener y, mal
hecho, deja la aplicación clavada de verdad y sin salida.

**Los registros van en hoja, no en markdown corrido** (`registro.js`,
`registro.css`). El formato sigue el criterio que ya se acordó para el
cronómetro: una hoja, vertical, **todo en tablas**, el texto corrido reducido a
lo que no cabe en una celda, logotipo y referencia del formato arriba, y firmas
abajo. La queja era la de siempre — «se incluye mucha información que no suele
requerirse» — y la respuesta no fue esconderla sino ponerla donde se entiende.

**El presupuesto de incertidumbre es opcional y va al final**, separado por una
línea, con una casilla en los datos de emisión. En el cuerpo solo va la U del
resultado: el presupuesto interesa a quien audita el método, no a quien archiva
el parte.

**Los datos de emisión se editan una vez y se guardan** (`uiEmisionV()`,
`ataEmisionV()`, clave `vpd.emision`): localización, fecha, quién realiza,
quién revisa, referencia del formato, logotipo y observaciones. Nadie quiere
teclear su propio nombre en cada ensayo. Es editor compartido por el mismo
motivo que el del cronómetro.

**Se imprime en ventana propia** (`imprimeDoc()`), no la página: imprimir la
página dependía de `@media print` y, en Chrome para Android, de dónde estuviera
el desplazamiento. Si el navegador bloquea la ventana, se avisa.

El markdown sigue existiendo (`informeEnsayo()`, `informeVerif()`,
`certificadoCalib()`, `listadoEnsayos()`) para pegar en otro sistema, pero ya
no es lo que se ofrece primero.

**Cada registro dice con qué versión se calculó** (`regVersionApp()`, línea bajo
las firmas, «Calculado con la aplicación Verificación de Alturas, versión
dd/mm/aaaa hh:mm»). La aplicación se publica y se recarga sola, así que sin esa
línea una hoja firmada no dice con qué cálculo se hizo y en una auditoría no hay
forma de saberlo ni de repetirlo. Es `document.lastModified`, la misma fecha del
pie de Ajustes, y basta porque con `VIS_V` los `.js` van en bloque con el HTML:
esa fecha identifica también el modelo y el ajuste. Va en `regFirmas()`, que la
llevan los tres registros, y se calcula al montar el HTML, no en la ventana de
impresión. Es el primer paso del control de versiones; los otros dos —copias
congeladas `/vN/` y que el cliente apruebe el paso de una versión a otra— siguen
en Pendiente.

**La grabación se graba limpia y las marcas se ponen después** (`grabacion.js`).
Lo que quiere el usuario es un vídeo que enseñe el funcionamiento con las
referencias, y poder ir al momento de máxima altura y capturarlo. Grabar el
lienzo con las líneas impresas las fijaría antes del disparo —si estaban mal,
el vídeo queda mal para siempre— y no se podría volver a medir sobre él. Se
graba el flujo de la cámara con `MediaRecorder`, que lo codifica el teléfono a
calidad completa, y se reproduce en la pantalla de medir como una fuente de
vídeo más, con las marcas de la página encima.

Cuatro cosas que lo hacen medible y no solo vistoso:
- **La inclinación se graba con el vídeo**: muestras del inclinómetro cada
  0,1 s con su tiempo, y al moverse por el vídeo se interpola y se escribe en
  `phiManual`/`rollManual`, que es lo que `tiltLeido()` devuelve fuera del
  directo. El modelo no sabe que viene de un vídeo. Al congelar un fotograma se
  fija la de ese instante (`S.src.t`) sin esperar al evento del vídeo, que
  puede no haber llegado.
- **Una grabación propia no es un archivo ajeno** (`origen:"grabacion"`, no
  `"archivo"`): se mide con el perfil **de la cámara que grabó**, no con un
  perfil de vídeo. Si esa calibración se sustituyó después, se usa la actual y
  se avisa.
- **Las marcas que había al parar se guardan con la grabación** y vuelven al
  abrirla: son de la misma imagen.
- **Paso de un fotograma** (◀ 1 · 1 ▶, a 1/fps de la cámara o 1/30 s) y
  reproducir/pausa. Están en la página, no en el módulo, porque sirven igual
  para un vídeo de archivo. La duración sale de la grabación cuando el vídeo no
  la declara: el WebM que graba Chrome dice `Infinity`. Por eso se prefiere
  mp4, que además se puede recorrer con precisión.

Se guarda **siempre dentro de la aplicación** (IndexedDB `vpd-grab`), con
almacenamiento persistente pedido: es lo que permite reabrirla y medir. No pasa
por ningún servidor: el usuario no quiere tener acceso a las imágenes de sus
clientes.

**Y tiene su pestaña, Ajustes · Grabación** (`grabUIAjustes()`), que pidió el
usuario porque «no se sabe dónde se guarda la grabación». Dice dónde se
guardan, cuánto ocupan, la calidad (alta/media/baja = 8/4/2 Mbit/s) y la lista
de grabaciones con «Ver y marcar · Guardar en la carpeta · Descargar · Borrar».
La lista vive **solo ahí**: en la pantalla de medir sin fuente queda un botón
«Grabaciones guardadas (n)» que lleva a ella, no una segunda lista. La pestaña
existe solo con el módulo y su permiso; sin ellos Ajustes sigue con tres.

**Carpeta de destino, donde el navegador deja elegirla** (`showDirectoryPicker`).
Chrome para Android lo trae en las versiones recientes —tardó años, y durante un
tiempo solo tenía el sistema de archivos privado—; Safari no lo tiene. Así que
**se detecta, no se supone**: con selector se elige una carpeta, se guarda el
acceso y cada grabación se copia allí al pararla, vídeo y JSON con el mismo
nombre (`ensayo_aaaa-mm-dd_hh-mm-ss`, hora local). Si la carpeta es de Drive o
Dropbox sincronizada, llega sola a la nube del cliente sin pasar por nosotros.
Sin selector se dice y queda «Descargar». El permiso de escritura **solo se
puede pedir dentro de un gesto**, así que se pide al empezar a grabar y en el
botón «Guardar en la carpeta»; al parar ya no habría gesto si la grabación se
cierra sola. Sin permiso, la grabación se queda en la aplicación y se dice.
Borrar la quita de la aplicación y no toca las copias ya hechas.

**Al guardar se pide nombre, siempre con uno sugerido** (`_gPideNombre()`):
al parar la grabación, al «Guardar en la carpeta» y al «Descargar». Lo pidió el
usuario. El sugerido es `ensayo_aaaa-mm-dd_hh-mm-ss`; lo escrito se limpia a
letras, cifras, espacios y `. _ -`. **Cancelar no anula el guardado**: se queda
el sugerido, porque la grabación ya está hecha. En la carpeta no se pisa un
archivo existente sin preguntar.

**Cómo van unidos el vídeo y sus datos.** Dentro de la aplicación, en el mismo
registro. Fuera, en dos archivos con el mismo nombre, `X.mp4` y `X.json`:
meter los datos dentro del mp4 lo haría ilegible para otros reproductores o
exigiría reescribir el contenedor. **El nombre es solo la pista; lo que los ata
es la huella SHA-256 del vídeo** (`sha256`, `bytes`) escrita en el JSON. El
usuario preguntó cómo quedaba vinculado y cómo se recuperaba al abrir desde una
carpeta, y la respuesta honrada era que no se recuperaba: el botón «Vídeo» de
Medir lo abre como vídeo ajeno, sin inclinaciones ni calibración. Ahora:

- **Ajustes · Grabación · «Abrir una grabación guardada fuera»**: se eligen el
  vídeo y su `.json` juntos (`grabImporta()`), o, si hay carpeta, «Ver la
  carpeta» lista los vídeos con su `.json` al lado y se abren con un toque
  (`grabListaCarpeta()`, `grabAbreDeCarpeta()`). Con uno solo se dice qué falta.
- **Se comprueba la huella**: si no coincide, aviso en rojo en la pantalla de
  medir —«estos datos NO son de este vídeo»—, que no bloquea pero no se calla.
- **El JSON lleva una copia de la calibración** (`perfilDatos`). Al abrir se
  usa, por orden, la misma calibración si sigue en el móvil; la actual de esa
  cámara si se recalibró (con aviso); y si la cámara no es de este móvil, la
  copia, que se **añade como cámara ajena** para que se vea y se pueda borrar.
  Sin eso, en otro móvil la grabación no se podría medir.
- El acceso «Grabaciones» de la pantalla de medir sale siempre, aunque no haya
  ninguna dentro, porque desde ahí también se abren las de fuera.

**Las capturas se guardan igual que las grabaciones** (diciembre de 2026, pedido
por el usuario para medir en el ordenador una captura con su inclinación). Tras
«Capturar Instantánea», «Guardar captura» (`grabCapturaGuarda()`) guarda el
fotograma en JPEG a resolución completa con un registro de la misma forma que el
de un vídeo —`clase:"captura"`, una sola muestra de inclinación en t = 0, cámara,
copia de la calibración, distancia y modo, marcas y huella—, en el mismo almacén
y con la misma salida a carpeta o descarga (`captura_….jpg` y `.json`). Se abre
en otro equipo por el mismo «Elegir archivo y su .json», y la inclinación que
entra en el modelo es la de la toma. Comprobado en Chrome headless: captura con
4,00° / 1,20°, abierta en un perfil vacío, da la misma altura a la milésima
(68,560 m) y la huella detecta una imagen alterada. **Por qué así y no con una
foto de la app de cámara**: la captura sale del mismo directo que se calibró, así
que el encuadre es el de la calibración; una foto de la app de cámara puede tener
otro campo de visión, y por eso una calibración en vivo no se ofrece para fotos.
Guardar otra vez la misma captura actualiza su registro, no la duplica. La
pestaña pasó a llamarse **Capturas** (por dentro sigue `S.sub="grabacion"`). Al
abrir una grabación o captura se repone también **la distancia y su modo** de la
toma —antes no se hacía y un vídeo medido en otro equipo usaba la distancia que
hubiera allí—, y el bloque de elegir cámara no se pinta: la cámara viene con ella.
`congela()` sella `S.src.fecha` y `S.src.cam` para eso; sin el módulo no se leen.

**La barra de posición sigue a la reproducción** (`posVideo()`, en el bucle de
dibujo), con un reloj «0:03,27 / 0:12,40». Antes solo se movía al parar y no se
sabía en qué instante se estaba: lo vio el usuario en Android. Se escribe en el
elemento sin repintar, y no mientras el dedo arrastra (`S._arrastraV`). Si
`cierraCamara()` llega con la grabación en marcha, primero la para
(`grabParaSiGraba()`): con la pista parada antes, el último trozo se pierde.

`cargaVideo()` pasa ahora por `abreVideoURL(url, extra, luego)`, que es lo que
usa también el módulo: una sola forma de poner un vídeo en el lienzo.

Comprobado en jsdom (`/tmp/tv/grab.js`, con `MediaRecorder` simulado y
`fake-indexeddb`): permisos en sus cinco casos, grabar, guardar, reabrir con
perfil y marcas, inclinación por instante, medida sobre el vídeo, paso de
fotograma, congelar, cerrar grabando, lista y borrar; y que un vídeo de archivo
sigue entrando con su perfil de vídeo, con módulo y sin él. **Sin probar en un
aparato real**: ni el formato que elige cada navegador, ni la precisión al
recorrer el vídeo, ni iPhone.

**No se llama certificado, se llama registro** (`registroCalibHtml()`). Un
certificado lo emite un laboratorio acreditado; esto lo emite quien calibra su
propio equipo. Llamarlo certificado invita a archivarlo como si acreditara
trazabilidad al patrón nacional.

**Condiciones y valores obtenidos son dos tablas, no una.** Las condiciones
—distancia, altura de la lente, lecturas del inclinómetro al capturar, número
de marcas— las fija quien calibra. Los valores obtenidos salen del ajuste. **δ
y δρ están en medio**: se obtienen, pero por diferencia contra una condición,
así que se dan con la cadena entera a la vista, `lectura → ajuste = diferencia`,
y no sueltos, que es como parecían un parámetro tecleado. Lo señaló el usuario
y tenía razón en la distinción.

**Cada constante va con una columna de qué es.** Un registro cuyo lector no
sabe qué significa «fRel» o «rms» no documenta nada.

**El aparato se identifica, no solo el objetivo.** Una cámara es un objetivo
*de* un móvil; sin marca, modelo y número de serie el registro no apunta a
ningún equipo. Va en los tres registros.

**La fecha de la calibración se propone y se puede corregir**, sin hora: la del
ajuste guardado es la del día en que se pulsó el botón, que no siempre es la que
documenta el registro.

**Verificar es un procedimiento, y la pantalla lo conduce** (`uiVerif()`,
`uiVerifPlegado()`, `ataVerif()`, en `verif.js`). El cálculo y el registro
estaban desde antes, pero para usarlos había que saberse el método de memoria:
la casilla de altura real existía como diagnóstico de escala y nada decía que
rellenándola cuatro veces, una por tramo, salía un registro de verificación.
Ahora el panel da el plan —los cuatro tramos traducidos a metros para la
distancia actual, con qué marca cubre cada uno—, los errores contra el error
máximo admisible, el estado del equipo, el veredicto y el botón del registro.
Es el mismo criterio del registro porque **llama a `verificacion()`**: un panel
con el suyo propio daría en pantalla un veredicto distinto del que se firma.
Emite los dos vocabularios de estilo (`VCL_*`) por lo de siempre, y evita
`res`/`kv`, que solo existen en la completa.

**Se verifica un perfil, y desde su propia fila se lanza.** Lo preguntó el
usuario y la respuesta es que sí y que no: lo que se somete a prueba es el
conjunto que va a medir —un objetivo de un aparato con un perfil aplicado—,
pero el perfil es la pieza que lleva las constantes. Así que la verificación se
lanza desde donde se elige el perfil: en la reducida, la acción «verificar» de
su fila en Ajustes·Cámaras; en la completa, el botón «Verificar este perfil»
junto al selector de Ajustes. Y desde el final del asistente de alta, que la
ofrece sin obligar. **En la completa no va en la lista de Calibrar**,
aunque sea donde están los perfiles: esa pantalla hace `return` en cuanto hay
cámara en vivo, y una verificación con el móvil en la mano es precisamente lo
que no lo tendría a la vista. El botón aplica el perfil, lleva a la pantalla
donde está la fuente y deja el panel abierto (`S.verifAbre`). Y el panel
empieza con una línea de identificación —perfil · objetivo · aparato— que no es
un apartado: el procedimiento sigue empezando por la distancia.

**Verificar es una pantalla, no un panel sobre la de medir.** El usuario entró
a verificar y se encontró, en mitad del guion, el selector de configuración de
ensayo: «no parece una ventana de verificación, sino una ventana modificada de
la de medición». Tenía razón. Con `S.verifAbre` puesto, las dos páginas cortan
después del bloque de fuente y pintan **solo** la imagen y el guion: ni
configuración de ensayo, ni tabla de marcas genérica, ni bloque de informe, ni
markdown. Ahí no se ensaya nada. Y el selector de cámara de la página también
desaparece, porque el objetivo lo elige el perfil en el paso 1 y dos controles
para una decisión confunden. Hay botón de **salir de la verificación**, que no
borra ninguna medida.

**El perfil y su objetivo no se separan nunca** (`verifEntra()`,
`verifCamDe()`). Faltaba esto y daba un fallo desconcertante: se entraba a
verificar con el perfil puesto pero con la cámara que hubiera, y al abrirla
`abreDirecto()` reponía el perfil de ESA cámara. El usuario lo vio así: «al
seleccionar un perfil determinado abre la cámara en otro perfil». Ahora
`verifEntra()` aplica también `p.camaraId`, el paso 1 lleva su propio botón de
**abrir el objetivo de este perfil** —no «abrir la cámara», que es lo que
reponía el perfil equivocado—, el selector de perfil abre el objetivo al
cambiar, y si la lente abierta no es la del perfil se dice en rojo antes de que
se marque nada. Los avisos de `S.camDistinta` y `S.liveErr` también salen aquí,
porque durante la verificación el bloque que los enseñaba no se pinta.

**Cuántos tramos hay que cubrir lo escribe quien verifica** (`tramosMin`, tres
por omisión). El reparto en cuatro tramos existe para que un error de escala no
pase inadvertido, y para eso lo que importa es el margen entre la altura más
baja y la más alta, no que estén las cuatro casillas marcadas. Exigir el de
100–140 % obliga a tener una referencia **por encima de la distancia de
observación**, y no siempre la hay: lo dijo el usuario, «en algunas ocasiones no
es posible medir en el tramo más alto». Con tres de cuatro quedan 20–100 %, una
relación de 5:1 entre la más baja y la más alta, de sobra para que una escala
equivocada salte. **Los que falten se nombran igualmente**, en pantalla y en el
registro, aunque el veredicto sea APTO: la verificación alcanza solo al
intervalo de alturas comprobado, y eso es una limitación del ensayo, no un
detalle que se pueda callar.

**Los cinco puntos se preparan, no se añaden a mano** (`VERIF_LABS`,
`verifPrepara()`, `verifEntra()`). Verificar no es medir: no se marca lo que
haya salido, se marcan cuatro referencias concretas, una por tramo, más el
origen. Con la tabla de marcas genérica —«+ punto», etiquetas libres— el
operador tenía que saberse cuántas y de qué tramo. Ahora al entrar quedan
puestas las cuatro, etiquetadas «Tramo 1 (20–50 %)»… y cada fila lleva su
botón de selección, su casilla de altura real y su altura medida. El origen se
conserva siempre —es el mismo pie de la vertical— y los cuatro puntos se
reaprovechan si ya existen con la misma etiqueta, así que entrar y salir no
borra lo hecho. Si había marcas de un ensayo, **se pregunta antes de
sustituirlas**.

**Capturar es parte del procedimiento, y el botón vive en el guion**
(`vfCap`, paso 1). Al esconder el bloque de imagen durante la verificación se
fue con él el botón de capturar de la página, y el usuario lo echó en falta:
«no localizo el botón de hacer una captura». Sin él hay que marcar los cinco
puntos sobre el directo, y entre marca y marca el móvil se mueve, así que cada
punto queda referido a una geometría distinta y la verificación no vale.
Capturar guarda además las inclinaciones de la toma, que son las que entran en
la columna «medida». El botón llama a **`congela()`, la misma función de la
página**, no una copia — como `alta.js` con el ajuste. Y la completa esconde su
propio «Congelar fotograma» mientras se verifica: dos controles para la misma
acción confunden, igual que pasaba con el selector de cámara.

**El marcado sigue siendo el de la página** (`S.sel`, `fijaAqui()`,
`dentro()`), no una copia: un panel que fijara marcas por su cuenta sería una
segunda forma de marcar que podría acabar poniéndolas en otro sitio que el
botón de medir. Lo mismo que hace `alta.js` con el ajuste.

**La altura real se escribe en centímetros y se guarda en metros**, que es la
unidad del modelo. La fila avisa cuando la altura escrita cae fuera del tramo
de esa fila: no la rechaza —puede ser lo que hay— pero deja de cubrirlo.

**`verifFilaDe()` está fuera de `verificacion()`** porque la pantalla necesita
la comparación punto a punto, para enseñar el error en cuanto se fija uno, sin
esperar a tener los cuatro. Dos copias de esa aritmética acabarían discrepando
en el redondeo.

**El perfil del cálculo describe la imagen en pantalla, o no hay perfil**
(`perfilParaFuente()`, en las dos páginas). Hay dos punteros —qué lente se abre,
`S.camaraId`, y qué constantes usa el modelo, `S.perfilId`— y se mantenían a la
par con parches sueltos. El usuario preguntó si podía haber «rupturas de
selección de cámara o perfiles», y las había, tres, comprobadas en jsdom:

- abrir una cámara **sin calibrar** dejaba puesto el perfil de la anterior:
  gran angular en pantalla, constantes de la principal en el cálculo;
- cargar una foto **sin ningún perfil de foto** dejaba el perfil en vivo;
- verificar el **segundo** de dos perfiles de foto y cargar la foto cambiaba
  en silencio al **primero**, y la hoja firmada habría llevado las constantes
  de otra cámara.

La regla es una y vive en una función: en vivo, el perfil es el de la lente
abierta o ninguno; con archivo, se respeta el elegido si vale para ese uso, se
toma el único si solo hay uno, y **con varios no se adivina**: el selector
abre con «— elige con qué cámara se tomó —». Sin perfil `geom()` devuelve
null y no se mide. Doce casos (seis por página) comprobados.

La completa daba por hecho en `uiMedida()` que siempre había perfil —y como el
puntero nunca se vaciaba, nunca falló—. Ahora corta después del bloque de
fuente si no lo hay: el bloque de fuente ya dice por qué falta y deja cambiar
de cámara. **Si añades algo que lea `perfil().x` sin comprobar, piensa en ese
caso**: ahora sí ocurre.

**Al medir se elige un perfil de cámara, no una cámara.** Lo dijo el usuario y
es exacto: una cámara sin calibrar no mide, y lo que fija el resultado son las
constantes del perfil. El selector de la pantalla de medir se llama **«Perfil
de cámara»** en las dos páginas. Sigue listando cámaras, porque hay que elegir
qué objetivo se abre y cada uno lleva el suyo, y marca «sin calibrar» el que no
lo tenga. **En las pantallas de gestionar o calibrar cámaras se sigue llamando
«Cámara»**: allí se elige el aparato, no su calibración. Y la opción no repite
el nombre del perfil al lado del de la cámara: en la práctica se llaman igual,
que es la misma razón por la que en el registro se fundieron en una fila.

**El orden de la pantalla es el orden del trabajo, y lo fijó el usuario.**
Cinco apartados numerados, y no se reordenan sin hablarlo:

1. **Perfil que se verifica, y no se elige aquí.** Lo que se somete a prueba
   es el conjunto que va a medir —un objetivo de un aparato con un perfil
   aplicado—, pero el perfil es la pieza que lleva las constantes. **Sale como
   dato fijo, sin selector**: lo pidió el usuario después de pelearse con él, y
   va más allá de la comodidad. Cambiar de perfil aquí obliga a cambiar de
   objetivo, cerrar el flujo y reabrir otro, y cada uno de esos pasos puede
   fallar —lente ocupada, permiso, identificador caducado— en mitad de una
   verificación a medias. El perfil se elige una vez, en su lista; para
   verificar otro se sale y se entra desde su fila. El único control que toca
   la cámara es el botón de **abrir el objetivo de este perfil**.
2. **Distancia de observación**, a la superficie de referencia, **en oblicua o
   en horizontal igual que para medir**. En oblicuo la horizontal se deduce de
   la marca de origen y es ella la que manda sobre los tramos, no la oblicua
   escrita; se dice en pantalla. Los controles escriben `S.med.d` y
   `S.med.dModo`, los mismos que la pantalla de medir: **no hay una distancia
   propia de la verificación**, que serían dos y acabarías verificando a una y
   midiendo a otra. Los identificadores sí son propios (`vfD`, `vfDM`), porque
   un id repetido en la página solo ata el primero.
3. **Equipo patrón, opcional**: con qué se midieron las alturas reales. Está
   aquí y no en el editor de criterio porque es donde se usa; el criterio es
   otra cosa y se fija una vez por cliente.
4. **Puntos de la verificación**: el origen y los cuatro tramos, cada uno con
   su botón de selección, su altura real y su altura medida, error, U y
   resultado. La columna «medida» la obtiene el equipo con las constantes del
   perfil y las inclinaciones de la toma, con la cadena `lectura → eje` a la
   vista; si una inclinación no se midió, ahí se lee «0,00° (supuesto, sin
   medir)», el mismo criterio del informe de ensayo.
5. **Estado y resultado de la verificación**, con el botón del registro.

**Real y medida van en metros, en la pantalla y en el registro.** Estuvieron en
centímetros en la pantalla una temporada —contra una vertical cercana el
centímetro es la unidad del patrón—, pero eso dejaba la pantalla y la hoja
firmada dando las mismas medidas en unidades distintas, y contra un edificio a
40 m salían cifras de cinco dígitos. Dos decimales en los dos sitios. `q.hReal`
siempre estuvo guardado en metros, así que el cambio no tocó ningún dato: lo que
desapareció fue la conversión al escribir y al pintar.

**Va junto a las marcas, no en Ajustes**, porque es ahí donde se escriben las
alturas reales y donde hace falta ver si queda un tramo sin cubrir. Plegado
mientras no haya ninguna altura conocida —cerrado lleva el veredicto en el
resumen— para no estorbar a quien viene a medir un ensayo.

**Dónde ponerse es una ayuda previa, no el punto de partida**
(`verifDistSugerida()`, plegada dentro del apartado 1). Los tramos van del 20 %
al 140 % de la distancia, así que antes de salir lo que decide dónde plantarse
es la altura conocida más alta que uno tenga a mano: un edificio, un mástil,
una grúa. Se lleva esa altura al 120 % de la distancia —dentro del último
tramo, no en su borde— y sale d = hMax/1,20. Entonces el primer tramo empieza
en hMax/6, y eso **se dice antes de que el operador se desplace**: si no tiene
nada por debajo de la sexta parte de la referencia más alta, el primer tramo se
va a quedar sin cubrir y la verificación saldrá no concluyente después del
viaje. Pero el dato que se registra es la distancia a la que uno se ha puesto y
ha medido, no la que sugiere este cálculo.

**Los títulos de apartado del panel van con estilo en línea**, no con `<h3>` ni
`<h2>`: la completa estiliza `h3`, la reducida `h2` y ninguna de las dos `h4`.
Un vocabulario disjunto más, como `nota`/`note`.

**El criterio de verificación lo escribe quien verifica** (`verifCfg()`,
`uiCriterioV()`). El 4 % sale de dividir entre cinco el ±20 % de categoría T,
pero un cliente que solo hace F4 tiene ±30 % y su criterio es 30/5 = 6 %:
exigirle un 4 % sería pedirle más de lo que su propio control necesita. Se
escriben la tolerancia de referencia y el divisor, y los dos constan en el
registro. **Y se escribe a qué tolerancia se refiere** (`tolRefNom`: «F4»,
«cat. T»), porque «± 30 % ÷ 5» a secas obliga al lector a adivinar de dónde
sale el 30 %. Con el nombre en la celda —«tolerancia máxima F4 (30 %) ÷ 5»— la
procedencia se lee ahí y sobra el párrafo que la explicaba debajo.

**O se escribe directamente, como criterio particular** (`modoEma`, `emaDir`,
`critNom`; diciembre de 2026, pedido del usuario). Un 2 % acordado con el
cliente no sale de ninguna tolerancia, y escribirlo como «2 % ÷ 1» lo imprimía
como si saliera. El editor pregunta «Cómo se fija»: a partir de la tolerancia
(lo de siempre, y lo que vale por omisión) o criterio particular, con el error
máximo admisible y, opcional, su origen («acordado con el cliente»). La
procedencia se imprime con **`verifProcedencia()`**, una sola redacción para la
hoja, el markdown y la pantalla: «criterio particular: …» o «tolerancia máxima
F4 (30 %) ÷ 5». Un criterio particular vacío o no válido cae al de tolerancia y
se dice en el editor. Comprobado en las dos páginas.

**El criterio se edita también en la pantalla de verificar** (apartado 5,
plegado, con el error máximo admisible en el resumen). Antes solo estaba al pie
de la de medir, dentro del informe, que exige imagen y origen: para cambiar el
4 % había que salir de la verificación y adivinarlo. Es el mismo `uiCriterioV()`;
con la verificación abierta el informe no se pinta, así que los ids no se
repiten. `S._cvAbre` lo mantiene abierto al repintar tras cada cambio.

**La verificación de un equipo se juzga por el error, no por la incertidumbre.**
Lo fijó el usuario: el criterio de verificación es sobre el error cometido en
la medida, |error| ≤ error máximo admisible, y la U de la medida no entra. El
margen para lo que el instrumento no sabe ya va dentro del límite, que es la
tolerancia dividida entre cinco. Hubo un selector «Cómo se aplica» con «el
error más su U debe caber en el límite» por omisión, y daba NO CONCLUYENTE a
puntos como +0,86 % con U de 3,67 % sobre ±4 %: el usuario lo vio en campo.
**Se quitó el selector y `verifCfg()` fuerza `regla:"simple"` encima de lo
guardado**, porque `ataCriterioV()` guarda la configuración entera al tocar
cualquier campo y el valor viejo quedó escrito en los móviles. La U no se
imprime en la pantalla ni en el registro de verificación, y la fila «Cómo se
aplica» del registro dice «su error no debe superar el error máximo
admisible». **No confundir con el veredicto de conformidad del ensayo**, que
juzga el artículo y no el equipo: ese sigue comparando el intervalo medido ± U
con el admisible.

**La periodicidad del plan se deja vacía a propósito.** Ninguna norma dice cada
cuánto se verifica una cámara: lo fija el plan de calibraciones de cada
empresa. Vacía, la antigüedad se informa y no se juzga, igual que el margen
exigido del cronómetro. Los doce meses que había puestos eran un criterio
inventado con aspecto de requisito.

**«No comprobable» no es «correcto», pero tampoco se imprime.** El zoom y la
lente abierta solo se leen de la cámara en vivo: midiendo desde una foto no hay
nada que comparar, y marcar la casilla ahí sería dar por comprobado lo que no
se comprobó. Siguen devolviendo `ok:null` y no cuentan como fallo, pero el
registro **las omite**: una fila cuyo resultado es «no comprobable» no dice
nada y hay que leerla entera para averiguarlo. Por eso «Antigüedad de la
calibración» desaparece de la hoja mientras el plan no fije periodicidad, y
reaparece sola en cuanto se fije — la fecha de la calibración ya consta arriba.

**Cada comprobación de estado lleva su criterio al lado.** Tres columnas: qué
se comprueba, qué se le exige, qué salió (Apto / No apto). Una casilla marcada
junto a «Mismo campo de visión» no se entiende, y el usuario lo dijo así: no
sabía qué significaba ni cómo se comprobaba. El nombre que tiene la variable
por dentro (`fotograma`, `antiguedad`) nunca es el título de la fila, y en los
títulos no se usa vocabulario de óptica: «Proporción de la imagen», no «campo
de visión»; «Aumento (zoom)», no «zoom»; «Resolución de imagen», no
«fotograma».

**«Cámara» y «perfil óptico» eran la misma cosa dicha dos veces.** En la
práctica el perfil se llama como el objetivo, así que la identificación tenía
dos filas indistinguibles. El perfil no es otra pieza del equipo: es la
calibración de ese objetivo, y va en una fila —«Calibración aplicada»— con su
fecha al lado. Lo que identifica al equipo es el aparato, su nº de serie y el
objetivo.

**El patrón se identifica, y no es siempre un flexómetro.** Se escribe en el
paso 2 de la pantalla de verificar, y es **opcional**: si se deja en blanco, el
registro lo da sin identificar en vez de impedir la emisión. En el registro,
equipo e identificación van **dentro del apartado de registros y cálculos**,
encabezando la tabla de medidas, que es donde se usa. Puede ser
cinta, medidor láser o lo que use cada uno. **No se pide la referencia de su
calibración**: para una verificación interna, exigirla era inventarse un
requisito. Al pie de la tabla queda lo que sí es condición —su incertidumbre
por debajo del 1 % de la medida— y de dónde sale la U de la medida, que es la
del propio equipo de alturas y no la del patrón: el usuario preguntó justamente
eso y la hoja no lo decía en ninguna parte.

**No tomes `crono.css` ni `crono.js` para esto.** Lo que se comparte entre los
dos mundos es la forma de entender un registro, no el archivo: aquí se imprimen
alturas, con otras columnas y otro criterio.

## Cómo se trabaja aquí

- **Comprueba antes de dar algo por bueno**: con los números, con una escena
  sintética, o cargando la página en jsdom y ejecutando sus funciones. Varias
  de las decisiones de arriba salieron de que la comprobación contradijo lo
  que parecía evidente. Si algo no se puede comprobar, dilo.
  Para el cronómetro hay banco fijo: `npm install jsdom` y `node banco.js`.
  Si tocas `crono.js`, pásalo antes de publicar.
- **No borres archivos sin preguntar.**
- Distingue lo que la norma exige, lo que es práctica aceptada y lo que es
  recomendación propia. No presentes lo segundo o lo tercero como obligación.
- No inventes artículos, apartados ni referencias normativas.
- Interfaz: lo justo en pantalla. La información que justifica el método,
  accesible pero aparte, para quien tenga que auditarla.
- Mensajes de commit en español, explicando **por qué**, no solo qué.

## Normas de referencia que se citan en la app

EN 16261-2 y -3 para tolerancias y método de medida, EN 15947 para F1–F3.
Están citadas como **preajustes a confirmar contra la edición aplicable**, no
como cita normativa. Mantén esa prudencia.

**El término fijo y el proporcional se combinan como diga el equipo**, no
siempre sumándose (`emaDe()`, `D.mpeOp` y `t.op`). Con 0,1 s y 2 %, a 1 min el
error máximo sale 1,300 s sumando, 1,200 s con «el mayor de los dos» y 0,100 s
con «el menor», que es usar el fijo como tope. Las tres redacciones existen en
especificaciones reales y no son equivalentes: la elige quien verifica, leyendo
la del aparato, y queda escrita en el registro. Por omisión se suma, que es
como venía. Si uno de los dos términos vale 0 manda el otro: un criterio de 0 s
no es un criterio, es un equipo que no puede pasar.

**El CSS y el motor se piden con la fecha del documento pegada a la dirección**
(`CRON_V` en la cabecera de las dos páginas del cronómetro). GitHub Pages sirve
todo con `max-age=600`, y sin esto el navegador puede quedarse con el **HTML
nuevo y el CSS viejo**: la página sale descolocada y parece un fallo de diseño
recién introducido. Pasó con la rejilla del equipo, y cuesta una vuelta entera
averiguar que no hay nada roto. Con la marca, los tres archivos van en bloque:
mientras el HTML venga de la caché su fecha no cambia y se usan el CSS y el JS
que traía; cuando el HTML se renueva, cambia la marca y arrastra a los otros
dos. Va con `document.write` a propósito, que es lo único que conserva el orden
síncrono sin reestructurar el arranque de las páginas. `banco.js` sustituye esa
línea por el motor en crudo y **comprueba que la sustitución ocurre**: si
cambias la forma de esa línea, el banco falla y te manda aquí.

**Una fuente nueva se mide antes de adoptarse, y entretanto no toca nada**
(`ensayo:true` en `FUENTES`). Una fuente marcada así se sondea y se enseña en el
bloque técnico con su desvío contra el acuerdo de las demás, pero no entra en
`buenos` —así que nunca se adopta—, ni en `servidoresTxt()` —así que no consta
en el registro— ni en `dispersion()` —así que no ensancha la cifra que sí se
imprime—. Sin esa marca, una fuente se cuela por la puerta de atrás: `sondeoMulti`
elige la de **menor u declarada**, y una lectura directa declara poca u por
construcción.

Hoy la lleva `time.akamai.com (cuerpo)`. Es la misma fuente que la primera, pero
leyendo el cuerpo de `?iso&ms`, que trae milésimas, en vez de la cabecera `Date`,
que solo da el segundo entero y obliga a sondear el cambio de segundo con hasta
90 peticiones. Comprobado el 15/12/2026 desde `pyroadvice.github.io` que el
cuerpo es legible por CORS y que sus segundos coinciden con los de la cabecera.
Solo el servicio de Akamai admite `iso` y `ms`: probados quince parámetros, los
demás se ignoran y devuelve segundos Unix.

**Las cuatro primeras muestras dicen que todavía no se adopte.** Desvío contra la
mediana de las otras tres fuentes: −15, +15, +31 y +16 ms, con u declarada de ±6,
±10, ±47 y ±12 ms. En tres de las cuatro el desvío **supera la u que declara**,
que es justo el defecto de timeapi.io, más pequeño. La causa probable es que
`u = rtt/2` supone que la ida y la vuelta duran lo mismo. Pero la dispersión de
las propias fuentes de referencia andaba por ±20 ms, así que cuatro muestras **no
separan** «la lectura directa va sesgada 15 ms» de «el acuerdo se mueve eso
mismo». Por eso está en la aplicación: para acumular muestras con el uso normal.
Si el desvío se mantiene por encima de la u declarada, la salida no es
descartarla sino ponerle a la lectura directa un suelo de u que cubra la
asimetría; eso es decisión de método y necesita más muestras.

**Sin margen exigido no se da por bueno el margen.** `D.tur` vacío valía 0 al
comparar, así que cualquier margen salía con ✓ en la completa y la reducida
escribía «por encima de las — exigidas». Ahora, si no hay exigencia, se da la
cifra y se calla el juicio.

**El registro sigue el formato que el cliente ya usa**, no el que salía de la
aplicación. Partido del PR03.IV02.F01 de Alborán, revisado con el usuario en
seis vueltas sobre un Word antes de tocar código. Una hoja por verificación,
en vertical: identificación, registros y cálculos, criterio, verificación de
estado, observaciones y firmas. Lo que antes eran secciones fijas —referencia
horaria, presupuesto de incertidumbre, alcance y limitaciones— se ha integrado
o es opcional: **se incluye mucha información que no suele requerirse** era la
queja, y la respuesta no fue esconderla sino ponerla donde se entiende.

Decisiones del registro que no conviene deshacer:
- **La lectura se escribe como la enseña el display**, con los segundos debajo
  entre paréntesis. Los segundos no sobran: la desviación y el error máximo
  están en segundos, así que sin ellos la fila no se puede comprobar a mano.
- **Las horas van sin fecha.** La fecha va una vez, en la cabecera, y es
  editable: por omisión la del tiempo inicial, que es la del ensayo y no la
  del día en que alguien abra el registro.
- **La fotografía del display va dentro de la tabla**, en la celda de la
  lectura, no en un anexo. Un anexo obliga a ir y volver para comprobar una
  cifra. Y va **recortada al recuadro de encuadre** (`recortaGuia()`, clave
  `…#rec`): una foto del taller entera no acredita una lectura, porque el
  display sale tan pequeño que no se lee. El fotograma completo se sigue
  guardando aparte, porque es lo que permite reintentar la lectura sobre toda
  la imagen cuando lo encuadrado no sale, y es lo que abre la lupa.
- **La procedencia de la lectura es una línea, no una columna**: solo aparece
  cuando alguna la propuso el lector automático, y nombra cuáles. La decisión
  de que eso conste sigue en pie; lo que cambió es el sitio.
- **La justificación del método va en la nota de incertidumbre**, no en el
  cuerpo: en el cuerpo ocupaba tres líneas y es donde explica de dónde salen
  las contribuciones. En el cuerpo queda `metodoCorto()`, el nombre.
- **No se imprime «Página 1 de 1».** El registro cabe en una hoja sin la nota
  de incertidumbre, pero con ella o con muchos puntos no, y un recuento falso
  es peor que ninguno.
- **Los servidores que no responden no se nombran.** Al pie de la tabla 1 van
  los que respondieron, con cómo se leyeron y su incertidumbre.

**El registro se imprime en ventana propia** (`imprimeRegistro()`). Imprimir la
página entera dependía de `@media print` y, en Chrome para Android, de dónde
estuviera el desplazamiento: salía la parte visible en vez del registro. La
ventana se arma con la misma estructura que espera `crono.css` —wrap › docBox ›
doc— y con las mismas hojas de estilo de la página, marca de versión incluida.
Si el navegador la bloquea, se imprime la página como antes.

**Lo que solo hace falta para emitir va en «Emisión informe»**, plegado, al pie
de la pantalla de verificar: localización, fecha, quién realiza y quién revisa
con sus fechas, referencia del formato, logotipo, observaciones y las dos
casillas de inclusión. Editor compartido (`uiEmision()`/`ataEmision()`) por el
mismo motivo que el del criterio: con dos editores distintos se emitirían
registros distintos del mismo ensayo. El orden de la pantalla sigue al del
trabajo: primero se mide, después se emite.

**La lectura del display se propone, no se adopta** (`leeDisplay()`, al final
de `crono.js`). Tras la foto la aplicación lee los siete segmentos del recorte
encuadrado y escribe la cifra en la casilla, pero el punto sigue sin lectura
hasta que el operador la acepta o escribe la suya: `p.cron` no se toca, así que
una propuesta sin confirmar no entra en `resultados()` ni en el registro. Cada
punto guarda en `p.lectura` si fue aceptada, corregida o tecleada, y eso sale
en el registro: quien lo audite tiene que poder ver qué cifras las puso una
persona y qué cifras venían propuestas.

**Hay dos lectores, y se prueban en ese orden.** `leeDisplay()` lee siete
segmentos, que es lo que lleva un cronómetro de mano; `leeTexto()` lee
tipografías normales, que es lo que lleva una app en la pantalla de otro móvil.
No son intercambiables: `_leeDigito7()` muestrea siete zonas fijas por dígito y
una tipografía de palo seco no las enciende, comprobado con una foto real que
devuelve `null` igual que un render en DejaVuSans. `leeTexto()` compara cada
bloque contra plantillas que **dibuja el propio navegador** en varias familias y
pesos, normalizadas en una rejilla 12×18: al normalizar desaparecen tamaño y
grosor de trazo, que es lo que cambia de una fuente a otra, y queda la forma.

Tres cosas de `leeTexto()` que costaron encontrar y no conviene deshacer:
- **Aísla la banda de la lectura** antes de partir en columnas. Las etiquetas
  pequeñas de debajo («hr minuto seg») caen en las mismas columnas y hunden el
  parecido de todos los dígitos: en la foto real, los ceros pasaban de 0,99 a
  0,66 solo por eso.
- **Los dos puntos se deciden por la forma, no por el parecido**
  (`_manchasV()`): ninguna cifra se parte en dos manchas verticales y ellos sí
  siempre. Con plantillas malas, el parecido los daba como «1», que es una
  lectura falsa en mitad de la cifra.
- **La coma se decide por su sitio**: es mucho más baja que un dígito y se
  apoya en la línea base. Por parecido se confundía con un «1» en varias
  tipografías.

Medido sobre 300 escenas de seis tipografías con giro, desenfoque, ruido y
desnivel de luz: 285 correctas, 15 abstenciones, **ninguna equivocada**. Sobre
la foto real lee `00:00:14,24`, y deja de leerla por debajo de unos 264 px de
ancho de recorte; el recorte que le llega son 440. `banco-datos.js` guarda esa
foto y esas plantillas para que el banco lo compruebe de verdad.

Cuando ninguno de los dos puede, se dice en la tarjeta del punto y se ofrece
reintentar sobre la foto ya tomada (`leeDeFoto()`, que prueba lo encuadrado y
luego el fotograma entero); abstenerse en silencio parecía que la función no
hacía nada.

Los umbrales de los dos lectores están puestos del lado de abstenerse, no del
lado de acertar: el de siete segmentos da, sobre 300 escenas sintéticas, 191
correctas, 109 abstenciones y ninguna equivocada. Una propuesta falsa que el operador no cace acaba en el registro;
una abstención solo le obliga a teclear. La confianza que devuelve el lector se
guarda pero no filtra nada, porque medida no separa aciertos de fallos. **Está
sin contrastar contra fotos de cronómetros reales** y así está marcada en
pantalla y en el registro.

## Pendiente

- **Grabación, fases siguientes**: el fotograma congelado de una grabación ya se
  puede guardar como captura con su JSON y su huella; falta la banda de datos
  impresa y enlazarlo al registro; y exportar el vídeo con las marcas impresas. Antes, probar las
  fases 1 y 2 en Android y en un iPhone. Si en clientes la grabación tiene que
  guardarse como evidencia en su registro, el almacenamiento se decide en
  Pyromanager, no aquí.

- **Nuevas magnitudes y el punto único de observación** (propuesto por el
  usuario, diciembre de 2026). Por orden de prioridad:
  1. ~~Nota del punto único de observación~~: hecha (ver «El punto único de
     observación se dice» en las decisiones).
  2. **Amplitud del efecto / distancia radial**, en la página de **alturas**
     (misma imagen, mismo disparo, móvil en vertical): columna «Horizontal» en
     la tabla de marcas —desplazamiento respecto a la vertical del origen, con
     `X = u·z_cam/f`—, amplitud entre dos marcas y líneas verticales de
     referencia a ± R m en el perfil de ensayo. Misma limitación del plano.
  3. **Alcance**, en una **página aparte** («Alcances», con su entrada en el
     portal y su propio manifiesto e icono, fijada en horizontal), decisión del
     usuario: otra pantalla, otro perfil y otro registro. **Comparte
     `modelo.js`, `calib.js` y el almacén `vpd.*`**: una cámara calibrada en
     alturas sale en alcances; no se duplica cálculo. Por resolver: el
     inclinómetro y la calibración en horizontal (se intercambian los ejes;
     convertir la calibración vertical o calibrar también en horizontal), y
     probarlo en el aparato. La cámara, perpendicular a la dirección de
     lanzamiento: el alcance tiene el mismo sesgo de profundidad.
  4. **Dos cámaras**, página de ordenador que abre dos capturas o grabaciones
     con su .json y corrige altura y alcance: cada cámara ve lateralmente lo
     que la otra tiene en profundidad. **No hace falta que estén a 90°**: es
     cruzar dos rayos desde posiciones conocidas. Basta con las dos distancias
     al punto de disparo y **la distancia entre las dos cámaras**, que da el
     ángulo exacto por el teorema del coseno; medir un ángulo en campo es más
     difícil que medir esa distancia. La precisión en profundidad empeora como
     1/sen α: ×1,15 a 60°, ×1,41 a 45°, ×2 a 30°; recomendar 60–120° y avisar
     por debajo de 30°. Falta también sincronizar los dos vídeos (al principio,
     a mano, eligiendo el mismo fotograma) y el procedimiento de campo.

- **Calibración ampliada**: hecha (ver «La calibración se puede ampliar con una
  toma inclinada»). Falta probarla con tomas reales, añadirla a la guía y, con el
  visto bueno del usuario, llevarla a Pyromanager.

- **Poder usar la aplicación en otro idioma**: inglés y español seguro, y
  posiblemente italiano y francés. Lo pidió el usuario y conviene pensarlo
  antes de escribir una línea, porque hoy **todo el texto está incrustado en
  el HTML y en los `.js`**, mezclado con el cálculo, y una traducción a
  posteriori es reescribir las cinco páginas. Cosas que decidir, no solo
  traducir:
  · **El idioma de la interfaz y el del registro no son el mismo.** El
    operador puede trabajar en italiano y tener que entregar la hoja en
    español, o al revés: el registro lo firma alguien y lo archiva una
    empresa, así que su idioma lo decide el encargo, no el móvil.
  · **El separador decimal.** `fmt()` escribe coma, y los campos numéricos ya
    aceptan coma y punto. En inglés la coma decimal se lee mal, y el punto en
    español también: va con el idioma, no es un detalle de formato.
  · **Las unidades no cambian**: metros y grados en todos los idiomas. Nada de
    pies.
  · **Lo que escribe el usuario no se traduce**: nombres de cámara, de perfil,
    de configuración de ensayo, observaciones, quién realiza y quién revisa.
  · **Las referencias normativas tampoco.** EN 16261, EN 15947 y las
    categorías F1–F4 y T se citan igual en cualquier idioma, y traducir un
    título de norma inventa una cita que no existe.
  · Lo barato y lo caro: un diccionario por idioma con los textos sacados a
    claves es trabajo de una vez; mantener cuatro idiomas mientras los textos
    siguen cambiando cada semana es el coste real. Mientras la interfaz siga
    moviéndose tanto, quizá convenga esperar o empezar solo por el registro,
    que es lo que sale de la empresa.

- Contrastar los dos lectores con los aparatos delante. El de tipografías ya
  está medido contra una foto real; el de siete segmentos, solo contra escenas
  sintéticas, y es el que más se va a usar: hacen falta fotos de un cronómetro
  de mano. Hasta entonces la función sigue marcada como en pruebas.
- Validar en campo la calibración rehecha y una medida de contraste con la
  casilla de altura real: si la escala sale 1,00, el arreglo de la cámara en
  vivo queda confirmado.
- Congelar una versión de producción (`/v1/`) separada de la de desarrollo,
  antes de poner esto en manos de un cliente: hoy un informe de enero no se
  puede reproducir si el modelo cambia en marzo.
- Los visores no tienen banco de pruebas. El cronómetro ya sí (`banco.js`);
  `calib.js` lo tiene solo para la calibración ampliada (`banco-calib.js`);
  convendría completarlo y hacer otro para `modelo.js`.
- Resolver `time.akamai.com (cuerpo)`: mirar su desvío en el bloque técnico a lo
  largo de varias sesiones y decidir si se adopta —y Akamai pasa de hasta 90
  peticiones a una—, si se le pone suelo de u, o si se quita. Cuatro muestras no
  bastan.
- Decisión pendiente del cronómetro, de noviembre: en la pestaña del
  dispositivo el margen entre tolerancia e incertidumbre es de ~1,4:1, porque
  allí la referencia de red no se cancela y es toda la incertidumbre. Con
  aceptación simple eso da veredictos tajantes con un riesgo real cerca del
  límite. O referencia mejor, o intervalos más largos, o criterio distinto
  para esa pestaña.
