import type { ReactNode } from "react";

/** Just enough markdown for Recon's replies: paragraphs, bold, italics, lists and quotes. */
export function Markdown({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  const lines = text.split("\n");
  let i = 0;
  let key = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
    } else if (/^\d+\.\s/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s/.test(lines[i])) items.push(lines[i++].replace(/^\d+\.\s/, ""));
      blocks.push(
        <ol key={key++} className="list-decimal space-y-1.5 pl-5 marker:text-ink-faint">
          {items.map((t, n) => <li key={n}>{inline(t)}</li>)}
        </ol>,
      );
    } else if (/^>\s?/.test(line)) {
      const q: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/, ""));
      blocks.push(<blockquote key={key++} className="border-l-2 border-rule pl-4 text-ink-soft">{inline(q.join(" "))}</blockquote>);
    } else if (/^[-*]\s/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s/.test(lines[i])) items.push(lines[i++].replace(/^[-*]\s/, ""));
      blocks.push(<ul key={key++} className="list-disc space-y-1 pl-5">{items.map((t, n) => <li key={n}>{inline(t)}</li>)}</ul>);
    } else {
      const p: string[] = [];
      while (i < lines.length && lines[i].trim() && !/^(\d+\.\s|>|[-*]\s)/.test(lines[i])) p.push(lines[i++]);
      blocks.push(<p key={key++}>{inline(p.join(" "))}</p>);
    }
  }
  return <div className="space-y-3">{blocks}</div>;
}

function inline(s: string): ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*|_[^_]+_|`[^`]+`)/g).map((part, i) => {
    if (part.startsWith("**")) return <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong>;
    if (part.startsWith("_") && part.endsWith("_") && part.length > 2) return <em key={i} className="text-ink-soft">{part.slice(1, -1)}</em>;
    if (part.startsWith("`")) return <code key={i} className="rounded bg-paper px-1 text-[0.9em]">{part.slice(1, -1)}</code>;
    return part;
  });
}
