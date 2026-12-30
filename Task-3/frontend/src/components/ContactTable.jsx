import { Check, Copy, Pencil, Trash2 } from "lucide-react";
import Avatar from "./Avatar";
import { formatUpdatedDate } from "../utils/format";

export default function ContactTable({
  contacts,
  copiedKey,
  onCopy,
  onEdit,
  onDelete,
}) {
  return (
    <div className="table-card">
      <table className="contacts-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Phone</th>
            <th>Email</th>
            <th>Updated</th>
            <th className="table-actions-col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {contacts.map((contact) => {
            const phoneKey = `${contact.id}-phone`;
            const emailKey = `${contact.id}-email`;
            return (
              <tr key={contact.id}>
                <td>
                  <div className="table-name-cell">
                    <Avatar name={contact.name} size="sm" />
                    <span title={contact.name}>{contact.name}</span>
                  </div>
                </td>
                <td>
                  <div className="table-copy-cell">
                    <a
                      href={`tel:${contact.phone.replace(/\s+/g, "")}`}
                      className="table-link table-link--phone"
                    >
                      {contact.phone}
                    </a>
                    <button
                      type="button"
                      className={`icon-btn ${copiedKey === phoneKey ? "icon-btn--copied" : ""}`}
                      onClick={() => onCopy(contact.phone, phoneKey, "Phone number")}
                      aria-label={`Copy phone number for ${contact.name}`}
                      title="Copy phone number"
                    >
                      {copiedKey === phoneKey ? <Check size={13} /> : <Copy size={13} />}
                    </button>
                  </div>
                </td>
                <td>
                  <div className="table-copy-cell">
                    <a
                      href={`mailto:${contact.email}`}
                      className="table-link"
                      title={contact.email}
                    >
                      {contact.email}
                    </a>
                    <button
                      type="button"
                      className={`icon-btn ${copiedKey === emailKey ? "icon-btn--copied" : ""}`}
                      onClick={() => onCopy(contact.email, emailKey, "Email address")}
                      aria-label={`Copy email address for ${contact.name}`}
                      title="Copy email address"
                    >
                      {copiedKey === emailKey ? <Check size={13} /> : <Copy size={13} />}
                    </button>
                  </div>
                </td>
                <td className="table-date">
                  {formatUpdatedDate(contact.updated_at)}
                </td>
                <td className="table-actions-col">
                  <div className="table-actions">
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
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
