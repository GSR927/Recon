import type { Knowledge } from "./knowledge.js";
import { WEEKDAYS, type AskInput, type Facts, type Intent, type Weekday } from "./types.js";

/**
 * Facts the person never typed, supplied by the harness instead.
 * The model does not get to guess what day it is or who is on call.
 */
export function gatherFacts(kn: Knowledge, intent: Intent, ctx: AskInput["context"], now: Date): Facts {
  const tz = kn.timezone;
  const today = weekdayIn(now, tz);
  const todayDate = dateIn(now, tz);
  const days_in_play = [...new Set<Weekday>([today, ...intent.days_mentioned])];

  // Which calendar date is the person talking about? The next time a mentioned day comes round, else today.
  let target = todayDate;
  if (intent.days_mentioned.length && !intent.days_mentioned.includes(today)) {
    const offsets = intent.days_mentioned.map((d) => (WEEKDAYS.indexOf(d) - WEEKDAYS.indexOf(today) + 7) % 7);
    target = addDays(todayDate, Math.min(...offsets));
  }

  return {
    now: now.toISOString(),
    timezone: tz,
    today,
    days_in_play,
    target_date: target,
    oncall: kn.onCallOn(target),
    service: ctx?.service ?? intent.service,
    approved_by: ctx?.approved_by,
  };
}

function weekdayIn(d: Date, tz: string): Weekday {
  const w = new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short" }).format(d).toLowerCase().slice(0, 3);
  return w as Weekday;
}

function dateIn(d: Date, tz: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
