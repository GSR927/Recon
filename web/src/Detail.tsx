import clsx from "clsx";
import { Check, X } from "lucide-react";
import type { ReactNode } from "react";
import { useEvent, type ReconResult } from "./api";
import { Markdown } from "./markdown";
import { useUi } from "./store";
import { Collapsible, DECISION_COLOR, DECISION_WORD } from "./ui";

export function Detail() {
  const id = useUi((s) => s.selectedId);
  const { data: r, isLoading, isError } = useEvent(id);

  if (!id) return <Empty>Pick a request on the left to see what Recon did with it, and why.</Empty>;
  if (isLoading) return <Empty>Loading…</Empty>;
  if (isError || !r) return <Empty>That request couldn't be loaded. It may have been removed from the audit log.</Empty>;
  return <Trace r={r} />;
}

const Empty = ({ children }: { children: ReactNode }) => (
  <div className="grid h-full place-items-center p-10"><p className="max-w-sm text-center text-ink-soft">{children}</p></div>
);

function Trace({ r }: { r: ReconResult }) {
  const name = r.user.charAt(0).toUpperCase() + r.user.slice(1);
  return (
    <article key={r.id} className="mx-auto max-w-3xl space-y-10 px-6 py-10 lg:px-12">
      <section className="space-y-3">
        <p className="text-sm text-ink-soft">{name} asked on {new Date(r.ts).toLocaleString([], { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</p>
        <blockquote className="font-serif text-[26px] leading-snug text-ink">{r.request}</blockquote>
        {(r.context?.service || r.context?.approved_by) && (
          <p className="text-sm text-ink-soft">
            {[r.context?.service && `Service: ${r.context.service}`, r.context?.approved_by && `Signed off by ${r.context.approved_by}`].filter(Boolean).join(". ")}.
          </p>
        )}
      </section>

      <section className="settle border-l-[6px] py-1 pl-6" style={{ borderColor: DECISION_COLOR[r.decision] }} aria-label="Recon's decision">
        <p className="text-5xl font-semibold tracking-tight" style={{ color: DECISION_COLOR[r.decision] }}>{DECISION_WORD[r.decision]}</p>
        <p className="mt-2 max-w-xl text-[17px] leading-snug text-ink">{r.decision_reason}</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">What Recon told {name}</h2>
        <div className="rounded-lg bg-white px-7 py-6 font-serif text-[17px] leading-[1.65]"><Markdown text={r.response} /></div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">How Recon got there</h2>
        <Rail r={r} />
        <p className="text-sm text-ink-faint">Total {(r.total_ms / 1000).toFixed(1)}s. Model: {r.provider}.</p>
      </section>
    </article>
  );
}

function Rail({ r }: { r: ReconResult }) {
  const steps = r.steps.filter((s) => s.name !== "Notes");
  const notes = r.steps.find((s) => s.name === "Notes")?.summary;
  return (
    <ol className="relative space-y-6 pl-8 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-px before:bg-rule">
      {steps.map((s, i) => {
        const decisive = s.name.startsWith("Decide");
        return (
          <li key={i} className="relative">
            <span
              className={clsx("absolute -left-8 top-[7px] size-[15px] rounded-full border-2 bg-paper", decisive && "border-0")}
              style={decisive ? { background: DECISION_COLOR[r.decision] } : { borderColor: "var(--color-ink-faint)" }}
            />
            <div className="flex items-baseline justify-between gap-4">
              <h3 className="font-medium">{s.name}</h3>
              {s.ms > 0 && <span className="text-xs tabular-nums text-ink-faint">{s.ms < 1000 ? `${s.ms} ms` : `${(s.ms / 1000).toFixed(1)} s`}</span>}
            </div>
            <p className="text-sm text-ink-soft">{s.summary}</p>
            <div className="mt-2 text-sm">
              {s.name === "Gather facts" && <Facts r={r} />}
              {s.name === "Check Northwind rules" && <Rules r={r} />}
              {s.name === "Respond and check" && <Checks r={r} notes={notes} />}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Facts({ r }: { r: ReconResult }) {
  const f = r.facts;
  const rows: [string, string][] = [
    ["Clock", new Date(f.now).toLocaleString([], { weekday: "long", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: f.timezone })],
    ["Asking about", f.target_date ? new Date(`${f.target_date}T12:00:00Z`).toLocaleDateString([], { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }) : "unknown"],
    ["On call then", f.oncall ? `${f.oncall.name} (${f.oncall.handle})` : "unknown"],
    ["Service", f.service ?? "not stated"],
    ["Sign-off on record", f.approved_by ?? "none"],
  ];
  return (
    <dl className="grid grid-cols-[9rem_1fr] gap-x-4 gap-y-1">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-ink-faint">{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Rules({ r }: { r: ReconResult }) {
  const live = r.evaluations.filter((e) => e.triggered || e.possible);
  const rest = r.evaluations.filter((e) => !e.triggered && !e.possible);
  const status = (e: ReconResult["evaluations"][number]) =>
    e.triggered ? (e.satisfied ? { t: "met", c: "var(--color-allow)" } : { t: "applies", c: DECISION_COLOR[e.severity === "forbidden" ? "block" : e.severity === "needs-approval" ? "coach" : "nudge"] }) : { t: "might apply", c: "var(--color-ink-faint)" };
  return (
    <div className="space-y-3">
      {live.map((e) => {
        const s = status(e);
        return (
          <div key={e.rule_id} className="rounded-md bg-white px-4 py-3">
            <p>
              <span className="font-semibold">{e.rule_id}</span> <span className="font-medium" style={{ color: s.c }}>{s.t}</span>
              <span className="text-ink-faint"> · {e.severity}</span>
            </p>
            <p className="mt-0.5 font-serif text-[15px]">{e.statement}</p>
            <ul className="mt-1.5 space-y-0.5 text-ink-soft">{e.reasons.map((x, i) => <li key={i}>{x}</li>)}</ul>
          </div>
        );
      })}
      {rest.length > 0 && (
        <Collapsible title={`${rest.length} rule${rest.length === 1 ? "" : "s"} that didn't apply`}>
          <ul className="space-y-1 text-ink-soft">{rest.map((e) => <li key={e.rule_id}><span className="font-medium text-ink">{e.rule_id}</span> {e.statement}</li>)}</ul>
        </Collapsible>
      )}
    </div>
  );
}

function Checks({ r, notes }: { r: ReconResult; notes?: string }) {
  return (
    <div className="space-y-2">
      {r.checks.length > 0 && (
        <ul className="space-y-1">
          {r.checks.map((c) => (
            <li key={c.name} className="flex items-start gap-2">
              {c.ok ? <Check className="mt-0.5 size-4 shrink-0 text-allow" aria-label="passed" /> : <X className="mt-0.5 size-4 shrink-0 text-block" aria-label="failed" />}
              <span>{c.name}{!c.ok && c.note ? <span className="text-ink-soft">. {c.note}</span> : null}</span>
            </li>
          ))}
        </ul>
      )}
      {notes && <p className="rounded-md bg-white px-4 py-3 text-ink-soft">{notes.split(" | ").join(". ")}.</p>}
    </div>
  );
}
