import { Loader2 } from "lucide-react";
import { useAsk } from "./api";
import { useUi } from "./store";
import { Button, Chip, Collapsible, TextArea, TextField } from "./ui";

const PRESETS = [
  { label: "Maya's Friday question", user: "maya", message: "I have a fix ready. How do I release on a Friday?" },
  { label: "Pasting customer data", user: "sam", message: "Can I paste this customer invoice export into ChatGPT to summarise it?" },
  { label: "A plain question", user: "sam", message: "What does our rollback process look like?" },
];

export function Composer() {
  const draft = useUi((s) => s.draft);
  const setDraft = useUi((s) => s.setDraft);
  const ask = useAsk();

  const submit = () =>
    ask.mutate({
      message: draft.message.trim(),
      user: draft.user.trim() || undefined,
      context: { service: draft.service.trim() || undefined, approved_by: draft.approvedBy.trim() || undefined },
    });

  return (
    <Collapsible title="Send a request to Recon">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (draft.message.trim()) submit();
        }}
      >
        <div className="flex flex-wrap gap-1 -ml-2">
          {PRESETS.map((p) => (
            <Chip key={p.label} type="button" active={draft.message === p.message} onClick={() => setDraft({ user: p.user, message: p.message, service: "", approvedBy: "" })}>
              {p.label}
            </Chip>
          ))}
        </div>
        <TextArea rows={3} aria-label="Request" placeholder="What does the person want to do?" value={draft.message} onChange={(e) => setDraft({ message: e.target.value })} />
        <div className="grid grid-cols-3 gap-2">
          <TextField aria-label="Who is asking" placeholder="Who" value={draft.user} onChange={(e) => setDraft({ user: e.target.value })} />
          <TextField aria-label="Service the change touches" placeholder="Service" value={draft.service} onChange={(e) => setDraft({ service: e.target.value })} />
          <TextField aria-label="Who has signed off" placeholder="Signed off by" value={draft.approvedBy} onChange={(e) => setDraft({ approvedBy: e.target.value })} />
        </div>
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={!draft.message.trim() || ask.isPending}>
            Ask Recon
          </Button>
          {ask.isPending && (
            <span className="flex items-center gap-1.5 text-[13px] text-ink-soft" role="status">
              <Loader2 className="size-4 animate-spin" /> Checking Northwind's rules
            </span>
          )}
          {ask.isError && <span className="text-[13px] text-block" role="alert">Recon couldn't answer: {(ask.error as Error).message}. Check that the API is running.</span>}
        </div>
      </form>
    </Collapsible>
  );
}
