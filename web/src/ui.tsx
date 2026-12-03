/**
 * Component primitives for the Recon screen.
 *
 * The brief asks for beui Pro. Its registry isn't reachable from the build sandbox,
 * so these are thin stand-ins with the same roles. Every screen component imports
 * from this one module, so swapping in beui Pro means replacing this file.
 */
import clsx from "clsx";
import { ChevronDown } from "lucide-react";
import { useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import type { Decision } from "./api";

export const DECISION_COLOR: Record<Decision, string> = {
  allow: "var(--color-allow)",
  nudge: "var(--color-nudge)",
  coach: "var(--color-coach)",
  block: "var(--color-block)",
};
export const DECISION_WORD: Record<Decision, string> = { allow: "Allowed", nudge: "Nudged", coach: "Coached", block: "Blocked" };

export function Button({ className, ...p }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...p}
      className={clsx(
        "rounded-md bg-ink px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-coach disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
    />
  );
}

export function Chip({ active, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      {...p}
      aria-pressed={active}
      className={clsx(
        "rounded-full px-2.5 py-1 text-[13px] transition-colors",
        active ? "bg-ink text-white" : "bg-transparent text-ink-soft hover:bg-white hover:text-ink",
        className,
      )}
    />
  );
}

const field = "w-full rounded-md border border-rule bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-faint";
export const TextField = ({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={clsx(field, className)} />;
export const TextArea = ({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <textarea {...p} className={clsx(field, "resize-y font-serif text-[15px] leading-relaxed", className)} />
);

export function Badge({ decision, className }: { decision: Decision; className?: string }) {
  return (
    <span className={clsx("inline-flex items-center gap-1.5 text-[13px] font-medium", className)} style={{ color: DECISION_COLOR[decision] }}>
      <span className="size-2 rounded-full" style={{ background: DECISION_COLOR[decision] }} />
      {DECISION_WORD[decision]}
    </span>
  );
}

export function Collapsible({ title, children, defaultOpen = false }: { title: ReactNode; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div>
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex items-center gap-1 text-[13px] text-ink-soft hover:text-ink">
        <ChevronDown className={clsx("size-4 transition-transform", !open && "-rotate-90")} />
        {title}
      </button>
      {open && <div className="mt-2">{children}</div>}
    </div>
  );
}
