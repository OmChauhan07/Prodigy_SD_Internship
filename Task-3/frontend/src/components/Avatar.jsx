import { getAvatarTone, getInitials } from "../utils/format";

export default function Avatar({ name, size = "md" }) {
  const tone = getAvatarTone(name);
  return (
    <span
      className={`avatar avatar--${size}`}
      style={{ backgroundColor: tone.bg, color: tone.fg }}
      aria-hidden="true"
    >
      {getInitials(name)}
    </span>
  );
}
