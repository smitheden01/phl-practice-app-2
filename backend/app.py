from flask import Flask, jsonify, request
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

LESSONS = [
    {"id": 1, "title": "C Major Scale", "notes": ["C4","D4","E4","F4","G4","A4","B4","C5"]},
    {"id": 2, "title": "Twinkle Twinkle", "notes": ["C4","C4","G4","G4","A4","A4","G4"]},
]

@app.get("/api/lessons")
def lessons():
    return jsonify(LESSONS)

@app.post("/api/progress")
def save_progress():
    data = request.json  # {lesson_id, accuracy, ...}
    # save to DB here
    return jsonify({"status": "saved"})

if __name__ == "__main__":
    app.run(debug=True, port=5000)