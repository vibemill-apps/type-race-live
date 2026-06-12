import os
import random
from flask import Flask, render_template, request, session, jsonify

app = Flask(__name__)
app.secret_key = os.environ.get('SECRET_KEY', 'dev-secret-key-change-me')

# Curated passage library
PASSAGES = {
    'classic': [
        "The quick brown fox jumps over the lazy dog.",
        "To be or not to be, that is the question.",
        "It was the best of times, it was the worst of times.",
        "All that glitters is not gold.",
        "A journey of a thousand miles begins with a single step."
    ],
    'code': [
        "def hello_world(): print('Hello, World!')",
        "for i in range(10): print(i)",
        "if x > 0: return x else: return -x",
        "const add = (a, b) => a + b;",
        "SELECT * FROM users WHERE id = 1;"
    ],
    'lyrics': [
        "Never gonna give you up, never gonna let you down",
        "Hello, it's me, I was wondering if after all these years",
        "We will rock you, we will rock you",
        "I'm a barbie girl, in a barbie world",
        "Somewhere over the rainbow, way up high"
    ],
    'memes': [
        "I can haz cheezburger?",
        "This is fine. I'm okay with the events that are unfolding.",
        "One does not simply walk into Mordor.",
        "All your base are belong to us.",
        "Why you no type faster?"
    ]
}

# AI opponent names
AI_NAMES = ['SpeedDemon', 'TypoKing', 'NitroNelly']

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/new-game', methods=['POST'])
def new_game():
    data = request.get_json()
    difficulty = data.get('difficulty', 'classic')
    passage = random.choice(PASSAGES.get(difficulty, PASSAGES['classic']))
    # Generate AI opponents with random speeds (WPM) and slight variation
    opponents = []
    for name in AI_NAMES:
        speed = random.randint(40, 100)  # words per minute
        accuracy = random.uniform(0.85, 1.0)
        opponents.append({'name': name, 'speed': speed, 'accuracy': accuracy, 'progress': 0})
    return jsonify({
        'passage': passage,
        'opponents': opponents
    })

@app.route('/save-score', methods=['POST'])
def save_score():
    data = request.get_json()
    name = data.get('name', 'Anonymous').strip()[:20]
    wpm = data.get('wpm', 0)
    accuracy = data.get('accuracy', 0)
    score = int(wpm * accuracy * 10)  # arbitrary score formula
    # Save to session leaderboard
    if 'leaderboard' not in session:
        session['leaderboard'] = []
    lb = session['leaderboard']
    lb.append({'name': name, 'score': score, 'wpm': wpm, 'accuracy': accuracy})
    lb.sort(key=lambda x: x['score'], reverse=True)
    session['leaderboard'] = lb[:10]  # keep top 10
    session.modified = True
    return jsonify({'success': True, 'leaderboard': session['leaderboard']})

@app.route('/leaderboard')
def leaderboard():
    lb = session.get('leaderboard', [])
    return jsonify(lb)

if __name__ == '__main__':
    app.run(debug=True)
# fix later
