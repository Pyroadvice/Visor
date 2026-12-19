"""Comprueba la reducida tal como llega a Pyromanager: sin grabacion.js ni
permisos-taller.js. Uso: python3 prueba-sin-grabacion.py
Necesita playwright para Python y Chrome o Chromium (ruta en CHROME)."""
import os, sys, threading, functools, http.server, socketserver
from playwright.sync_api import sync_playwright

AQUI = os.path.dirname(os.path.abspath(__file__))
COPIAR = ["basico.html", "registro.css", "app-basico.webmanifest", "icon/visor-192.png",
          "icon/visor-512.png", "modelo.js", "calib.js", "ensayos.js", "datos.js", "version.js",
          "pantalla.js", "alta.js", "verif.js", "registro.js", "ayuda.js", "guia.pdf"]
FUERA = ("grabacion.js", "permisos-taller.js")

fallos = []
def chk(c, m):
    print(("OK    " if c else "FALLO ") + m)
    if not c: fallos.append(m)

for f in COPIAR: chk(os.path.exists(os.path.join(AQUI, f)), "existe " + f)

class Callado(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
H = functools.partial(Callado, directory=AQUI)
srv = socketserver.TCPServer(("127.0.0.1", 0), H); puerto = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()

with sync_playwright() as p:
    ruta = os.environ.get("CHROME")
    b = p.chromium.launch(**({"executable_path": ruta} if ruta else {}))
    pg = b.new_page(viewport={"width": 390, "height": 844})
    errores = []
    pg.on("pageerror", lambda e: errores.append(str(e)))
    pg.route("**/*", lambda r: r.abort() if any(x in r.request.url for x in FUERA) else r.continue_())
    pg.goto(f"http://127.0.0.1:{puerto}/basico.html"); pg.wait_for_timeout(1200)
    chk(pg.evaluate("typeof grabUIVivo") == "undefined", "el módulo de grabación no está cargado")
    chk(pg.evaluate("!window.PM_PERMISOS || window.PM_PERMISOS.grabacion !== true"), "sin permiso de grabación")
    chk(pg.get_by_text("Grabar").count() == 0, "Medir sin nada de grabar")
    pg.click("#tbAju"); pg.wait_for_timeout(300)
    tabs = pg.locator(".sub").all_inner_texts()
    chk(tabs == ["Cámaras", "Ensayos", "Datos", "Ayuda"], "pestañas de Ajustes: " + ", ".join(tabs))
    chk(not errores, "sin errores de JavaScript" + ("" if not errores else ": " + "; ".join(errores)))
    b.close()
srv.shutdown()
print("\n" + ("TODO BIEN" if not fallos else f"{len(fallos)} FALLO(S)"))
sys.exit(1 if fallos else 0)
