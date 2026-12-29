"""Avvia Armonia al Piano in locale e apre il browser. Uso: python avvia.py [porta]"""
import functools, http.server, os, sys, threading, webbrowser

ROOT = os.path.dirname(os.path.abspath(__file__))


class H(http.server.SimpleHTTPRequestHandler):
    # tipi espliciti: su Windows il registro a volte associa .js a text/plain e i moduli non partono
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".mjs": "text/javascript",
                      ".css": "text/css", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".glb": "model/gltf-binary"}

    def log_message(self, *a):
        pass


class S(http.server.ThreadingHTTPServer):
    request_queue_size = 128  # il browser chiede molti file insieme
    daemon_threads = True


port = int(sys.argv[1]) if len(sys.argv) > 1 else 8090
srv = S(("127.0.0.1", port), functools.partial(H, directory=ROOT))
print(f"Armonia al Piano: http://localhost:{port}  (chiudi questa finestra per terminare)")
if "--no-browser" not in sys.argv:
    threading.Timer(0.6, webbrowser.open, [f"http://localhost:{port}"]).start()
srv.serve_forever()