import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowUpDown,
  ContactRound,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  Search,
  UserPlus,
  X,
} from "lucide-react";
import {
  createContact,
  deleteContact,
  fetchContacts,
  updateContact,
} from "./api/contacts";
import ContactCard from "./components/ContactCard";
import ContactModal from "./components/ContactModal";
import ContactTable from "./components/ContactTable";
import DeleteModal from "./components/DeleteModal";
import ToastContainer from "./components/Toast";

const VIEW_STORAGE_KEY = "task3-contacts-view";

function LoadingSkeleton() {
  return (
    <div className="contacts-grid" aria-busy="true" aria-label="Loading contacts">
      {[0, 1, 2, 3, 4, 5].map((item) => (
        <div key={item} className="skeleton-card">
          <div className="skeleton-top">
            <div className="skeleton-block skeleton-circle" />
            <div className="skeleton-lines">
              <div className="skeleton-block" style={{ height: 15, width: "62%" }} />
              <div className="skeleton-block" style={{ height: 11, width: "38%" }} />
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, paddingTop: 12, borderTop: "1px solid var(--border)" }}>
            <div className="skeleton-block" style={{ height: 14, width: "74%" }} />
            <div className="skeleton-block" style={{ height: 14, width: "86%" }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function App() {
  const [contacts, setContacts] = useState([]);
  const [totalAll, setTotalAll] = useState(0);
  const [storageFile, setStorageFile] = useState("contacts.db");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sort, setSort] = useState("name_asc");
  const [viewMode, setViewMode] = useState(() => {
    try {
      return window.localStorage.getItem(VIEW_STORAGE_KEY) === "list" ? "list" : "grid";
    } catch {
      return "grid";
    }
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [modalState, setModalState] = useState({
    open: false,
    mode: "create",
    contact: null,
  });
  const [contactToDelete, setContactToDelete] = useState(null);
  const [copiedKey, setCopiedKey] = useState("");
  const [toasts, setToasts] = useState([]);

  const searchInputRef = useRef(null);
  const copyTimerRef = useRef(null);
  const hasLoadedOnceRef = useRef(false);

  const pushToast = useCallback((message, type = "success") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, viewMode);
    } catch {
      // Ignore storage errors in private browsing modes.
    }
  }, [viewMode]);

  const loadContacts = useCallback(
    async ({ signal } = {}) => {
      if (!hasLoadedOnceRef.current) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }
      setError("");
      try {
        const data = await fetchContacts({
          search: debouncedSearch,
          sort,
          signal,
        });
        setContacts(data.contacts || []);
        setTotalAll(typeof data.total_all === "number" ? data.total_all : (data.contacts || []).length);
        if (data.storage_file) setStorageFile(data.storage_file);
        hasLoadedOnceRef.current = true;
      } catch (err) {
        if (err?.name === "AbortError") return;
        setError(err?.message || "Failed to load contacts.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [debouncedSearch, sort]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadContacts({ signal: controller.signal });
    return () => controller.abort();
  }, [loadContacts]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      const target = event.target;
      const isTyping =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable;

      if (modalState.open || contactToDelete || isTyping) return;

      if (event.key === "/") {
        event.preventDefault();
        searchInputRef.current?.focus();
      } else if (event.key.toLowerCase() === "n" && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        setModalState({ open: true, mode: "create", contact: null });
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [modalState.open, contactToDelete]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleOpenCreate = () => {
    setModalState({ open: true, mode: "create", contact: null });
  };

  const handleOpenEdit = (contact) => {
    setModalState({ open: true, mode: "edit", contact });
  };

  const handleCloseModal = () => {
    setModalState((prev) => ({ ...prev, open: false }));
  };

  const handleSaveContact = async (payload) => {
    if (modalState.mode === "edit" && modalState.contact) {
      const updated = await updateContact(modalState.contact.id, payload);
      handleCloseModal();
      await loadContacts();
      pushToast(`Updated ${updated.name}`);
    } else {
      const created = await createContact(payload);
      handleCloseModal();
      await loadContacts();
      pushToast(`Added ${created.name}`);
    }
  };

  const handleConfirmDelete = async (contact) => {
    try {
      await deleteContact(contact.id);
      setContactToDelete(null);
      await loadContacts();
      pushToast(`Deleted ${contact.name}`);
    } catch (err) {
      setContactToDelete(null);
      pushToast(err?.message || "Could not delete contact.", "error");
    }
  };

  const handleCopy = async (value, key, label) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedKey(""), 1600);
      pushToast(`${label} copied`);
    } catch {
      pushToast("Could not access clipboard.", "error");
    }
  };

  const isFiltering = Boolean(debouncedSearch.trim());

  return (
    <div className="app-shell">
      <div className="app-container">
        <header className="app-header">
          <div className="brand-group">
            <div className="brand-icon" aria-hidden="true">
              <ContactRound size={22} strokeWidth={2} />
            </div>
            <div>
              <div className="title-row">
                <h1>Contacts</h1>
                <span className="count-pill" aria-label={`${totalAll} total contacts`}>
                  {totalAll}
                </span>
              </div>
              <p className="subtitle-row">
                <span
                  className={`status-dot ${error ? "status-dot--offline" : ""}`}
                  aria-hidden="true"
                />
                <span>
                  {error
                    ? "Backend disconnected"
                    : `Persisted locally in ${storageFile}`}
                </span>
              </p>
            </div>
          </div>

          <div className="header-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleOpenCreate}
              disabled={Boolean(error)}
            >
              <Plus size={16} strokeWidth={2.4} />
              New Contact
            </button>
          </div>
        </header>

        {error && (
          <div className="error-banner" role="alert">
            <div className="error-banner-content">
              <AlertTriangle size={18} />
              <span>{error}</span>
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => loadContacts()}
            >
              <RefreshCw size={14} />
              Retry
            </button>
          </div>
        )}

        <section className="toolbar" aria-label="Search and view controls">
          <div className="search-box">
            <Search size={16} className="search-icon" aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="text"
              className="search-input"
              placeholder="Search name, phone, or email..."
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              aria-label="Search contacts"
            />
            {searchInput ? (
              <button
                type="button"
                className="icon-btn search-clear"
                onClick={() => {
                  setSearchInput("");
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            ) : (
              <span className="search-kbd" aria-hidden="true">
                /
              </span>
            )}
          </div>

          <div className="toolbar-controls">
            <div className="sort-wrapper">
              <ArrowUpDown size={14} className="sort-icon" aria-hidden="true" />
              <select
                className="sort-select"
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                aria-label="Sort contacts"
              >
                <option value="name_asc">Name (A–Z)</option>
                <option value="name_desc">Name (Z–A)</option>
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
              </select>
            </div>

            <div className="view-toggle" role="group" aria-label="View mode">
              <button
                type="button"
                className={`view-toggle-btn ${viewMode === "grid" ? "is-active" : ""}`}
                onClick={() => setViewMode("grid")}
                aria-pressed={viewMode === "grid"}
                aria-label="Grid view"
                title="Grid view"
              >
                <LayoutGrid size={16} />
              </button>
              <button
                type="button"
                className={`view-toggle-btn ${viewMode === "list" ? "is-active" : ""}`}
                onClick={() => setViewMode("list")}
                aria-pressed={viewMode === "list"}
                aria-label="List view"
                title="List view"
              >
                <List size={16} />
              </button>
            </div>
          </div>
        </section>

        {isFiltering && !loading && !error && (
          <p className="results-meta">
            Showing <strong>{contacts.length}</strong> of {totalAll}{" "}
            {totalAll === 1 ? "contact" : "contacts"} for &ldquo;{debouncedSearch.trim()}&rdquo;
            {refreshing ? " · updating…" : ""}
          </p>
        )}

        <main>
          {loading ? (
            <LoadingSkeleton />
          ) : error && contacts.length === 0 ? null : contacts.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon" aria-hidden="true">
                {isFiltering ? <Search size={24} /> : <UserPlus size={24} />}
              </div>
              <h2>{isFiltering ? "No matching contacts" : "Your contact list is empty"}</h2>
              <p>
                {isFiltering
                  ? `We couldn't find any contact matching "${debouncedSearch.trim()}". Try another search term or clear the filter.`
                  : "Add your first contact to store their name, phone number, and email address safely."}
              </p>
              {isFiltering ? (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setSearchInput("")}
                >
                  Clear search
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleOpenCreate}
                >
                  <Plus size={16} />
                  Add first contact
                </button>
              )}
            </div>
          ) : viewMode === "grid" ? (
            <div className="contacts-grid">
              {contacts.map((contact) => (
                <ContactCard
                  key={contact.id}
                  contact={contact}
                  copiedKey={copiedKey}
                  onCopy={handleCopy}
                  onEdit={handleOpenEdit}
                  onDelete={setContactToDelete}
                />
              ))}
            </div>
          ) : (
            <ContactTable
              contacts={contacts}
              copiedKey={copiedKey}
              onCopy={handleCopy}
              onEdit={handleOpenEdit}
              onDelete={setContactToDelete}
            />
          )}
        </main>
      </div>

      <ContactModal
        isOpen={modalState.open}
        mode={modalState.mode}
        initialContact={modalState.contact}
        onClose={handleCloseModal}
        onSubmit={handleSaveContact}
      />

      <DeleteModal
        contact={contactToDelete}
        onClose={() => setContactToDelete(null)}
        onConfirm={handleConfirmDelete}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
