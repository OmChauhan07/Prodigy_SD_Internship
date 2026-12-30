const AVATAR_TONES = [
  { bg: "#E6F4F1", fg: "#0F766E" }, // Teal
  { bg: "#E8F1FA", fg: "#1D4ED8" }, // Sky Indigo
  { bg: "#FAECE6", fg: "#B45309" }, // Terracotta Amber
  { bg: "#F2EAF8", fg: "#6D28D9" }, // Muted Plum
  { bg: "#EAF4EA", fg: "#15803D" }, // Sage
  { bg: "#FCEBF0", fg: "#BE185D" }, // Dusty Rose
  { bg: "#EEF0F8", fg: "#4338CA" }, // Slate Indigo
  { bg: "#F5F0E1", fg: "#92400E" }, // Warm Sand
];

export function getInitials(name = "") {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getAvatarTone(name = "") {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) % 100000;
  }
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
}

export function formatUpdatedDate(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isSameDay) {
    return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }

  return date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
    year: date.getFullYear() === now.getFullYear() ? undefined : "numeric",
  });
}

const PHONE_ALLOWED_RE = /^[0-9+\-().\s]+$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateContactForm(values) {
  const errors = {};
  const name = (values.name || "").trim();
  const phone = (values.phone || "").trim();
  const email = (values.email || "").trim();

  if (!name) {
    errors.name = "Please enter a full name.";
  } else if (name.length > 100) {
    errors.name = "Name must be 100 characters or fewer.";
  }

  if (!phone) {
    errors.phone = "Please enter a phone number.";
  } else if (!PHONE_ALLOWED_RE.test(phone)) {
    errors.phone = "Use only digits, spaces, +, -, parentheses, or dots.";
  } else {
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 7 || digits.length > 15) {
      errors.phone = "Phone number must contain between 7 and 15 digits.";
    }
  }

  if (!email) {
    errors.email = "Please enter an email address.";
  } else if (!EMAIL_RE.test(email)) {
    errors.email = "Please enter a valid email address.";
  }

  return errors;
}
