import { useEffect, useRef, useState } from "react";
import { AlertCircle, Loader2, Mail, Phone, User, X } from "lucide-react";
import { validateContactForm } from "../utils/format";

export default function ContactModal({
  isOpen,
  mode,
  initialContact,
  onClose,
  onSubmit,
}) {
  const [values, setValues] = useState({ name: "", phone: "", email: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const nameInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    if (mode === "edit" && initialContact) {
      setValues({
        name: initialContact.name || "",
        phone: initialContact.phone || "",
        email: initialContact.email || "",
      });
    } else {
      setValues({ name: "", phone: "", email: "" });
    }
    setErrors({});
    setFormError("");
    setSubmitting(false);

    const timer = window.setTimeout(() => {
      nameInputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [isOpen, mode, initialContact]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !submitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  const isEdit = mode === "edit";

  const handleChange = (field) => (event) => {
    const nextValue = event.target.value;
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (formError) setFormError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const clientErrors = validateContactForm(values);
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }

    setSubmitting(true);
    setFormError("");
    try {
      await onSubmit({
        name: values.name.trim(),
        phone: values.phone.trim(),
        email: values.email.trim(),
      });
    } catch (err) {
      if (err?.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
        setErrors(err.fieldErrors);
      } else {
        setFormError(err?.message || "Something went wrong. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-modal-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div className="modal-panel">
        <div className="modal-header">
          <div>
            <h2 id="contact-modal-title">
              {isEdit ? "Edit contact" : "New contact"}
            </h2>
            <p className="modal-subtitle">
              {isEdit
                ? "Update the contact details below."
                : "Enter name, phone number, and email address."}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        <form className="modal-form" onSubmit={handleSubmit} noValidate>
          {formError && (
            <div className="form-error-banner" role="alert">
              <AlertCircle size={16} />
              <span>{formError}</span>
            </div>
          )}

          <div className="form-field">
            <label htmlFor="contact-name">Full name</label>
            <div className="input-with-icon">
              <User size={16} className="field-icon" aria-hidden="true" />
              <input
                ref={nameInputRef}
                id="contact-name"
                type="text"
                autoComplete="name"
                placeholder="e.g. Priya Sharma"
                value={values.name}
                onChange={handleChange("name")}
                className={`form-input ${errors.name ? "is-invalid" : ""}`}
                disabled={submitting}
                maxLength={100}
              />
            </div>
            {errors.name && <span className="field-error">{errors.name}</span>}
          </div>

          <div className="form-field">
            <label htmlFor="contact-phone">Phone number</label>
            <div className="input-with-icon">
              <Phone size={16} className="field-icon" aria-hidden="true" />
              <input
                id="contact-phone"
                type="tel"
                autoComplete="tel"
                placeholder="e.g. +91 98765 43210"
                value={values.phone}
                onChange={handleChange("phone")}
                className={`form-input ${errors.phone ? "is-invalid" : ""}`}
                disabled={submitting}
                maxLength={25}
              />
            </div>
            {errors.phone && <span className="field-error">{errors.phone}</span>}
          </div>

          <div className="form-field">
            <label htmlFor="contact-email">Email address</label>
            <div className="input-with-icon">
              <Mail size={16} className="field-icon" aria-hidden="true" />
              <input
                id="contact-email"
                type="email"
                autoComplete="email"
                placeholder="e.g. priya.sharma@example.com"
                value={values.email}
                onChange={handleChange("email")}
                className={`form-input ${errors.email ? "is-invalid" : ""}`}
                disabled={submitting}
              />
            </div>
            {errors.email && <span className="field-error">{errors.email}</span>}
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting && <Loader2 size={15} className="spinner" />}
              {isEdit ? "Save changes" : "Add contact"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
