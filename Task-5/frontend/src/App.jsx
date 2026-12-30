import { useCallback, useEffect, useState } from "react";
import {
  ArrowUpDown,
  Download,
  ExternalLink,
  Globe,
  Link2,
  Plus,
  RefreshCw,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import {
  buildCsvDownloadUrl,
  clearProducts,
  fetchExamples,
  fetchProducts,
  fetchRuns,
  startScrape,
} from "./api/scraper";

function StarRating({ rating }) {
  if (!rating) {
    return <span className="rating-text">N/A</span>;
  }
  return (
    <span className="stars" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          size={13}
          fill={i <= rating ? "#92745b" : "none"}
          stroke={i <= rating ? "#92745b" : "#c092ad"}
        />
      ))}
      <span className="rating-text">{rating} / 5</span>
    </span>
  );
}

function shortChipLabel(label) {
  return label
    .replace("Books to Scrape — ", "Books · ")
    .replace("WebScraper.io — ", "")
    .replace("Quotes to Scrape — ", "Quotes · ");
}

export default function App() {
  const [examples, setExamples] = useState([]);
  const [targetUrl, setTargetUrl] = useState("");
  const [pages, setPages] = useState(1);
  const [showUrlPrompt, setShowUrlPrompt] = useState(true);

  const [products, setProducts] = useState([]);
  const [runs, setRuns] = useState([]);
  const [totalAll, setTotalAll] = useState(0);
  const [avgPrice, setAvgPrice] = useState(0);
  const [avgRating, setAvgRating] = useState(0);

  const [search, setSearch] = useState("");
  const [minRating, setMinRating] = useState(0);
  const [sort, setSort] = useState("newest");
  const [selectedRunId, setSelectedRunId] = useState("");

  const [scraping, setScraping] = useState(false);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const [prodData, runsData] = await Promise.all([
        fetchProducts({ search, minRating, sort, runId: selectedRunId }),
        fetchRuns(),
      ]);
      setProducts(prodData.products || []);
      setTotalAll(prodData.total_all ?? 0);
      setAvgPrice(prodData.avg_price ?? 0);
      setAvgRating(prodData.avg_rating ?? 0);
      setRuns(runsData.runs || []);
    } catch (err) {
      setStatus({ tone: "error", message: err.message });
    } finally {
      setLoading(false);
    }
  }, [search, minRating, sort, selectedRunId]);

  useEffect(() => {
    fetchExamples()
      .then((data) => {
        if (Array.isArray(data?.examples)) {
          setExamples(data.examples);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(loadData, 180);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  const executeScrape = async (urlToScrape) => {
    const trimmed = urlToScrape.trim();
    if (!trimmed) {
      setStatus({ tone: "error", message: "Please enter a website URL first." });
      return;
    }
    setTargetUrl(trimmed);
    setScraping(true);
    setStatus({ tone: "info", message: `Extracting data from ${trimmed}…` });
    try {
      const res = await startScrape({ url: trimmed, pages });
      setSelectedRunId(String(res.run.id));
      setShowUrlPrompt(false);
      setStatus({
        tone: "success",
        message: `${res.message} Saved to SQLite & ${res.saved_csv}.`,
      });
      await loadData();
    } catch (err) {
      setStatus({ tone: "error", message: err.message });
    } finally {
      setScraping(false);
    }
  };

  const handleFormSubmit = (event) => {
    event.preventDefault();
    executeScrape(targetUrl);
  };

  const handleClear = async () => {
    try {
      const res = await clearProducts();
      setSelectedRunId("");
      setShowUrlPrompt(true);
      setStatus({ tone: "info", message: res.message });
      await loadData();
    } catch (err) {
      setStatus({ tone: "error", message: err.message });
    }
  };

  const csvUrl = buildCsvDownloadUrl({ search, minRating, sort, runId: selectedRunId });

  return (
    <div className="app-shell">
      <div className="app-container">
        <header className="header">
          <div className="brand">
            <div className="brand-icon" aria-hidden="true">
              <Globe size={20} />
            </div>
            <div>
              <p className="eyebrow">Task-05 · Web Scraper</p>
              <h1>Product Extractor</h1>
            </div>
          </div>

          <div className="header-actions">
            {!showUrlPrompt && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setShowUrlPrompt(true)}
              >
                <Plus size={15} />
                New URL
              </button>
            )}
            <a
              href={csvUrl}
              className={`btn btn-secondary ${products.length === 0 ? "disabled-link" : ""}`}
              aria-disabled={products.length === 0}
              onClick={(event) => {
                if (products.length === 0) event.preventDefault();
              }}
            >
              <Download size={15} />
              Export CSV
            </a>
          </div>
        </header>

        {showUrlPrompt && (
          <section className="prompt-card" aria-label="Website URL prompt">
            <div className="prompt-head">
              <label htmlFor="scrapeUrlInput" className="prompt-title">
                <Link2 size={16} />
                Paste a website URL to extract products
              </label>
              {totalAll > 0 && (
                <button
                  type="button"
                  className="close-prompt-btn"
                  onClick={() => setShowUrlPrompt(false)}
                  aria-label="Hide URL prompt"
                  title="Collapse"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            <form className="url-form" onSubmit={handleFormSubmit}>
              <div className="url-input-wrap">
                <Globe size={15} className="url-icon" aria-hidden="true" />
                <input
                  id="scrapeUrlInput"
                  type="text"
                  placeholder="https://books.toscrape.com/"
                  value={targetUrl}
                  onChange={(event) => setTargetUrl(event.target.value)}
                  disabled={scraping}
                  autoFocus
                />
              </div>

              <select
                className="pages-select"
                value={pages}
                onChange={(event) => setPages(Number(event.target.value))}
                disabled={scraping}
                aria-label="Pages to scrape"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? "page" : "pages"}
                  </option>
                ))}
              </select>

              <button type="submit" className="btn btn-primary" disabled={scraping}>
                <RefreshCw size={14} className={scraping ? "spin" : ""} />
                {scraping ? "Extracting…" : "Extract"}
              </button>
            </form>

            {examples.length > 0 && (
              <div className="chips-row" role="group" aria-label="Example URLs">
                <span className="chips-label">Try example:</span>
                {examples.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    title={`${ex.label} — ${ex.url}`}
                    className={`example-chip ${targetUrl === ex.url ? "active" : ""}`}
                    disabled={scraping}
                    onClick={() => executeScrape(ex.url)}
                  >
                    {shortChipLabel(ex.label)}
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {status && (
          <div className={`status-bar ${status.tone}`} role="status" aria-live="polite">
            <span className="status-text">{status.message}</span>
            <button
              type="button"
              className="status-dismiss"
              onClick={() => setStatus(null)}
              aria-label="Dismiss message"
            >
              <X size={14} />
            </button>
          </div>
        )}

        <section className="stats-grid" aria-label="Scraper metrics">
          <div className="stat-card">
            <span className="stat-label">Items Shown</span>
            <span className="stat-val">{products.length}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Avg Price</span>
            <span className="stat-val">{avgPrice.toFixed(2)}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Avg Rating</span>
            <span className="stat-val">{avgRating.toFixed(2)} / 5</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Saved Runs</span>
            <span className="stat-val">{runs.length}</span>
          </div>
        </section>

        <section className="toolbar" aria-label="Filter products">
          <div className="search-wrap">
            <Search size={15} className="search-icon" aria-hidden="true" />
            <input
              type="text"
              placeholder="Search name, category, or price…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <div className="filters">
            <select
              value={minRating}
              onChange={(event) => setMinRating(Number(event.target.value))}
              aria-label="Minimum rating"
            >
              <option value={0}>All Ratings</option>
              <option value={3}>3+ Stars</option>
              <option value={4}>4+ Stars</option>
              <option value={5}>5 Stars</option>
            </select>

            <div className="sort-wrap">
              <ArrowUpDown size={14} className="sort-icon" aria-hidden="true" />
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                aria-label="Sort products"
              >
                <option value="newest">Newest</option>
                <option value="name_asc">Name A–Z</option>
                <option value="price_asc">Price ↑</option>
                <option value="price_desc">Price ↓</option>
                <option value="rating_desc">Rating ↓</option>
              </select>
            </div>

            {runs.length > 0 && (
              <select
                value={selectedRunId}
                onChange={(event) => setSelectedRunId(event.target.value)}
                aria-label="Filter by run"
              >
                <option value="">All Runs</option>
                {runs.map((run) => (
                  <option key={run.id} value={run.id}>
                    Run #{run.id} · {run.category}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              className="btn btn-danger-ghost"
              disabled={totalAll === 0 || scraping}
              onClick={handleClear}
              title="Clear stored records"
            >
              <Trash2 size={14} />
              Clear
            </button>
          </div>
        </section>

        <main className="table-card">
          {loading ? (
            <div className="empty-state">Loading products…</div>
          ) : products.length === 0 ? (
            <div className="empty-state">
              <p className="empty-title">No extracted items yet</p>
              <p className="empty-sub">
                Paste a website URL above or click any example chip to start.
              </p>
            </div>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Price</th>
                    <th>Rating</th>
                    <th>Category</th>
                    <th>Info</th>
                    <th className="align-right">Link</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((item) => (
                    <tr key={item.id}>
                      <td className="product-name">{item.name}</td>
                      <td>
                        <span className="price-pill">{item.price}</span>
                      </td>
                      <td>
                        <StarRating rating={item.rating} />
                      </td>
                      <td>
                        <span className="cat-badge">{item.category}</span>
                      </td>
                      <td className="avail-text">{item.availability}</td>
                      <td className="align-right">
                        <a
                          href={item.product_url}
                          target="_blank"
                          rel="noreferrer"
                          className="ext-link"
                        >
                          View <ExternalLink size={12} />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
