import { useCallback, useEffect, useState } from "react";
import {
  ArrowUpDown,
  Database,
  Download,
  ExternalLink,
  Globe,
  RefreshCw,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import {
  buildCsvDownloadUrl,
  clearProducts,
  fetchCategories,
  fetchProducts,
  fetchRuns,
  startScrape,
} from "./api/scraper";

function StarRating({ rating }) {
  return (
    <span className="stars" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          size={13}
          fill={i <= rating ? "#fbbf24" : "none"}
          stroke={i <= rating ? "#fbbf24" : "#475569"}
        />
      ))}
      <span className="rating-text">{rating} / 5</span>
    </span>
  );
}

export default function App() {
  const [categories, setCategories] = useState([{ id: "all", label: "All Books" }]);
  const [targetUrl, setTargetUrl] = useState("https://books.toscrape.com/");
  const [category, setCategory] = useState("all");
  const [pages, setPages] = useState(1);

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
  const [status, setStatus] = useState({
    tone: "idle",
    message: "Choose a category and page count, then click Scrape Now.",
  });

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
    fetchCategories()
      .then((data) => {
        if (data?.categories?.length) setCategories(data.categories);
        if (data?.target_url) setTargetUrl(data.target_url);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(loadData, 180);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  const handleScrape = async (event) => {
    event.preventDefault();
    setScraping(true);
    setStatus({ tone: "info", message: "Fetching and parsing live product listings…" });
    try {
      const res = await startScrape({ category, pages });
      setSelectedRunId("");
      setStatus({
        tone: "success",
        message: `${res.message} Saved to SQLite and ${res.saved_csv}.`,
      });
      await loadData();
    } catch (err) {
      setStatus({ tone: "error", message: err.message });
    } finally {
      setScraping(false);
    }
  };

  const handleClear = async () => {
    try {
      const res = await clearProducts();
      setSelectedRunId("");
      setStatus({ tone: "idle", message: res.message });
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
              <Globe size={22} />
            </div>
            <div>
              <p className="eyebrow">Task-05 · FastAPI + SQLAlchemy + CSV Export</p>
              <h1>E-Commerce Product Scraper</h1>
            </div>
          </div>

          <a
            href={targetUrl}
            target="_blank"
            rel="noreferrer"
            className="source-pill"
          >
            <Database size={13} />
            <span>books.toscrape.com</span>
            <ExternalLink size={12} />
          </a>
        </header>

        <form className="scrape-bar" onSubmit={handleScrape}>
          <div className="control-group">
            <label htmlFor="categorySelect">Category</label>
            <select
              id="categorySelect"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="control-group small">
            <label htmlFor="pagesInput">Pages (1–5)</label>
            <select
              id="pagesInput"
              value={pages}
              onChange={(event) => setPages(Number(event.target.value))}
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? "page" : "pages"}
                </option>
              ))}
            </select>
          </div>

          <div className="bar-actions">
            <button type="submit" className="btn btn-primary" disabled={scraping}>
              <RefreshCw size={15} className={scraping ? "spin" : ""} />
              {scraping ? "Scraping…" : "Scrape Now"}
            </button>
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
            <button
              type="button"
              className="btn btn-danger-ghost"
              disabled={totalAll === 0 || scraping}
              onClick={handleClear}
              title="Clear stored database records"
            >
              <Trash2 size={15} />
              Clear
            </button>
          </div>
        </form>

        <div className={`status-bar ${status.tone}`} role="status" aria-live="polite">
          <span>{status.message}</span>
        </div>

        <section className="stats-grid" aria-label="Scraper metrics">
          <div className="stat-card">
            <span className="stat-label">Products Shown</span>
            <span className="stat-val">{products.length}</span>
            <span className="stat-sub">{totalAll} total in SQLite</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Average Price</span>
            <span className="stat-val accent-teal">£{avgPrice.toFixed(2)}</span>
            <span className="stat-sub">Across filtered items</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Average Rating</span>
            <span className="stat-val accent-amber">{avgRating.toFixed(2)} / 5</span>
            <span className="stat-sub">Star rating mean</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Scrape Runs</span>
            <span className="stat-val accent-indigo">{runs.length}</span>
            <span className="stat-sub">Saved to products.csv</span>
          </div>
        </section>

        <section className="toolbar" aria-label="Filter products">
          <div className="search-wrap">
            <Search size={15} className="search-icon" aria-hidden="true" />
            <input
              type="text"
              placeholder="Search book title, category, or price…"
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
              <option value={5}>5 Stars Only</option>
            </select>

            <div className="sort-wrap">
              <ArrowUpDown size={14} className="sort-icon" aria-hidden="true" />
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                aria-label="Sort products"
              >
                <option value="newest">Newest Scraped</option>
                <option value="name_asc">Name (A–Z)</option>
                <option value="price_asc">Price (Low–High)</option>
                <option value="price_desc">Price (High–Low)</option>
                <option value="rating_desc">Rating (High–Low)</option>
              </select>
            </div>

            {runs.length > 0 && (
              <select
                value={selectedRunId}
                onChange={(event) => setSelectedRunId(event.target.value)}
                aria-label="Filter by scrape run"
              >
                <option value="">All Runs</option>
                {runs.map((run) => (
                  <option key={run.id} value={run.id}>
                    Run #{run.id} · {run.category} ({run.products_count})
                  </option>
                ))}
              </select>
            )}
          </div>
        </section>

        <main className="table-card">
          {loading ? (
            <div className="empty-state">Loading products from SQLite…</div>
          ) : products.length === 0 ? (
            <div className="empty-state">
              <p className="empty-title">No products yet</p>
              <p className="empty-sub">
                Click <strong>Scrape Now</strong> to extract book names, prices, and ratings from{" "}
                <code>books.toscrape.com</code> into SQLite and <code>products.csv</code>.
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
                    <th>Availability</th>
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
                      <td>
                        <span className="avail-text">{item.availability}</span>
                      </td>
                      <td className="align-right">
                        <a
                          href={item.product_url}
                          target="_blank"
                          rel="noreferrer"
                          className="ext-link"
                          title="Open product page"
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
