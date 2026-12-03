import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Decision, ReconResult } from "../../src/core/types";
import { useUi } from "./store";

export type { Decision, ReconResult };

export interface EventSummary {
  id: string;
  ts: string;
  user: string;
  request: string;
  decision: Decision;
  rule_ids: string[];
  provider: string;
  used_fallback: boolean;
  total_ms: number;
}
export interface Overview {
  total: number;
  by_decision: Record<Decision, number>;
  intervened: number;
  provider: string;
  pages: number;
  rules: number;
}
export interface AskBody {
  message: string;
  user?: string;
  context?: { service?: string; approved_by?: string };
}

async function json<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json() as Promise<T>;
}

export const useEvents = () =>
  useQuery({ queryKey: ["events"], queryFn: () => json<EventSummary[]>("/api/events"), refetchInterval: 4000 });

export const useOverview = () =>
  useQuery({ queryKey: ["overview"], queryFn: () => json<Overview>("/api/overview"), refetchInterval: 4000 });

export const useEvent = (id: string | null) =>
  useQuery({ queryKey: ["event", id], queryFn: () => json<ReconResult>(`/api/events/${id}`), enabled: !!id, staleTime: Infinity });

export function useAsk() {
  const qc = useQueryClient();
  const select = useUi((s) => s.select);
  return useMutation({
    mutationFn: (body: AskBody) =>
      json<ReconResult>("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
    onSuccess: (r) => {
      qc.setQueryData(["event", r.id], r);
      void qc.invalidateQueries({ queryKey: ["events"] });
      void qc.invalidateQueries({ queryKey: ["overview"] });
      select(r.id);
    },
  });
}
