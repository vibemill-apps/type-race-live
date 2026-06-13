// TypeRacer Turbo - Game Logic

let state = {
    passage: '',
    opponents: [],
    playerProgress: 0,
    currentIndex: 0,
    startTime: null,
    gameOver: false,
    finished: false,
    correctChars: 0,
    totalTyped: 0,
    animationId: null,
    aiTimers: []
};

const DOM = {
    difficultySelect: document.getElementById('difficulty'),
    startBtn: document.getElementById('start-btn'),
    gameArea: document.getElementById('game-area'),
    passageDisplay: document.getElementById('passage-display'),
    inputBox: document.getElementById('input-box'),
    progressBars: document.getElementById('progress-bars'),
    wpmDisplay: document.getElementById('wpm'),
    accuracyDisplay: document.getElementById('accuracy'),
    gameOverOverlay: document.getElementById('game-over-overlay'),
    resultText: document.getElementById('result-text'),
    finalStats: document.getElementById('final-stats'),
    playerNameInput: document.getElementById('player-name'),
    saveScoreBtn: document.getElementById('save-score-btn'),
    restartBtn: document.getElementById('restart-btn'),
    leaderboardList: document.getElementById('leaderboard-list'),
    difficultySelectArea: document.getElementById('difficulty-select')
};

DOM.startBtn.addEventListener('click', startGame);
DOM.restartBtn.addEventListener('click', () => {
    resetGame();
    DOM.gameOverOverlay.style.display = 'none';
    DOM.difficultySelectArea.style.display = 'block';
    DOM.gameArea.style.display = 'none';
});
DOM.saveScoreBtn.addEventListener('click', saveScore);
DOM.inputBox.addEventListener('input', handleInput);

async function startGame() {
    const difficulty = DOM.difficultySelect.value;
    DOM.difficultySelectArea.style.display = 'none';
    DOM.gameArea.style.display = 'flex';
    DOM.gameOverOverlay.style.display = 'none';
    resetGame();

    try {
        const res = await fetch('/new-game', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({difficulty})
        });
        const data = await res.json();
        state.passage = data.passage;
        state.opponents = data.opponents;
        renderPassage();
        renderProgressBars();
        DOM.inputBox.disabled = false;
        DOM.inputBox.focus();
        state.startTime = Date.now();
        // Start AI simulation
        startAISimulation();
        // Start player progress update loop
        state.animationId = requestAnimationFrame(updateStats);
    } catch (err) {
        console.error('Failed to start game:', err);
    }
}

function resetGame() {
    if (state.animationId) cancelAnimationFrame(state.animationId);
    state.aiTimers.forEach(t => clearInterval(t));
    state.aiTimers = [];
    state.passage = '';
    state.opponents = [];
    state.playerProgress = 0;
    state.currentIndex = 0;
    state.startTime = null;
    state.gameOver = false;
    state.finished = false;
    state.correctChars = 0;
    state.totalTyped = 0;
    DOM.inputBox.value = '';
    DOM.inputBox.disabled = true;
}

function renderPassage() {
    DOM.passageDisplay.innerHTML = state.passage.split('').map((char, i) => {
        return `<span data-index="${i}">${char}</span>`;
    }).join('');
    // Mark current character
    const spans = DOM.passageDisplay.querySelectorAll('span');
    if (spans.length > 0) spans[0].classList.add('current');
}

function renderProgressBars() {
    DOM.progressBars.innerHTML = '';
    // Player bar
    const playerDiv = document.createElement('div');
    playerDiv.className = 'racer-progress';
    playerDiv.innerHTML = `
        <span class="label">You</span>
        <div class="bar-container">
            <div class="bar-fill player" id="player-bar" style="width:0%"></div>
        </div>
    `;
    DOM.progressBars.appendChild(playerDiv);
    // AI bars
    state.opponents.forEach((opp, idx) => {
        const div = document.createElement('div');
        div.className = 'racer-progress';
        div.innerHTML = `
            <span class="label">${opp.name}</span>
            <div class="bar-container">
                <div class="bar-fill ai" id="ai-bar-${idx}" style="width:0%"></div>
            </div>
        `;
        DOM.progressBars.appendChild(div);
    });
}

function handleInput(e) {
    if (state.gameOver) return;
    const typed = DOM.inputBox.value;
    const passage = state.passage;
    let correctCount = 0;
    let index = 0;
    // Update display
    const spans = DOM.passageDisplay.querySelectorAll('span');
    for (let i = 0; i < spans.length; i++) {
        spans[i].classList.remove('correct', 'incorrect', 'current');
    }
    for (let i = 0; i < typed.length; i++) {
        if (i >= passage.length) break;
        if (typed[i] === passage[i]) {
            spans[i].classList.add('correct');
            correctCount++;
        } else {
            spans[i].classList.add('incorrect');
        }
        index = i + 1;
    }
    if (index < spans.length) {
        spans[index].classList.add('current');
    }
    state.correctChars = correctCount;
    state.totalTyped = typed.length;
    state.currentIndex = index;

    // Update player progress
    state.playerProgress = passage.length > 0 ? (index / passage.length) * 100 : 0;
    document.getElementById('player-bar').style.width = state.playerProgress + '%';

    // Check if player finished
    if (index >= passage.length) {
        finishGame('player');
    }
}

