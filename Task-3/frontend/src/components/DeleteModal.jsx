import { useEffect, useState } from "react";
import { Loader2, Trash2, X } from "lucide-react";

export default function DeleteModal({ contact, onClose, onConfirm }) {
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setDeleting(false);
  }, [contact]);

  useEffect(() => {
    if (!contact) return;
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !deleting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [contact, deleting, onClose]);

  if (!contact) return null;

  const handleConfirm = async () => {
    setDeleting(true);
    try {
      await onConfirm(contact);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      aria-describedby="delete-modal-desc"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !deleting) {
          onClose();
        }
      }}
    >
      <div className="modal-panel modal-panel--compact">
        <div className="modal-header modal-header--delete">
          <div className="delete-icon-badge" aria-hidden="true">
            <Trash2 size={18} />
          </div>
          <div>
            <h2 id="delete-modal-title">Delete contact?</h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={deleting}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" id="delete-modal-desc">
          <p>
            Are you sure you want to permanently remove{" "}
            <strong>{contact.name}</strong> ({contact.email}) from your
            contacts? This action cannot be undone.
          </p>
        </div>

        <div className="modal-footer modal-footer--padded">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={deleting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={handleConfirm}
            disabled={deleting}
          >
            {deleting && <Loader2 size={15} className="spinner" />}
            Delete contact
          </button>
        </div>
      </div>
    </div>
  );
}
