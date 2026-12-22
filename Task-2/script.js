import {
  computeNextRotation,
  formatNumber,
  numberToAngle,
  renderWheel,
} from "./wheel.js";

const BEST_SCORES_KEY = "cipher_wheel_best_scores_v1";
const SPIN_DURATION_MS = 1100;
const MODAL_DELAY_MS = 420;

const DIFFICULTIES = {
  easy: { id: "easy", label: "Easy", min: 1, max: 100, maxAttempts: 6, labelStep: 10 },
  medium: { id: "medium", label: "Medium", min: 1, max: 1000, maxAttempts: 9, labelStep: 100 },
  hard: { id: "hard", label: "Hard", min: 1, max: 10000, maxAttempts: 13, labelStep: 1000 },
};

// DOM references
const statusPillEl = document.getElementById("statusPill");
const statDifficultyEl = document.getElementById("statDifficulty");
const statRangeEl = document.getElementById("statRange");
const statAttemptsEl = document.getElementById("statAttempts");
const statBestEl = document.getElementById("statBest");

const newRoundBtn = document.getElementById("newRoundBtn");
const levelButtons = Array.from(document.querySelectorAll(".level-btn"));

const winRingEl = document.getElementById("winRing");
const wheelPointerEl = document.getElementById("wheelPointer");
const pointerPathEl = document.getElementById("pointerPath");
const wheelSvgEl = document.getElementById("wheelSvg");
const wheelRotorEl = document.getElementById("wheelRotor");
const wheelHubEl = document.getElementById("wheelHub");
const hubLabelEl = document.getElementById("hubLabel");
const hubNumberEl = document.getElementById("hubNumber");
const hubRangeEl = document.getElementById("hubRange");
const hubPercentEl = document.getElementById("hubPercent");
const legendSecretEl = document.getElementById("legendSecret");

const guessForm = document.getElementById("guessForm");
const guessInput = document.getElementById("guessInput");
const guessBtn = document.getElementById("guessBtn");
const validationErrorEl = document.getElementById("validationError");
const feedbackBarEl = document.getElementById("feedbackBar");
const feedbackIconEl = document.getElementById("feedbackIcon");
const feedbackTextEl = document.getElementById("feedbackText");
const inlineRestartEl = document.getElementById("inlineRestart");
const inlineRestartBtn = document.getElementById("inlineRestartBtn");

const historyCountEl = document.getElementById("historyCount");
const remainingLabelEl = document.getElementById("remainingLabel");
const remainingValueEl = document.getElementById("remainingValue");
const historyEmptyEl = document.getElementById("historyEmpty");
const historyListEl = document.getElementById("historyList");

const resultModalEl = document.getElementById("resultModal");
const modalCardEl = document.getElementById("modalCard");
const modalIconEl = document.getElementById("modalIcon");
const modalTitleEl = document.getElementById("modalTitle");
const modalSubEl = document.getElementById("modalSub");
const modalSecretEl = document.getElementById("modalSecret");
const modalSecondaryLabelEl = document.getElementById("modalSecondaryLabel");
const modalSecondaryValueEl = document.getElementById("modalSecondaryValue");
const newBestBadgeEl = document.getElementById("newBestBadge");
const modalPlayAgainBtn = document.getElementById("modalPlayAgainBtn");
const modalCloseBtn = document.getElementById("modalCloseBtn");

// Application state
let gameId = null;
let difficulty = "easy";
let minVal = 1;
let maxVal = 100;
let possibleLow = 1;
let possibleHigh = 100;
let maxAttempts = 6;
let attemptsUsed = 0;
let status = "playing"; // "playing" | "won" | "lost"
let secretNumber = null;
let latestGuess = null;
let guesses = []; // newest first
let rotation = 0;
let isSpinning = false;
let isLoading = false;
let spinTimer = null;
let modalTimer = null;
let bestScores = loadBestScores();

function loadBestScores() {
  const defaults = { easy: null, medium: null, hard: null };
  try {
    const raw = window.localStorage.getItem(BEST_SCORES_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      easy: typeof parsed?.easy === "number" ? parsed.easy : null,
      medium: typeof parsed?.medium === "number" ? parsed.medium : null,
      hard: typeof parsed?.hard === "number" ? parsed.hard : null,
    };
  } catch {
    return defaults;
  }
}

