import { AlertCircle, CheckCircle2, X } from "lucide-react";

export default function ToastContainer({ toasts, onDismiss }) {
  if (toasts.length === 0) return null;

  return (
    <div className="toast-container" role="status" aria-live="polite">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`toast ${toast.type === "error" ? "toast--error" : ""}`}
        >
          {toast.type === "error" ? (
            <AlertCircle size={16} className="toast-icon" />
          ) : (
            <CheckCircle2 size={16} className="toast-icon" />
          )}
          <span className="toast-text">{toast.message}</span>
          <button
            type="button"
            className="toast-dismiss"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
