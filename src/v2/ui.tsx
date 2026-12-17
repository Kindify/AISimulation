/** Small shared pieces of the version 2 screens. All styling is in v2.css. */
import { useEffect, useRef } from "react";
import type { CSSProperties, ReactNode } from "react";

/** Sets the colour a role's cards and chips use. */
export const roleColour = (role?: string): CSSProperties | undefined =>
  role ? ({ "--c": `var(--${role})` } as CSSProperties) : undefined;

/** Public and institution levels, worst to best. Always shown beside the words, never alone. */
export const LEVEL_COLOURS = ["#ef4444", "#f97316", "#f59e0b", "#10b981", "#06b6d4"];

/** A screen's heading. Takes focus when the screen opens, so a screen reader starts there. */
export function Heading({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    ref.current?.focus({ preventScroll: true });
  }, []);
  return <h1 ref={ref} tabIndex={-1}>{children}</h1>;
}

export function Seat({ role, name, line }: { role: string; name: string; line?: string }) {
  return <div className="seat" style={roleColour(role)}><b>{name}</b>{line && <span>{line}</span>}</div>;
}

export function ItemCard({ role, text }: { role: string; text: string }) {
  return <div className="card role" style={roleColour(role)}><p className="body">{text}</p></div>;
}

export function Button({ kind, onClick, disabled, children }: {
  kind: "primary" | "quiet" | "link"; onClick: () => void; disabled?: boolean; children: ReactNode;
}) {
  return <button type="button" className={`btn ${kind}`} onClick={onClick} disabled={disabled}>{children}</button>;
}

/** A real radio input, drawn as a chip. `name` groups it with the others. */
export function RadioChip({ name, label, hint, role, checked, onPick }: {
  name: string; label: string; hint?: string; role?: string; checked: boolean; onPick: () => void;
}) {
  return (
    <label className={`chip${checked ? " on" : ""}`} style={roleColour(role)}>
      <input type="radio" className="sr" name={name} checked={checked} onChange={onPick} aria-describedby={hint} />
      {label}
    </label>
  );
}

export function ResultCard({ label, text, level }: { label: string; text: string; level: number }) {
  return (
    <div className="card result" style={{ "--lv": LEVEL_COLOURS[level] } as CSSProperties}>
      <h3>{label}</h3>
      <p>{text}</p>
    </div>
  );
}
