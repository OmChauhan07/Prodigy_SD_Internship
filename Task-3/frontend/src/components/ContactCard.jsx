import { Check, Copy, Mail, Pencil, Phone, Trash2 } from "lucide-react";
import Avatar from "./Avatar";
import { formatUpdatedDate } from "../utils/format";

export default function ContactCard({
  contact,
  copiedKey,
  onCopy,
  onEdit,
  onDelete,
}) {
  const phoneKey = `${contact.id}-phone`;
  const emailKey = `${contact.id}-email`;

  return (
    <article className="contact-card">
      <div className="contact-card-header">
        <div className="contact-card-identity">
          <Avatar name={contact.name} size="md" />
          <div className="contact-card-name-wrap">
            <h3 className="contact-name" title={contact.name}>
              {contact.name}
            </h3>
            <p className="contact-updated">
              Updated {formatUpdatedDate(contact.updated_at)}
            </p>
          </div>
        </div>

        <div className="contact-card-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => onEdit(contact)}
            aria-label={`Edit ${contact.name}`}
            title="Edit contact"
          >
            <Pencil size={15} />
          </button>
          <button
            type="button"
            className="icon-btn icon-btn--danger"
            onClick={() => onDelete(contact)}
            aria-label={`Delete ${contact.name}`}
            title="Delete contact"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      <div className="contact-card-details">
        <div className="detail-row">
          <a
            href={`tel:${contact.phone.replace(/\s+/g, "")}`}
            className="detail-link detail-link--phone"
            title={contact.phone}
          >
            <Phone size={15} className="detail-icon" aria-hidden="true" />
            <span>{contact.phone}</span>
          </a>
          <button
            type="button"
            className={`icon-btn ${copiedKey === phoneKey ? "icon-btn--copied" : ""}`}
            onClick={() => onCopy(contact.phone, phoneKey, "Phone number")}
            aria-label={`Copy phone number for ${contact.name}`}
            title="Copy phone number"
          >
            {copiedKey === phoneKey ? <Check size={14} /> : <Copy size={14} />}
          </button>
        </div>

        <div className="detail-row">
          <a
            href={`mailto:${contact.email}`}
            className="detail-link"
            title={contact.email}
          >
            <Mail size={15} className="detail-icon" aria-hidden="true" />
            <span>{contact.email}</span>
          </a>
          <button
            type="button"
            className={`icon-btn ${copiedKey === emailKey ? "icon-btn--copied" : ""}`}
            onClick={() => onCopy(contact.email, emailKey, "Email address")}
            aria-label={`Copy email address for ${contact.name}`}
            title="Copy email address"
          >
            {copiedKey === emailKey ? <Check size={14} /> : <Copy size={14} />}
          </button>
        </div>
      </div>
    </article>
  );
}
