import clsx from "clsx";
import { useEvents, useOverview, type EventSummary } from "./api";
import { Composer } from "./Composer";
import { useUi } from "./store";
import { Badge, Chip, DECISION_COLOR, DECISION_WORD } from "./ui";

const FILTERS = ["all", "allow", "nudge", "coach", "block"] as const;

export function RequestList() {
  const { data: events = [], isLoading, isError } = useEvents();
  const { data: overview } = useOverview();
  const { selectedId, select, filter, setFilter } = useUi();
  const shown = events.filter((e) => filter === "all" || e.decision === filter);

  return (
    <aside className="flex h-full min-h-0 flex-col border-rule lg:border-r">
      <header className="space-y-3 px-5 pb-3 pt-6">
        <h1 className="text-2xl font-semibold tracking-tight">Recon</h1>
        <p className="text-sm text-ink-soft">
          {overview
            ? overview.total === 0
              ? "No requests yet."
              : `${overview.total} request${overview.total === 1 ? "" : "s"}. Recon stepped in on ${overview.intervened}.`
            : "Loading…"}
        </p>
        <div className="-ml-2.5 flex flex-wrap gap-0" role="group" aria-label="Filter by decision">
          {FILTERS.map((f) => (
            <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>
              {f === "all" ? "All" : DECISION_WORD[f]}
              {overview && f !== "all" ? ` ${overview.by_decision[f] ?? 0}` : ""}
            </Chip>
          ))}
        </div>
      </header>

      <nav aria-label="Requests" className="min-h-0 flex-1 overflow-y-auto">
        {isError && <p className="px-5 py-4 text-sm text-block" role="alert">Can't reach the Recon API. Start it with <code>npm run api</code>.</p>}
        {isLoading && <p className="px-5 py-4 text-sm text-ink-soft">Loading requests…</p>}
        {!isLoading && !isError && shown.length === 0 && (
          <p className="px-5 py-4 text-sm text-ink-soft">
            {events.length ? "No requests with that decision." : "Send a request below, or call recon_ask from an AI tool connected to the MCP server."}
          </p>
        )}
        <ul>{shown.map((e) => <Row key={e.id} e={e} active={e.id === selectedId} onSelect={() => select(e.id)} />)}</ul>
      </nav>

      <div className="border-t border-rule bg-paper px-5 py-4">
        <Composer />
        {overview && <p className="mt-3 text-xs text-ink-faint">Model: {overview.provider}. {overview.rules} rules from {overview.pages} pages.</p>}
      </div>
    </aside>
  );
}

function Row({ e, active, onSelect }: { e: EventSummary; active: boolean; onSelect: () => void }) {
  return (
    <li>
      <button
        onClick={onSelect}
        aria-current={active}
        className={clsx("block w-full border-l-4 px-5 py-3 text-left transition-colors", active ? "bg-white" : "border-l-transparent hover:bg-white/60")}
        style={active ? { borderLeftColor: DECISION_COLOR[e.decision] } : undefined}
      >
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm font-medium capitalize">{e.user}</span>
          <time className="text-xs text-ink-faint" dateTime={e.ts}>{new Date(e.ts).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</time>
        </div>
        <p className="mt-0.5 line-clamp-2 font-serif text-[15px] leading-snug text-ink-soft">{e.request}</p>
        <div className="mt-1.5 flex items-center gap-3">
          <Badge decision={e.decision} />
          {e.rule_ids.length > 0 && <span className="text-xs text-ink-faint">{e.rule_ids.join(", ")}</span>}
        </div>
      </button>
    </li>
  );
}
