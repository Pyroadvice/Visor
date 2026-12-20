# Pasar una versión de la reducida a Pyromanager

Pyromanager recibe solo versiones cerradas de la reducida (`basico.html`).
Esta es la lista de lo que se copia y lo que no. `prueba-sin-grabacion.py`
comprueba la lista y que la página funciona sin la grabación.

## Se copian (16 archivos)

| Archivo | Qué es |
|---|---|
| `basico.html` | La página |
| `registro.css` | Estilos de los registros impresos |
| `app-basico.webmanifest` | Manifiesto para instalarla en la pantalla de inicio |
| `icon/visor-192.png`, `icon/visor-512.png` | Iconos del manifiesto |
| `modelo.js` | Modelo de medida |
| `calib.js` | Ajuste de calibración |
| `ensayos.js` | Perfiles de ensayo |
| `datos.js` | Exportar e importar |
| `version.js` | Sello de versión y recarga automática |
| `pantalla.js` | Pantalla completa y pantalla encendida |
| `alta.js` | Asistente de alta de cámara |
| `verif.js` | Verificación |
| `registro.js` | Registros impresos |
| `ayuda.js` | Pestaña Ayuda: guía e incidencias |
| `guia.pdf` | Guía de uso, la que abre la pestaña Ayuda |

## No se copian

- ~~`grabacion.js`~~: **desde la 0.13 sí se copia**, como modo premium. La
  licencia de Pyromanager rellena `PM_PERMISOS.grabacion` según la casilla
  del panel; sin ella no aparece ni el botón de grabar ni la pestaña Capturas.
  `prueba-sin-grabacion.py` sigue sirviendo: comprueba ese caso, sin permiso.
- **`permisos-taller.js`**: nunca. Abre en el taller las funciones de pago.
- `visor.html`, `index.html`, `nivel.html` y todo el cronómetro (`crono*`,
  `cronometro.html`, `hora.html`, `banco*.js`): no son de la reducida.

## Antes de copiar

```
python3 prueba-sin-grabacion.py
```

Sirve la carpeta, carga `basico.html` impidiendo `grabacion.js` y
`permisos-taller.js`, y falla si hay errores de JavaScript, si aparece algo de
grabar o si falta alguno de los 16 archivos.

## Correo de las incidencias

La pestaña Ayuda manda las incidencias al correo de `window.PM_CONTACTO`.
En Pyromanager se define en la página antes de cargar `ayuda.js`, por
ejemplo `<script>window.PM_CONTACTO="soporte@…";</script>`. Sin definir,
el usuario elige el destinatario al compartir.