function saveBestScore(levelId, attempts) {
  const prev = bestScores[levelId];
  if (prev !== null && attempts >= prev) return false;
  bestScores = { ...bestScores, [levelId]: attempts };
  try {
    window.localStorage.setItem(BEST_SCORES_KEY, JSON.stringify(bestScores));
  } catch {
    // Ignore storage quota/privacy mode errors
  }
  return true;
}

function clearTimers() {
  if (spinTimer !== null) {
    window.clearTimeout(spinTimer);
    spinTimer = null;
  }
  if (modalTimer !== null) {
    window.clearTimeout(modalTimer);
    modalTimer = null;
  }
}

function getFeedbackIconSvg(type) {
  if (type === "low") {
    return `<svg width="16" height="16" viewBox="0 0 20 20" fill="none"><path d="M10 15V5M10 5L5.5 9.5M10 5L14.5 9.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }
  if (type === "high") {
    return `<svg width="16" height="16" viewBox="0 0 20 20" fill="none"><path d="M10 5V15M10 15L5.5 10.5M10 15L14.5 10.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }
  if (type === "correct") {
    return `<svg width="16" height="16" viewBox="0 0 20 20" fill="none"><path d="M4.5 10.5L8.2 14.2L15.5 6.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }
  if (type === "lost") {
    return `<svg width="16" height="16" viewBox="0 0 20 20" fill="none"><path d="M6 6L14 14M14 6L6 14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`;
  }
  return `<span class="feedback-dot"></span>`;
}

function setFeedback(type, message) {
  feedbackBarEl.className = `feedback-bar ${type}`;
  feedbackIconEl.innerHTML = getFeedbackIconSvg(type);
  feedbackTextEl.textContent = message;
}

function showValidationError(message) {
  if (!message) {
    validationErrorEl.textContent = "";
    validationErrorEl.hidden = true;
    return;
  }
  validationErrorEl.textContent = message;
  validationErrorEl.hidden = false;
}

function setControlsDisabled(disabled) {
  guessInput.disabled = disabled;
  guessBtn.disabled = disabled;
  newRoundBtn.disabled = isSpinning || isLoading;
  for (const btn of levelButtons) {
    btn.disabled = isSpinning || isLoading;
  }
}

function updateLevelButtons() {
  for (const btn of levelButtons) {
    const active = btn.dataset.level === difficulty;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  }
}

function updateUI(displayGuess = latestGuess) {
  const cfg = DIFFICULTIES[difficulty] || DIFFICULTIES.easy;
  const remaining = Math.max(0, maxAttempts - attemptsUsed);
  const isWon = status === "won";
  const isLost = status === "lost";
  const isGameOver = isWon || isLost;

  // Header pill
  statusPillEl.className = isWon
    ? "status-pill won"
    : isLost
    ? "status-pill lost"
    : "status-pill";
  statusPillEl.textContent = isWon
    ? "Code Cracked"
    : isLost
    ? "Round Over"
    : `${cfg.label} · ${formatNumber(minVal)}–${formatNumber(maxVal)}`;

  // Stats cards
  statDifficultyEl.textContent = cfg.label;
  statRangeEl.textContent = `${formatNumber(minVal)}–${formatNumber(maxVal)}`;

  statAttemptsEl.className = `stat-value ${
    remaining === 0
      ? "accent-rose"
      : remaining <= 2
      ? "accent-amber"
      : "accent-cyan"
  }`;
  statAttemptsEl.innerHTML = `${remaining} <span class="stat-muted">/ ${maxAttempts}</span>`;

  const best = bestScores[difficulty];
  if (best !== null) {
    const unit = best === 1 ? "try" : "tries";
    statBestEl.innerHTML = `${best} <span class="stat-muted">${unit}</span>`;
  } else {
    statBestEl.innerHTML = `<span class="stat-muted">—</span>`;
  }

  // Pointer & hub
  const pointerColor = isWon ? "#4ade80" : isLost ? "#f87171" : "#38bdf8";
  pointerPathEl.setAttribute("fill", pointerColor);
  wheelPointerEl.className = [
    "wheel-pointer",
    isWon ? "won" : isLost ? "lost" : "",
    isSpinning ? "spinning" : "",
  ]
    .filter(Boolean)
    .join(" ");

  winRingEl.hidden = !isWon;
  legendSecretEl.hidden = !isGameOver;

  wheelHubEl.className = isWon
    ? "wheel-hub won"
    : isLost
    ? "wheel-hub lost"
    : "wheel-hub";

  hubLabelEl.textContent = isWon
    ? "Code Cracked"
    : isLost
    ? "Secret Number"
    : isSpinning
    ? "Spinning…"
    : displayGuess !== null
    ? "Latest Guess"
    : "Ready";

  hubNumberEl.textContent = isLost
    ? formatNumber(secretNumber)
    : displayGuess !== null
    ? formatNumber(displayGuess)
    : "—";

  hubNumberEl.className = [
    "hub-number",
    isWon
      ? "won"
      : isLost
      ? "lost"
      : displayGuess !== null
      ? "has-value"
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  const remainingCount = Math.max(0, possibleHigh - possibleLow + 1);
  const totalCount = maxVal - minVal + 1;
  const pct = ((remainingCount / totalCount) * 100).toFixed(
    remainingCount < totalCount / 100 ? 2 : 0
  );

  hubRangeEl.textContent = isWon
    ? "Exact match"
    : isLost
    ? "No tries left"
    : `${formatNumber(possibleLow)}–${formatNumber(possibleHigh)}`;
  hubPercentEl.hidden = isGameOver;
  hubPercentEl.textContent = `${pct}% left`;

  wheelSvgEl.setAttribute(
    "aria-label",
    `Spinning number wheel from ${formatNumber(minVal)} to ${formatNumber(maxVal)}. Remaining possible range: ${formatNumber(possibleLow)} to ${formatNumber(possibleHigh)}.`
  );

  // Input placeholder & button state
  guessInput.min = String(possibleLow);
  guessInput.max = String(possibleHigh);
  guessInput.placeholder = `Guess ${formatNumber(possibleLow)} – ${formatNumber(possibleHigh)}`;
  guessBtn.textContent = isSpinning ? "Spinning…" : "Spin / Guess";
  setControlsDisabled(isGameOver || isSpinning || isLoading);

  // History panel
  historyCountEl.textContent = String(guesses.length);
  remainingLabelEl.textContent = isWon
    ? "Solved Number"
    : isLost
    ? "Revealed Secret"
    : "Remaining Range";
  remainingValueEl.textContent = isGameOver
    ? formatNumber(secretNumber)
    : `${formatNumber(possibleLow)} – ${formatNumber(possibleHigh)}`;

  renderHistory();

  // Render SVG wheel layers
  renderWheel(wheelRotorEl, {
    min: minVal,
    max: maxVal,
    labelStep: cfg.labelStep,
    possibleLow,
    possibleHigh,
    latestGuess: displayGuess,
    guesses,
    status,
    secretNumber: isGameOver ? secretNumber : null,
  });

  // Update wheel rotation
  wheelRotorEl.style.transform = `rotate(${rotation}deg)`;
}

function renderHistory() {
  if (guesses.length === 0) {
    historyEmptyEl.hidden = false;
    historyListEl.hidden = true;
    historyListEl.replaceChildren();
    return;
  }

  historyEmptyEl.hidden = true;
  historyListEl.hidden = false;

  const frag = document.createDocumentFragment();
  guesses.forEach((entry, idx) => {
    const li = document.createElement("li");
    li.className = idx === 0 ? "history-item newest" : "history-item";

    const dirText =
      entry.direction === "low"
        ? "↑ Higher"
        : entry.direction === "high"
        ? "↓ Lower"
        : "✓ Match";

    const rangeSub =
      entry.direction === "correct"
        ? "Exact match"
        : `${formatNumber(entry.range_after.low)}–${formatNumber(entry.range_after.high)}`;

    li.innerHTML = `
      <div class="history-left">
        <span class="attempt-chip">#${entry.attempt}</span>
        <div>
          <p class="history-val">${formatNumber(entry.value)}</p>
          <p class="history-range">${rangeSub}</p>
        </div>
      </div>
      <span class="dir-badge ${entry.direction}">${dirText}</span>
    `;
    frag.appendChild(li);
  });

  historyListEl.replaceChildren(frag);
}

function openResultModal(isNewBest) {
  const cfg = DIFFICULTIES[difficulty] || DIFFICULTIES.easy;
  const isWon = status === "won";

  modalCardEl.className = isWon ? "modal-card won" : "modal-card lost";
  modalIconEl.className = isWon ? "modal-icon won" : "modal-icon lost";
  modalIconEl.innerHTML = isWon
    ? `<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M5 12.5L9.5 17L19 7" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`
    : `<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M7 7L17 17M17 7L7 17" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>`;

  modalTitleEl.textContent = isWon
    ? "You cracked the code!"
    : "Better luck next time!";
  const attemptWord = attemptsUsed === 1 ? "attempt" : "attempts";
  modalSubEl.textContent = isWon
    ? `Solved on ${cfg.label} in ${attemptsUsed} ${attemptWord}.`
    : `You used all ${maxAttempts} attempts on ${cfg.label}.`;

  modalSecretEl.textContent = formatNumber(secretNumber);
  modalSecretEl.className = isWon
    ? "modal-stat-value accent-green"
    : "modal-stat-value accent-rose";

  if (isWon) {
    modalSecondaryLabelEl.textContent = "Best Score";
    modalSecondaryValueEl.textContent = String(bestScores[difficulty] ?? attemptsUsed);
  } else {
    modalSecondaryLabelEl.textContent = "Attempts";
    modalSecondaryValueEl.textContent = `${attemptsUsed}/${maxAttempts}`;
  }

  if (isWon && isNewBest) {
    newBestBadgeEl.textContent = `New best score for ${cfg.label}!`;
    newBestBadgeEl.hidden = false;
  } else {
    newBestBadgeEl.hidden = true;
  }

  modalPlayAgainBtn.textContent = isWon ? "Play Again" : "Restart";
  modalPlayAgainBtn.className = isWon
    ? "btn-modal-primary won"
    : "btn-modal-primary";

  inlineRestartBtn.textContent = isWon ? "Play Again" : "Restart";
  inlineRestartBtn.className = isWon ? "btn-primary win-btn" : "btn-primary";
  inlineRestartEl.hidden = true;

  resultModalEl.hidden = false;
  modalPlayAgainBtn.focus();
}

function closeResultModal() {
  resultModalEl.hidden = true;
  inlineRestartEl.hidden = false;
}

async function startNewGame(levelId = difficulty) {
  if (isSpinning || isLoading) return;
  clearTimers();
  isLoading = true;
  isSpinning = false;
  showValidationError("");
  resultModalEl.hidden = true;
  inlineRestartEl.hidden = true;
  setControlsDisabled(true);

  try {
    const response = await fetch("/api/new", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ difficulty: levelId }),
    });
    const data = await response.json();

    if (!response.ok) {
      setFeedback("lost", data.error || "Could not start a new round.");
      return;
    }

    gameId = data.game_id;
    difficulty = data.difficulty || levelId;
    minVal = data.min;
    maxVal = data.max;
    possibleLow = data.possible_low ?? data.min;
    possibleHigh = data.possible_high ?? data.max;
    maxAttempts = data.max_attempts;
    attemptsUsed = data.attempts;
    status = "playing";
    secretNumber = null;
    latestGuess = null;
    guesses = [];
    guessInput.value = "";

    // Reset wheel rotation immediately without spinning backwards
    wheelRotorEl.classList.add("instant");
    rotation = 0;
    wheelRotorEl.style.transform = "rotate(0deg)";

    updateLevelButtons();
    setFeedback(
      "idle",
      `Enter a number between ${formatNumber(minVal)} and ${formatNumber(maxVal)} to spin the wheel.`
    );

    isLoading = false;
    updateUI(null);

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        wheelRotorEl.classList.remove("instant");
      });
    });

    guessInput.focus();
  } catch {
    setFeedback("lost", "Cannot reach the Python server. Is server.py running?");
  } finally {
    isLoading = false;
    setControlsDisabled(status !== "playing" || isSpinning);
  }
}