function startAISimulation() {
    const passageLen = state.passage.length;
    state.opponents.forEach((opp, idx) => {
        // Calculate time to finish in ms based on speed (WPM) and accuracy
        // Average word length ~5 chars, so chars per minute = speed * 5
        // Time = (passageLen / (speed * 5)) * 60000 ms
        const totalTime = (passageLen / (opp.speed * 5)) * 60000;
        // Simulate progress updates every 100ms
        const interval = 100;
        const steps = totalTime / interval;
        const progressPerStep = 100 / steps;
        let currentProgress = 0;
        const timer = setInterval(() => {
            if (state.gameOver) {
                clearInterval(timer);
                return;
            }
            currentProgress += progressPerStep * (Math.random() * 0.2 + 0.9); // vary speed
            if (currentProgress > 100) currentProgress = 100;
            const bar = document.getElementById(`ai-bar-${idx}`);
            if (bar) bar.style.width = currentProgress + '%';
            opp.progress = currentProgress;
            if (currentProgress >= 100) {
                finishGame('ai', idx);
                clearInterval(timer);
            }
        }, interval);
        state.aiTimers.push(timer);
    });
}

function finishGame(winner, aiIndex = -1) {
    if (state.gameOver) return;
    state.gameOver = true;
    DOM.inputBox.disabled = true;
    // Stop AI timers
    state.aiTimers.forEach(t => clearInterval(t));
    state.aiTimers = [];
    if (state.animationId) cancelAnimationFrame(state.animationId);

    let resultText = '';
    if (winner === 'player') {
        resultText = '🏆 You Win!';
    } else if (winner === 'ai') {
        const name = state.opponents[aiIndex].name;
        resultText = `😵 ${name} finished first. You lose!`;
    }

    // Calculate final stats
    const elapsed = (Date.now() - state.startTime) / 1000 / 60; // minutes
    const wpm = elapsed > 0 ? Math.round(state.correctChars / 5 / elapsed) : 0;
    const accuracy = state.totalTyped > 0 ? Math.round((state.correctChars / state.totalTyped) * 100) : 100;

    DOM.resultText.textContent = resultText;
    DOM.finalStats.textContent = `WPM: ${wpm}  |  Accuracy: ${accuracy}%  |  Correct: ${state.correctChars}/${state.totalTyped}`;
    DOM.gameOverOverlay.style.display = 'flex';
    // Store stats for saving
    DOM.saveScoreBtn.dataset.wpm = wpm;
    DOM.saveScoreBtn.dataset.accuracy = accuracy;
    // Load leaderboard
    loadLeaderboard();
}

function updateStats() {
    if (state.gameOver) return;
    const elapsed = (Date.now() - state.startTime) / 1000 / 60; // minutes
    const wpm = elapsed > 0 ? Math.round(state.correctChars / 5 / elapsed) : 0;
    const accuracy = state.totalTyped > 0 ? Math.round((state.correctChars / state.totalTyped) * 100) : 100;
    DOM.wpmDisplay.textContent = wpm;
    DOM.accuracyDisplay.textContent = accuracy;
    state.animationId = requestAnimationFrame(updateStats);
}

async function saveScore() {
    const name = DOM.playerNameInput.value.trim() || 'Anonymous';
    const wpm = parseInt(DOM.saveScoreBtn.dataset.wpm) || 0;
    const accuracy = parseFloat(DOM.saveScoreBtn.dataset.accuracy) || 0;
    try {
        const res = await fetch('/save-score', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({name, wpm, accuracy})
        });
        const data = await res.json();
        if (data.success) {
            renderLeaderboard(data.leaderboard);
            DOM.saveScoreBtn.disabled = true;
            DOM.saveScoreBtn.textContent = 'Saved!';
        }
    } catch (err) {
        console.error('Failed to save score:', err);
    }
}

async function loadLeaderboard() {
    try {
        const res = await fetch('/leaderboard');
        const lb = await res.json();
        renderLeaderboard(lb);
    } catch (err) {
        console.error('Failed to load leaderboard:', err);
    }
}

function renderLeaderboard(lb) {
    DOM.leaderboardList.innerHTML = '';
    if (lb.length === 0) {
        DOM.leaderboardList.innerHTML = '<li>No scores yet</li>';
        return;
    }
    lb.forEach(entry => {
        const li = document.createElement('li');
        li.textContent = `${entry.name} - ${entry.score} pts (${entry.wpm} WPM, ${entry.accuracy}% acc)`;
        DOM.leaderboardList.appendChild(li);
    });
}

// Initial leaderboard load
loadLeaderboard();
