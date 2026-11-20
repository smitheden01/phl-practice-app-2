import tempfile
from flask import Flask, jsonify, request
from flask_cors import CORS
from pipeline import analyze
from eval.pieces import load_piece

app = Flask(__name__)
CORS(app)



LESSONS = [
    {"id": 1, "title": "C Major Scale",   "piece": "c_major_rh"},
    {"id": 2, "title": "Twinkle Twinkle", "piece": "twinkle_rh"},
    {"id": 3, "title": "Ode to Joy",      "piece": "ode_melody"},
]

@app.get("/api/lessons")
def lessons():
    return jsonify([
        {**l, "notes": [{"id": n.id, "pitch": n.pitch} for n in load_piece(l["piece"]).notes()]}
        for l in LESSONS
    ])

@app.post("/api/lessons/<int:lesson_id>/analyze")
def analyze_take(lesson_id):
    lesson = next((l for l in LESSONS if l["id"] == lesson_id), None)
    if not lesson:
        return jsonify({"error": "unknown lesson"}), 404
    f = request.files.get("audio")
    if not f:
        return jsonify({"error": "missing audio"}), 400
    with tempfile.NamedTemporaryFile(suffix=".webm") as tmp:
        f.save(tmp.name)
        return jsonify(analyze(tmp.name, lesson["piece"]))

@app.post("/api/progress")
def save_progress():
    data = request.json
    return jsonify({"status": "saved"})

if __name__ == "__main__":
    app.run(debug=True, port=5000)