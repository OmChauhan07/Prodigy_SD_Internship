import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Eraser,
  Grid3x3,
  Lightbulb,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  fetchHint,
  fetchPuzzles,
  solveSudokuApi,
  validateSudoku,
} from "./api/sudoku";

function emptyGrid() {
  return Array.from({ length: 9 }, () => Array(9).fill(0));
}

function cloneGrid(grid) {
  return grid.map((row) => [...row]);
}

function cellKey(r, c) {
  return `${r}-${c}`;
}

export default function App() {
  const [puzzles, setPuzzles] = useState([]);
  const [activePresetId, setActivePresetId] = useState("");
  const [baseGrid, setBaseGrid] = useState(() => emptyGrid());
  const [grid, setGrid] = useState(() => emptyGrid());
  const [solvedKeys, setSolvedKeys] = useState(() => new Set());
  const [conflictKeys, setConflictKeys] = useState(() => new Set());
  const [selected, setSelected] = useState([0, 0]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState({
    tone: "idle",
    message: "Select a preset puzzle or click any cell to enter your own Sudoku.",
  });
  const [metrics, setMetrics] = useState(null);

  const loadPreset = useCallback((puzzle) => {
    setActivePresetId(puzzle.id);
    setBaseGrid(cloneGrid(puzzle.grid));
    setGrid(cloneGrid(puzzle.grid));
    setSolvedKeys(new Set());
    setConflictKeys(new Set());
    setMetrics(null);
    setStatus({
      tone: "idle",
      message: `Loaded ${puzzle.name} (${puzzle.clues} clues). Ready to solve!`,
    });
  }, []);

  useEffect(() => {
    fetchPuzzles()
      .then((data) => {
        const list = data?.puzzles || [];
        setPuzzles(list);
        if (list.length > 0) {
          loadPreset(list[0]);
        }
      })
      .catch((err) => {
        setStatus({ tone: "error", message: err.message });
      });
  }, [loadPreset]);

  const setCellValue = useCallback(
    (row, col, digit) => {
      setGrid((prev) => {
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
    },
    []
  );

  useEffect(() => {
    const onKeyDown = (event) => {
      const [r, c] = selected;
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setSelected([(r + 8) % 9, c]);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        setSelected([(r + 1) % 9, c]);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        setSelected([r, (c + 8) % 9]);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        setSelected([r, (c + 1) % 9]);
      } else if (/^[1-9]$/.test(event.key)) {
        event.preventDefault();
        setCellValue(r, c, Number(event.key));
      } else if (
        event.key === "Backspace" ||
        event.key === "Delete" ||
        event.key === "0"
      ) {
        event.preventDefault();
        setCellValue(r, c, 0);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selected, setCellValue]);

  const stats = useMemo(() => {
    let clues = 0;
    let filled = 0;
    for (let r = 0; r < 9; r += 1) {
      for (let c = 0; c < 9; c += 1) {
        if (baseGrid[r][c] !== 0) clues += 1;
        if (grid[r][c] !== 0) filled += 1;
      }
    }
    return {
      clues,
      filled,
      empty: 81 - filled,
      solverFilled: solvedKeys.size,
    };
  }, [baseGrid, grid, solvedKeys]);

  const handleSolve = async () => {
    setLoading(true);
    try {
      const data = await solveSudokuApi(grid);
      const newlyFilled = new Set();
      for (let r = 0; r < 9; r += 1) {
        for (let c = 0; c < 9; c += 1) {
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
    const blank = emptyGrid();
    setActivePresetId("");
    setBaseGrid(blank);
    setGrid(cloneGrid(blank));
    setSolvedKeys(new Set());
    setConflictKeys(new Set());
    setMetrics(null);
    setStatus({ tone: "idle", message: "Board cleared. Enter your own Sudoku puzzle!" });
  };

  const [selR, selC] = selected;
  const selValue = grid[selR][selC];
  const selBox = Math.floor(selR / 3) * 3 + Math.floor(selC / 3);

  return (
    <div className="app-shell">
      <div className="app-container">
        <header className="header">
          <div className="brand">
            <div className="brand-icon" aria-hidden="true">
              <Grid3x3 size={22} />
            </div>
            <div>
              <p className="eyebrow">Task-04 · Backtracking + MRV Heuristic</p>
              <h1>Sudoku Solver</h1>
            </div>
          </div>

          <div className="preset-bar" role="group" aria-label="Preset puzzles">
            {puzzles.map((puzzle) => (
              <button
                key={puzzle.id}
                type="button"
                className={`preset-btn ${activePresetId === puzzle.id ? "active" : ""}`}
                onClick={() => loadPreset(puzzle)}
              >
                {puzzle.difficulty}
              </button>
            ))}
          </div>
        </header>

        <main className="main-grid">
          <section className="board-card" aria-label="Sudoku board">
            <div className="board" role="grid" aria-label="9 by 9 Sudoku grid">
              {grid.map((row, r) =>
                row.map((val, c) => {
                  const key = cellKey(r, c);
                  const isSelected = r === selR && c === selC;
                  const box = Math.floor(r / 3) * 3 + Math.floor(c / 3);
                  const isPeer = !isSelected && (r === selR || c === selC || box === selBox);
                  const isSameVal = !isSelected && selValue !== 0 && val === selValue;
                  const isGiven = baseGrid[r][c] !== 0 && val === baseGrid[r][c];
                  const isSolved = solvedKeys.has(key);
                  const isConflict = conflictKeys.has(key);

                  const classes = [
                    "cell",
                    r % 3 === 0 ? "border-t-strong" : "",
                    c % 3 === 0 ? "border-l-strong" : "",
                    r === 8 ? "border-b-strong" : "",
                    c === 8 ? "border-r-strong" : "",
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
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={handleReset}
                >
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
              <h2>Number Pad</h2>
              <div className="numpad">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                  <button
                    key={num}
                    type="button"
                    className="num-btn"
                    onClick={() => setCellValue(selR, selC, num)}
                  >
                    {num}
                  </button>
                ))}
                <button
                  type="button"
                  className="num-btn erase-btn"
                  onClick={() => setCellValue(selR, selC, 0)}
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
                  <span className="stat-label">Clues</span>
                  <span className="stat-val">{stats.clues}</span>
                </div>
                <div className="stat-box">
                  <span className="stat-label">Empty</span>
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
                <div className="stat-box">
                  <span className="stat-label">Steps</span>
                  <span className="stat-val">
                    {metrics ? metrics.steps.toLocaleString() : "—"}
                  </span>
                </div>
                <div className="stat-box">
                  <span className="stat-label">Backtracks</span>
                  <span className="stat-val">
                    {metrics ? metrics.backtracks.toLocaleString() : "—"}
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