function validateInputLocally(raw) {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      valid: false,
      error: `Enter a number between ${formatNumber(minVal)} and ${formatNumber(maxVal)}.`,
    };
  }
  if (!/^-?\d+$/.test(trimmed)) {
    return { valid: false, error: "Please enter a valid whole number." };
  }
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value)) {
    return { valid: false, error: "Number is out of valid integer range." };
  }
  if (value < minVal || value > maxVal) {
    return {
      valid: false,
      error: `Number must be between ${formatNumber(minVal)} and ${formatNumber(maxVal)}.`,
    };
  }
  if (value < possibleLow || value > possibleHigh) {
    return {
      valid: false,
      error: `Already eliminated! Pick between ${formatNumber(possibleLow)} and ${formatNumber(possibleHigh)}.`,
    };
  }
  return { valid: true, value };
}

async function handleGuessSubmit(event) {
  event.preventDefault();
  if (isSpinning || isLoading || status !== "playing" || !gameId) return;

  const check = validateInputLocally(guessInput.value);
  if (!check.valid) {
    showValidationError(check.error);
    guessInput.focus();
    return;
  }

  const guessValue = check.value;
  showValidationError("");
  isLoading = true;
  setControlsDisabled(true);

  try {
    const response = await fetch("/api/guess", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ game_id: gameId, guess: guessValue }),
    });
    const data = await response.json();

    if (!response.ok) {
      showValidationError(data.error || "Invalid guess.");
      isLoading = false;
      setControlsDisabled(status !== "playing");
      guessInput.select();
      return;
    }

    // Start smooth clockwise spin to the guessed number
    const targetAngle = numberToAngle(data.guess, minVal, maxVal);
    rotation = computeNextRotation(rotation, targetAngle, 1);

    isLoading = false;
    isSpinning = true;
    guessInput.value = "";
    setFeedback("idle", "Locking onto your guess…");
    updateUI(data.guess);

    // Reveal updated range, feedback, and history once wheel settles
    spinTimer = window.setTimeout(() => {
      spinTimer = null;
      isSpinning = false;

      attemptsUsed = data.attempts;
      possibleLow = data.possible_low;
      possibleHigh = data.possible_high;
      latestGuess = data.guess;
      status = data.status;

      if (data.won || data.lost) {
        secretNumber = data.target;
      }

      const entry = {
        attempt: data.attempts,
        value: data.guess,
        direction: data.direction,
        result: data.result,
        range_after: { low: data.possible_low, high: data.possible_high },
      };
      guesses = [entry, ...guesses];

      const brokeRecord = data.won
        ? saveBestScore(difficulty, attemptsUsed)
        : false;

      setFeedback(data.result, data.message);
      updateUI(latestGuess);

      if (data.won || data.lost) {
        modalTimer = window.setTimeout(() => {
          modalTimer = null;
          openResultModal(brokeRecord);
        }, MODAL_DELAY_MS);
      } else {
        guessInput.focus();
      }
    }, SPIN_DURATION_MS);
  } catch {
    isLoading = false;
    setFeedback("lost", "Cannot reach the Python server. Is server.py running?");
    setControlsDisabled(status !== "playing");
  }
}

// Event Listeners
guessForm.addEventListener("submit", handleGuessSubmit);
guessInput.addEventListener("input", () => {
  if (!validationErrorEl.hidden) showValidationError("");
});

newRoundBtn.addEventListener("click", () => startNewGame(difficulty));
inlineRestartBtn.addEventListener("click", () => startNewGame(difficulty));
modalPlayAgainBtn.addEventListener("click", () => startNewGame(difficulty));
modalCloseBtn.addEventListener("click", closeResultModal);

for (const btn of levelButtons) {
  btn.addEventListener("click", () => {
    startNewGame(btn.dataset.level);
  });
}

// Initial boot
startNewGame("easy");
