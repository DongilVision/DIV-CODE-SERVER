type Tone = "success" | "warning" | "neutral" | "accent" | "danger";

const TONE_BY_STATUS: Record<string, Tone> = {
  ACTIVE: "success",
  PLANNED: "accent",
  CLOSED: "neutral",
  DISABLED: "danger",
};

export function StatusBadge({ status, label }: { status: string; label: string }) {
  return (
    <span className={`badge badge--${TONE_BY_STATUS[status] ?? "neutral"}`}>
      <span className="badge__dot" aria-hidden />
      {label}
    </span>
  );
}
