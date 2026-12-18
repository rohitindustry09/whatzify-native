/** Reminder times in the units people think in, and the checks the Cart reminders tab runs before it asks the server to save. */
export type DelayUnit = "minutes" | "hours" | "days";
export type ReminderRow = { value: string; unit: DelayUnit };
export type CartLimits = { minMinutes: number; maxMinutes: number; maxReminders: number };

export const DELAY_UNITS: readonly DelayUnit[] = ["minutes", "hours", "days"];
const UNIT_MIN: Record<DelayUnit, number> = { minutes: 1, hours: 60, days: 24 * 60 };

/** A saved time in the largest unit that holds it exactly: 1440 is "1 day", 90 stays "90 minutes". */
export function rowsFromMinutes(minutes: number[]): ReminderRow[] {
  return minutes.map((m) => {
    if (m % UNIT_MIN.days === 0) return { value: String(m / UNIT_MIN.days), unit: "days" };
    if (m % UNIT_MIN.hours === 0) return { value: String(m / UNIT_MIN.hours), unit: "hours" };
    return { value: String(m), unit: "minutes" };
  });
}

export function delayLabel(minutes: number): string {
  const { value, unit } = rowsFromMinutes([minutes])[0]!;
  return `${value} ${value === "1" ? unit.slice(0, -1) : unit}`;
}

export const minutesText = (delays: number[]): string => delays.join(",");

const WHOLE = /^\d+$/;

export type RemindersCheck = { ok: true; delays: number[]; text: string } | { ok: false; message: string };

export function checkReminders(rows: ReminderRow[], limits: CartLimits): RemindersCheck {
  if (rows.length === 0) return { ok: false, message: "Add at least one reminder." };
  if (rows.length > limits.maxReminders) return { ok: false, message: `You can have up to ${limits.maxReminders} reminders.` };
  const delays: number[] = [];
  for (const r of rows) {
    const text = r.value.trim();
    if (!WHOLE.test(text) || Number(text) < 1) return { ok: false, message: "Enter a whole number for each reminder time." };
    const minutes = Number(text) * UNIT_MIN[r.unit];
    if (minutes < limits.minMinutes || minutes > limits.maxMinutes) {
      return { ok: false, message: `Each reminder must be between ${limits.minMinutes} minutes and ${Math.round(limits.maxMinutes / 1440)} days.` };
    }
    delays.push(minutes);
  }
  delays.sort((a, b) => a - b);
  if (new Set(delays).size !== delays.length) return { ok: false, message: "Two reminders are set for the same time. Give each one its own time." };
  return { ok: true, delays, text: minutesText(delays) };
}

/** An hour of the day, 0 to 23, or null when the text is not one. */
export function hourText(text: string): number | null {
  const t = text.trim();
  if (!WHOLE.test(t)) return null;
  const n = Number(t);
  return n >= 0 && n <= 23 ? n : null;
}
