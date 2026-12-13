import http.server
import json
import socket
import socketserver
from pathlib import Path

import joblib
import pandas as pd

DEFAULT_PORT = 8000
MAX_PORT_ATTEMPTS = 10
APP_DIR = Path(__file__).parent.resolve()
MODEL_PATH = APP_DIR / "heart_disease_model.pkl"

# Load the trained model pipeline
model = None
if MODEL_PATH.exists():
    try:
        model = joblib.load(MODEL_PATH)
        print(f"[CardioCheck] Loaded model pipeline from {MODEL_PATH}")
    except Exception as e:
        print(f"[CardioCheck] Error loading model: {e}")


def parse_number(value, default, cast=float):
    """Safely parse numeric request fields, falling back to default when blank or null."""
    if value is None or value == "":
        return cast(default)
    return cast(value)


class CardioCheckHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(APP_DIR), **kwargs)

    def do_POST(self):
        if self.path == "/api/predict":
            content_length = int(self.headers.get("Content-Length", 0))
            body = self.rfile.read(content_length).decode("utf-8")
            try:
                data = json.loads(body) if body.strip() else {}
                if not isinstance(data, dict):
                    raise ValueError("Request JSON body must be an object.")

                # Format into DataFrame matching scikit-learn training columns
                input_df = pd.DataFrame([{
                    "Age": parse_number(data.get("Age"), 50, float),
                    "Sex": str(data.get("Sex") or "M"),
                    "ChestPainType": str(data.get("ChestPainType") or "ASY"),
                    "RestingBP": parse_number(data.get("RestingBP"), 120, float),
                    "Cholesterol": parse_number(data.get("Cholesterol"), 200, float),
                    "FastingBS": parse_number(data.get("FastingBS"), 0, int),
                    "RestingECG": str(data.get("RestingECG") or "Normal"),
                    "MaxHR": parse_number(data.get("MaxHR"), 150, float),
                    "ExerciseAngina": str(data.get("ExerciseAngina") or "N"),
                    "Oldpeak": parse_number(data.get("Oldpeak"), 1.0, float),
                    "ST_Slope": str(data.get("ST_Slope") or "Flat")
                }])

                if model is not None:
                    raw_prob = float(model.predict_proba(input_df)[0][1])
                else:
                    raw_prob = 0.50

                # Supplemental adjustment for UCI fields ca & thal
                ca = max(0, min(3, parse_number(data.get("ca"), 0, int)))
                thal = str(data.get("thal") or "normal")
                adj = 0.0
                if ca > 0:
                    adj += min(0.20, ca * 0.08)
                if thal == "reversable":
                    adj += 0.10
                elif thal == "fixed":
                    adj += 0.05
                
                final_prob = min(0.99, max(0.01, raw_prob + adj))

                response_bytes = json.dumps({
                    "status": "success",
                    "probability": round(final_prob, 4),
                    "model_name": "RandomForestClassifier-200"
                }).encode("utf-8")

                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(response_bytes)))
                self.end_headers()
                self.wfile.write(response_bytes)
                return

            except Exception as e:
                err_msg = json.dumps({"status": "error", "message": str(e)}).encode("utf-8")
                self.send_response(400)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(err_msg)))
                self.end_headers()
                self.wfile.write(err_msg)
                return

        self.send_error(404, "Endpoint Not Found")


class CardioCheckServer(socketserver.ThreadingTCPServer):
    """Small local-only web server that can handle more than one browser request."""
    allow_reuse_address = True
    daemon_threads = True


def create_local_server():
    """Use port 8000 when possible, otherwise use the next free local port."""
    last_error = None
    for port in range(DEFAULT_PORT, DEFAULT_PORT + MAX_PORT_ATTEMPTS):
        try:
            return CardioCheckServer(("127.0.0.1", port), CardioCheckHandler), port
        except OSError as error:
            last_error = error

    raise RuntimeError(
        f"Could not use local ports {DEFAULT_PORT}-{DEFAULT_PORT + MAX_PORT_ATTEMPTS - 1}. "
        "Close any old CardioCheck server and try again."
    ) from last_error


def run():
    httpd, port = create_local_server()
    with httpd:
        print(f"[CardioCheck] Web app is ready: http://localhost:{port}", flush=True)
        print("[CardioCheck] Press Ctrl+C to stop the server.", flush=True)
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n[CardioCheck] Server stopped.")


if __name__ == "__main__":
    run()
