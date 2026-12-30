import { useCallback, useEffect, useRef, useState } from "react";
import { sendGuess, startGame } from "./api/game";
import CipherWheel from "./components/CipherWheel";
import { computeNextRotation, formatNumber, numberToAngle } from "./utils/wheelMath";

const BEST_SCORES_KEY = "cipher_wheel_best_scores_v1";
const SPIN_DURATION_MS = 1100;
const MODAL_DELAY_MS = 420;

const DIFFICULTIES = {
  easy: { id: "easy", label: "Easy", min: 1, max: 100, maxAttempts: 6, labelStep: 10 },
  medium: { id: "medium", label: "Medium", min: 1, max: 1000, maxAttempts: 9, labelStep: 100 },
  hard: { id: "hard", label: "Hard", min: 1, max: 10000, maxAttempts: 13, labelStep: 1000 },
};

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

function FeedbackIcon({ type }) {
  if (type === "low") {
    return (
      <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
        <path
          d="M10 15V5M10 5L5.5 9.5M10 5L14.5 9.5"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (type === "high") {
    return (
      <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
        <path
          d="M10 5V15M10 15L5.5 10.5M10 15L14.5 10.5"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (type === "correct") {
    return (
      <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
        <path
          d="M4.5 10.5L8.2 14.2L15.5 6.5"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (type === "lost") {
    return (
      <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
        <path
          d="M6 6L14 14M14 6L6 14"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return <span className="feedback-dot" />;
}

export default function App() {
  const [gameId, setGameId] = useState(null);
  const [difficulty, setDifficulty] = useState("easy");
  const [minVal, setMinVal] = useState(1);
  const [maxVal, setMaxVal] = useState(100);
  const [possibleLow, setPossibleLow] = useState(1);
  const [possibleHigh, setPossibleHigh] = useState(100);
  const [maxAttempts, setMaxAttempts] = useState(6);
  const [attemptsUsed, setAttemptsUsed] = useState(0);
  const [status, setStatus] = useState("playing");
  const [secretNumber, setSecretNumber] = useState(null);
  const [latestGuess, setLatestGuess] = useState(null);
  const [displayGuess, setDisplayGuess] = useState(null);
  const [guesses, setGuesses] = useState([]);
  const [rotation, setRotation] = useState(0);
  const [instantReset, setInstantReset] = useState(false);
  const [isSpinning, setIsSpinning] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const [inputValue, setInputValue] = useState("");
  const [validationError, setValidationError] = useState("");
  const [feedback, setFeedback] = useState({
    type: "idle",
    message: "Enter a number between 1 and 100 to spin the wheel.",
  });

  const [bestScores, setBestScores] = useState(loadBestScores);
  const [modalOpen, setModalOpen] = useState(false);
  const [inlineRestartVisible, setInlineRestartVisible] = useState(false);
  const [isNewBest, setIsNewBest] = useState(false);

  const inputRef = useRef(null);
  const playAgainBtnRef = useRef(null);
  const spinTimerRef = useRef(null);
  const modalTimerRef = useRef(null);
  const rotationRef = useRef(0);

  const clearTimers = () => {
    if (spinTimerRef.current !== null) {
      window.clearTimeout(spinTimerRef.current);
      spinTimerRef.current = null;
    }
    if (modalTimerRef.current !== null) {
      window.clearTimeout(modalTimerRef.current);
      modalTimerRef.current = null;
    }
  };

  useEffect(() => clearTimers, []);

  const saveBestScore = useCallback((levelId, attempts) => {
    let broke = false;
    setBestScores((prev) => {
      const current = prev[levelId];
      if (current !== null && attempts >= current) return prev;
      broke = true;
      const updated = { ...prev, [levelId]: attempts };
      try {
        window.localStorage.setItem(BEST_SCORES_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage errors
      }
      return updated;
    });
    return broke;
  }, []);

  const startNewGame = useCallback(async (levelId) => {
    clearTimers();
    setIsLoading(true);
    setIsSpinning(false);
    setValidationError("");
    setModalOpen(false);
    setInlineRestartVisible(false);
    setIsNewBest(false);

    try {
      const data = await startGame(levelId);
      setGameId(data.game_id);
      setDifficulty(data.difficulty || levelId);
      setMinVal(data.min);
      setMaxVal(data.max);
      setPossibleLow(data.possible_low ?? data.min);
      setPossibleHigh(data.possible_high ?? data.max);
      setMaxAttempts(data.max_attempts);
      setAttemptsUsed(data.attempts);
      setStatus("playing");
      setSecretNumber(null);
      setLatestGuess(null);
      setDisplayGuess(null);
      setGuesses([]);
      setInputValue("");

      setInstantReset(true);
      rotationRef.current = 0;
      setRotation(0);

      setFeedback({
        type: "idle",
        message: `Enter a number between ${formatNumber(data.min)} and ${formatNumber(data.max)} to spin the wheel.`,
      });

      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          setInstantReset(false);
        });
      });

      window.setTimeout(() => inputRef.current?.focus(), 0);
    } catch {
      setFeedback({
        type: "lost",
        message: "Cannot reach the FastAPI server. Is Task-2 backend running on port 8001?",
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    startNewGame("easy");
  }, [startNewGame]);

  useEffect(() => {
    if (modalOpen) {
      playAgainBtnRef.current?.focus();
    }
  }, [modalOpen]);

  const validateInputLocally = (raw) => {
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
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSpinning || isLoading || status !== "playing" || !gameId) return;

    const check = validateInputLocally(inputValue);
    if (!check.valid) {
      setValidationError(check.error);
      inputRef.current?.focus();
      return;
    }

    setValidationError("");
    setIsLoading(true);

    try {
      const data = await sendGuess(gameId, check.value);
      const targetAngle = numberToAngle(data.guess, minVal, maxVal);
      const nextRot = computeNextRotation(rotationRef.current, targetAngle, 1);
      rotationRef.current = nextRot;

      setIsLoading(false);
      setIsSpinning(true);
      setInputValue("");
      setDisplayGuess(data.guess);
      setRotation(nextRot);
      setFeedback({ type: "idle", message: "Locking onto your guess…" });

      spinTimerRef.current = window.setTimeout(() => {
        spinTimerRef.current = null;
        setIsSpinning(false);

        setAttemptsUsed(data.attempts);
        setPossibleLow(data.possible_low);
        setPossibleHigh(data.possible_high);
        setLatestGuess(data.guess);
        setDisplayGuess(data.guess);
        setStatus(data.status);

        if (data.won || data.lost) {
          setSecretNumber(data.target);
        }

        const entry = {
          attempt: data.attempts,
          value: data.guess,
          direction: data.direction,
          result: data.result,
          range_after: { low: data.possible_low, high: data.possible_high },
        };
        setGuesses((prev) => [entry, ...prev]);

        const brokeRecord = data.won ? saveBestScore(difficulty, data.attempts) : false;
        setIsNewBest(brokeRecord);
        setFeedback({ type: data.result, message: data.message });

        if (data.won || data.lost) {
          modalTimerRef.current = window.setTimeout(() => {
            modalTimerRef.current = null;
            setModalOpen(true);
          }, MODAL_DELAY_MS);
        } else {
          inputRef.current?.focus();
        }
      }, SPIN_DURATION_MS);
    } catch (err) {
      setIsLoading(false);
      setValidationError(err?.message || "Invalid guess.");
      inputRef.current?.select();
    }
  };

  const cfg = DIFFICULTIES[difficulty] || DIFFICULTIES.easy;
  const remaining = Math.max(0, maxAttempts - attemptsUsed);
  const isWon = status === "won";
  const isLost = status === "lost";
  const isGameOver = isWon || isLost;
  const best = bestScores[difficulty];

  return (
    <div className="page">
      <div className="container">
        <header className="header">
          <div>
            <div className="eyebrow-row">
              <span className="eyebrow-dot" aria-hidden="true" />
              <p className="eyebrow">Task-02 · Interactive Puzzle</p>
            </div>
            <h1>Cipher Wheel</h1>
          </div>
          <span className={`status-pill ${isWon ? "won" : isLost ? "lost" : ""}`}>
            {isWon
              ? "Code Cracked"
              : isLost
              ? "Round Over"
              : `${cfg.label} · ${formatNumber(minVal)}–${formatNumber(maxVal)}`}
          </span>
        </header>

        <section className="stats-grid" aria-label="Game statistics">
          <div className="stat-card">
            <p className="stat-label">Difficulty</p>
            <p className="stat-value accent-amber">{cfg.label}</p>
          </div>
          <div className="stat-card">
            <p className="stat-label">Start Range</p>
            <p className="stat-value">
              {formatNumber(minVal)}–{formatNumber(maxVal)}
            </p>
          </div>
          <div className="stat-card">
            <p className="stat-label">Attempts Left</p>
            <p
              className={`stat-value ${
                remaining === 0
                  ? "accent-rose"
                  : remaining <= 2
                  ? "accent-amber"
                  : "accent-cyan"
              }`}
            >
              {remaining} <span className="stat-muted">/ {maxAttempts}</span>
            </p>
          </div>
          <div className="stat-card">
            <p className="stat-label">Best Score</p>
            <p className="stat-value accent-green">
              {best !== null ? (
                <>
                  {best} <span className="stat-muted">{best === 1 ? "try" : "tries"}</span>
                </>
              ) : (
                <span className="stat-muted">—</span>
              )}
            </p>
          </div>
        </section>

        <main className="main-grid">
          <section className="arena-card">
            <div className="settings-panel" aria-label="Game settings">
              <div className="panel-header">
                <h2>Difficulty</h2>
                <button
                  type="button"
                  className="btn-ghost"
                  disabled={isSpinning || isLoading}
                  onClick={() => startNewGame(difficulty)}
                >
                  New Round
                </button>
              </div>

              <div className="level-grid" role="group" aria-label="Select difficulty level">
                {Object.values(DIFFICULTIES).map((level) => {
                  const active = level.id === difficulty;
                  return (
                    <button
                      key={level.id}
                      type="button"
                      className={`level-btn ${active ? "active" : ""}`}
                      aria-pressed={active}
                      disabled={isSpinning || isLoading}
                      onClick={() => startNewGame(level.id)}
                    >
                      <span className="level-name">{level.label}</span>
                      <span className="level-range">
                        {formatNumber(level.min)}–{formatNumber(level.max)}
                      </span>
                      <span className="level-tries">{level.maxAttempts} tries</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <CipherWheel
              min={minVal}
              max={maxVal}
              labelStep={cfg.labelStep}
              possibleLow={possibleLow}
              possibleHigh={possibleHigh}
              latestGuess={displayGuess}
              guesses={guesses}
              status={status}
              secretNumber={isGameOver ? secretNumber : null}
              rotation={rotation}
              instantReset={instantReset}
              isSpinning={isSpinning}
            />

            <div className="controls-wrap">
              <form className="guess-form" onSubmit={handleSubmit} noValidate>
                <label htmlFor="guessInput" className="sr-only">
                  Enter your guess
                </label>
                <input
                  ref={inputRef}
                  type="number"
                  id="guessInput"
                  inputMode="numeric"
                  step={1}
                  min={possibleLow}
                  max={possibleHigh}
                  placeholder={`Guess ${formatNumber(possibleLow)} – ${formatNumber(possibleHigh)}`}
                  autoComplete="off"
                  disabled={isGameOver || isSpinning || isLoading}
                  value={inputValue}
                  onChange={(event) => {
                    setInputValue(event.target.value);
                    if (validationError) setValidationError("");
                  }}
                />
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={isGameOver || isSpinning || isLoading}
                >
                  {isSpinning ? "Spinning…" : "Spin / Guess"}
                </button>
              </form>

              {validationError && (
                <p className="validation-error" role="alert">
                  {validationError}
                </p>
              )}

              <div
                className={`feedback-bar ${feedback.type}`}
                role="status"
                aria-live="polite"
              >
                <span className="feedback-icon" aria-hidden="true">
                  <FeedbackIcon type={feedback.type} />
                </span>
                <span>{feedback.message}</span>
              </div>

              {inlineRestartVisible && (
                <div className="inline-restart">
                  <button
                    type="button"
                    className={`btn-primary ${isWon ? "win-btn" : ""}`}
                    onClick={() => startNewGame(difficulty)}
                  >
                    {isWon ? "Play Again" : "Restart"}
                  </button>
                </div>
              )}
            </div>
          </section>

          <aside className="history-card" aria-label="Guess history">
            <div className="panel-header">
              <h2>Guess History</h2>
              <span className="count-badge">{guesses.length}</span>
            </div>

            <div className="remaining-card">
              <p className="remaining-label">
                {isWon
                  ? "Solved Number"
                  : isLost
                  ? "Revealed Secret"
                  : "Remaining Range"}
              </p>
              <p className="remaining-value">
                {isGameOver
                  ? formatNumber(secretNumber)
                  : `${formatNumber(possibleLow)} – ${formatNumber(possibleHigh)}`}
              </p>
            </div>

            {guesses.length === 0 ? (
              <div className="history-empty">
                <p className="empty-title">No guesses yet.</p>
                <p className="empty-sub">Your attempts will appear here, newest first.</p>
              </div>
            ) : (
              <ul className="history-list">
                {guesses.map((entry, idx) => {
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
                  return (
                    <li
                      key={`${entry.attempt}-${entry.value}`}
                      className={`history-item ${idx === 0 ? "newest" : ""}`}
                    >
                      <div className="history-left">
                        <span className="attempt-chip">#{entry.attempt}</span>
                        <div>
                          <p className="history-val">{formatNumber(entry.value)}</p>
                          <p className="history-range">{rangeSub}</p>
                        </div>
                      </div>
                      <span className={`dir-badge ${entry.direction}`}>{dirText}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>
        </main>
      </div>

      {modalOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modalTitle"
        >
          <div className={`modal-card ${isWon ? "won" : "lost"}`}>
            <div className={`modal-icon ${isWon ? "won" : "lost"}`} aria-hidden="true">
              {isWon ? (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M5 12.5L9.5 17L19 7"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M7 7L17 17M17 7L7 17"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                </svg>
              )}
            </div>
            <h2 id="modalTitle">
              {isWon ? "You cracked the code!" : "Better luck next time!"}
            </h2>
            <p className="modal-sub">
              {isWon
                ? `Solved on ${cfg.label} in ${attemptsUsed} ${attemptsUsed === 1 ? "attempt" : "attempts"}.`
                : `You used all ${maxAttempts} attempts on ${cfg.label}.`}
            </p>

            <div className="modal-stats">
              <div className="modal-stat">
                <p className="stat-label">Secret Number</p>
                <p className={`modal-stat-value ${isWon ? "accent-green" : "accent-rose"}`}>
                  {formatNumber(secretNumber)}
                </p>
              </div>
              <div className="modal-stat">
                <p className="stat-label">{isWon ? "Best Score" : "Attempts"}</p>
                <p className="modal-stat-value accent-amber">
                  {isWon ? String(best ?? attemptsUsed) : `${attemptsUsed}/${maxAttempts}`}
                </p>
              </div>
            </div>

            {isWon && isNewBest && (
              <p className="new-best-badge">New best score for {cfg.label}!</p>
            )}

            <div className="modal-actions">
              <button
                ref={playAgainBtnRef}
                type="button"
                className={`btn-modal-primary ${isWon ? "won" : ""}`}
                onClick={() => startNewGame(difficulty)}
              >
                {isWon ? "Play Again" : "Restart"}
              </button>
              <button
                type="button"
                className="btn-modal-secondary"
                onClick={() => {
                  setModalOpen(false);
                  setInlineRestartVisible(true);
                }}
              >
                Inspect Wheel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
