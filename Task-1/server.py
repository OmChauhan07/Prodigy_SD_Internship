import threading
import webbrowser
from http.server import HTTPServer, SimpleHTTPRequestHandler

PORT = 8000


def open_browser():
    webbrowser.open(f"http://localhost:{PORT}")


def run_server():
    server = HTTPServer(("localhost", PORT), SimpleHTTPRequestHandler)
    print(f"Temperature Converter running at http://localhost:{PORT}")
    print("Press Ctrl+C to stop.")

    threading.Timer(0.8, open_browser).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server...")
        server.server_close()


if __name__ == "__main__":
    run_server()
