import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Eraser,
  Grid3x3,
  Lightbulb,
  Play,
  RotateCcw,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  fetchHint,
  fetchLevels,
  generateSudoku,
  solveSudokuApi,
  validateSudoku,
} from "./api/sudoku";

function emptyGrid(size) {
  return Array.from({ length: size }, () => Array(size).fill(0));
}

function cloneGrid(grid) {
  return grid.map((row) => [...row]);
}

function cellKey(r, c) {
  return `${r}-${c}`;
}

const DEFAULT_LEVELS = [
  { id: "easy", difficulty: "Easy", size: 6, box_rows: 2, box_cols: 3 },
  { id: "medium", difficulty: "Medium", size: 9, box_rows: 3, box_cols: 3 },
  { id: "hard", difficulty: "Hard", size: 9, box_rows: 3, box_cols: 3 },
  { id: "expert", difficulty: "Expert", size: 12, box_rows: 3, box_cols: 4 },
];

export default function App() {
  const [levels, setLevels] = useState(DEFAULT_LEVELS);
  const [activeLevel, setActiveLevel] = useState("easy");
  const [gridSize, setGridSize] = useState(6);
  const [boxRows, setBoxRows] = useState(2);
  const [boxCols, setBoxCols] = useState(3);

  const [baseGrid, setBaseGrid] = useState(() => emptyGrid(6));
  const [grid, setGrid] = useState(() => emptyGrid(6));
  const [solvedKeys, setSolvedKeys] = useState(() => new Set());
  const [conflictKeys, setConflictKeys] = useState(() => new Set());
  const [selected, setSelected] = useState([0, 0]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState({
    tone: "idle",
    message: "Generating a fresh puzzle…",
  });
  const [metrics, setMetrics] = useState(null);

  // Supports typing multi-digit values (10, 11, 12) smoothly on 12x12 Expert boards
  const digitBufferRef = useRef({ value: "", timer: null });

  const startNewPuzzle = useCallback(async (levelId) => {
    setLoading(true);
    setActiveLevel(levelId);
    try {
      const puzzle = await generateSudoku(levelId);
      setGridSize(puzzle.size);
      setBoxRows(puzzle.box_rows);
      setBoxCols(puzzle.box_cols);
      setBaseGrid(cloneGrid(puzzle.grid));
      setGrid(cloneGrid(puzzle.grid));
      setSolvedKeys(new Set());
      setConflictKeys(new Set());
      setSelected([0, 0]);
      setMetrics(null);
      setStatus({
        tone: "idle",
        message: `New ${puzzle.name} generated — ${puzzle.clues} clues, ${puzzle.blanks} blanks.`,
      });
    } catch (err) {
      setStatus({ tone: "error", message: err.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLevels()
      .then((data) => {
        if (Array.isArray(data?.levels) && data.levels.length) {
          setLevels(data.levels);
        }
      })
      .catch(() => {});
    startNewPuzzle("easy");
  }, [startNewPuzzle]);

  const setCellValue = useCallback((row, col, digit) => {
    setGrid((prev) => {
      if (row >= prev.length || col >= prev.length) return prev;
      const next = cloneGrid(prev);
      next[row][col] = digit;
      return next;
    });
    setSolvedKeys((prev) => {
      if (!prev.has(cellKey(row, col))) return prev;
      const copy = new Set(prev);
      copy.delete(cellKey(row, col));
      return copy;
    });
    setConflictKeys(new Set());
    setMetrics(null);
  }, []);

  useEffect(() => {
    const clearBuffer = () => {
      if (digitBufferRef.current.timer) {
        window.clearTimeout(digitBufferRef.current.timer);
        digitBufferRef.current.timer = null;
      }
      digitBufferRef.current.value = "";
    };

    const onKeyDown = (event) => {
      const [r, c] = selected;
      if (event.key === "ArrowUp") {
        event.preventDefault();
        clearBuffer();
        setSelected([(r + gridSize - 1) % gridSize, c]);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        clearBuffer();
        setSelected([(r + 1) % gridSize, c]);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        clearBuffer();
        setSelected([r, (c + gridSize - 1) % gridSize]);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        clearBuffer();
        setSelected([r, (c + 1) % gridSize]);
      } else if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        if (event.key === "0" && digitBufferRef.current.value === "") {
          setCellValue(r, c, 0);
          return;
        }
        const candidate = `${digitBufferRef.current.value}${event.key}`;
        const parsed = Number(candidate);
        if (gridSize > 9 && digitBufferRef.current.value === "1" && parsed >= 10 && parsed <= gridSize) {
          setCellValue(r, c, parsed);
          clearBuffer();
          return;
        }
        const single = Number(event.key);
        if (single >= 1 && single <= gridSize) {
          setCellValue(r, c, single);
          if (gridSize > 9 && single === 1) {
            digitBufferRef.current.value = "1";
            digitBufferRef.current.timer = window.setTimeout(clearBuffer, 900);
          } else {
            clearBuffer();
          }
        }
      } else if (event.key === "Backspace" || event.key === "Delete") {
        event.preventDefault();
        clearBuffer();
        setCellValue(r, c, 0);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      clearBuffer();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [selected, gridSize, setCellValue]);

  const stats = useMemo(() => {
    let clues = 0;
    let filled = 0;
    for (let r = 0; r < grid.length; r += 1) {
      for (let c = 0; c < grid[r].length; c += 1) {
        if (baseGrid[r]?.[c] !== 0) clues += 1;
        if (grid[r][c] !== 0) filled += 1;
      }
    }
    const total = gridSize * gridSize;
    return {
      total,
      clues,
      filled,
      empty: total - filled,
      solverFilled: solvedKeys.size,
    };
  }, [baseGrid, grid, gridSize, solvedKeys]);

  const handleSolve = async () => {
    setLoading(true);
    try {
      const data = await solveSudokuApi(grid);
      const newlyFilled = new Set();
      for (let r = 0; r < gridSize; r += 1) {
        for (let c = 0; c < gridSize; c += 1) {
          if (grid[r][c] === 0 && data.solved_grid[r][c] !== 0) {
            newlyFilled.add(cellKey(r, c));
          }
        }
      }
      setGrid(data.solved_grid);
      setSolvedKeys(newlyFilled);
      setConflictKeys(new Set());
      setMetrics({
        solveTimeMs: data.solve_time_ms,
        steps: data.steps,
        backtracks: data.backtracks,
      });
      setStatus({ tone: "success", message: data.message });
    } catch (err) {
      if (err?.conflicts?.length) {
        setConflictKeys(new Set(err.conflicts.map(([r, c]) => cellKey(r, c))));
      }
      setStatus({ tone: "error", message: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleValidate = async () => {
    setLoading(true);
    try {
      const data = await validateSudoku(grid);
      setConflictKeys(new Set((data.conflicts || []).map(([r, c]) => cellKey(r, c))));
      setStatus({
        tone: data.complete ? "success" : data.valid ? "info" : "error",
        message: data.message,
      });
    } catch (err) {
      setStatus({ tone: "error", message: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleHint = async () => {
    setLoading(true);
    try {
      const data = await fetchHint(grid);
      if (data.row !== null && data.col !== null) {
        const next = cloneGrid(grid);
        next[data.row][data.col] = data.value;
        setGrid(next);
        setSelected([data.row, data.col]);
        setSolvedKeys((prev) => {
          const copy = new Set(prev);
          copy.add(cellKey(data.row, data.col));
          return copy;
        });
        setConflictKeys(new Set());
      }
      setStatus({ tone: "info", message: data.message });
    } catch (err) {
      setStatus({ tone: "error", message: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setGrid(cloneGrid(baseGrid));
    setSolvedKeys(new Set());
    setConflictKeys(new Set());
    setMetrics(null);
    setStatus({ tone: "idle", message: "Board reset to initial clues." });
  };

  const handleClear = () => {
    const blank = emptyGrid(gridSize);
    setBaseGrid(blank);
    setGrid(cloneGrid(blank));
    setSolvedKeys(new Set());
    setConflictKeys(new Set());
    setMetrics(null);
    setStatus({
      tone: "idle",
      message: `Cleared ${gridSize}×${gridSize} board. Enter your own puzzle!`,
    });
  };

  const safeR = Math.min(selected[0], gridSize - 1);
  const safeC = Math.min(selected[1], gridSize - 1);
  const selValue = grid[safeR]?.[safeC] ?? 0;
  const boxesPerRow = gridSize / boxCols;
  const selBox = Math.floor(safeR / boxRows) * boxesPerRow + Math.floor(safeC / boxCols);

  const digits = Array.from({ length: gridSize }, (_, i) => i + 1);

  return (
    <div className="app-shell">
      <div className="app-container">
        <header className="header">
          <div className="brand">
            <div className="brand-icon" aria-hidden="true">
              <Grid3x3 size={22} />
            </div>
            <div>
              <p className="eyebrow">
                Task-04 · Dynamic {gridSize}×{gridSize} Backtracking Solver
              </p>
              <h1>Sudoku Solver</h1>
            </div>
          </div>

          <div className="preset-bar" role="group" aria-label="Difficulty levels">
            {levels.map((lvl) => (
              <button
                key={lvl.id}
                type="button"
                disabled={loading}
                className={`preset-btn ${activeLevel === lvl.id ? "active" : ""}`}
                onClick={() => startNewPuzzle(lvl.id)}
              >
                {lvl.difficulty}{" "}
                <span className="preset-size">
                  {lvl.size}×{lvl.size}
                </span>
              </button>
            ))}
          </div>
        </header>

        <main className="main-grid">
          <section className="board-card" aria-label="Sudoku board">
            <div
              className={`board board-${gridSize}`}
              role="grid"
              aria-label={`${gridSize} by ${gridSize} Sudoku grid`}
              style={{
                gridTemplateColumns: `repeat(${gridSize}, 1fr)`,
                gridTemplateRows: `repeat(${gridSize}, 1fr)`,
              }}
            >
              {grid.map((row, r) =>
                row.map((val, c) => {
                  const key = cellKey(r, c);
                  const isSelected = r === safeR && c === safeC;
                  const box = Math.floor(r / boxRows) * boxesPerRow + Math.floor(c / boxCols);
                  const isPeer = !isSelected && (r === safeR || c === safeC || box === selBox);
                  const isSameVal = !isSelected && selValue !== 0 && val === selValue;
                  const isGiven = baseGrid[r]?.[c] !== 0 && val === baseGrid[r][c];
                  const isSolved = solvedKeys.has(key);
                  const isConflict = conflictKeys.has(key);

                  const classes = [
                    "cell",
                    `cell-${gridSize}`,
                    r % boxRows === 0 ? "border-t-strong" : "",
                    c % boxCols === 0 ? "border-l-strong" : "",
                    r === gridSize - 1 ? "border-b-strong" : "",
                    c === gridSize - 1 ? "border-r-strong" : "",
                    isPeer ? "peer" : "",
                    isSameVal ? "same-val" : "",
                    isSelected ? "selected" : "",
                    isGiven ? "given" : isSolved ? "solved" : val !== 0 ? "user" : "",
                    isConflict ? "conflict" : "",
                  ]
                    .filter(Boolean)
                    .join(" ");

                  return (
                    <button
                      key={key}
                      type="button"
                      role="gridcell"
                      aria-selected={isSelected}
                      aria-label={`Row ${r + 1}, Column ${c + 1}, ${val === 0 ? "empty" : val}`}
                      className={classes}
                      onClick={() => setSelected([r, c])}
                    >
                      {val !== 0 ? val : ""}
                    </button>
                  );
                })
              )}
            </div>

            <div className={`status-bar ${status.tone}`} role="status" aria-live="polite">
              {status.tone === "success" ? (
                <CheckCircle2 size={16} />
              ) : (
                <Sparkles size={16} />
              )}
              <span>{status.message}</span>
            </div>
          </section>

          <aside className="side-panel">
            <div className="panel-card">
              <h2>Controls</h2>
              <div className="action-grid">
                <button
                  type="button"
                  className="btn btn-primary span-2"
                  disabled={loading}
                  onClick={handleSolve}
                >
                  <Play size={15} />
                  {loading ? "Working…" : "Solve Puzzle"}
                </button>
                <button
                  type="button"
                  className="btn btn-accent span-2"
                  disabled={loading}
                  onClick={() => startNewPuzzle(activeLevel)}
                >
                  <Shuffle size={15} />
                  New Random Pattern ({gridSize}×{gridSize})
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={loading}
                  onClick={handleHint}
                >
                  <Lightbulb size={15} />
                  Hint
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={loading}
                  onClick={handleValidate}
                >
                  <ShieldCheck size={15} />
                  Validate
                </button>
                <button type="button" className="btn btn-ghost" onClick={handleReset}>
                  <RotateCcw size={15} />
                  Reset
                </button>
                <button
                  type="button"
                  className="btn btn-danger-ghost"
                  onClick={handleClear}
                >
                  <Trash2 size={15} />
                  Clear
                </button>
              </div>
            </div>

            <div className="panel-card">
              <h2>Number Pad (1–{gridSize})</h2>
              <div className={`numpad numpad-${gridSize}`}>
                {digits.map((num) => (
                  <button
                    key={num}
                    type="button"
                    className="num-btn"
                    onClick={() => setCellValue(safeR, safeC, num)}
                  >
                    {num}
                  </button>
                ))}
                <button
                  type="button"
                  className="num-btn erase-btn"
                  onClick={() => setCellValue(safeR, safeC, 0)}
                >
                  <Eraser size={15} />
                  Erase
                </button>
              </div>
            </div>

            <div className="panel-card">
              <h2>Board &amp; Solver Metrics</h2>
              <div className="stats-grid">
                <div className="stat-box">
                  <span className="stat-label">Matrix</span>
                  <span className="stat-val accent-indigo">
                    {gridSize}×{gridSize}
                  </span>
                </div>
                <div className="stat-box">
                  <span className="stat-label">Subgrid</span>
                  <span className="stat-val">
                    {boxRows}×{boxCols}
                  </span>
                </div>
                <div className="stat-box">
                  <span className="stat-label">Clues</span>
                  <span className="stat-val">{stats.clues}</span>
                </div>
                <div className="stat-box">
                  <span className="stat-label">Blanks Left</span>
                  <span className="stat-val accent-amber">{stats.empty}</span>
                </div>
                <div className="stat-box">
                  <span className="stat-label">Solved Cells</span>
                  <span className="stat-val accent-green">{stats.solverFilled}</span>
                </div>
                <div className="stat-box">
                  <span className="stat-label">Solve Time</span>
                  <span className="stat-val accent-indigo">
                    {metrics ? `${metrics.solveTimeMs.toFixed(2)} ms` : "—"}
                  </span>
                </div>
              </div>
            </div>
          </aside>
        </main>
      </div>
    </div>
  );
}
