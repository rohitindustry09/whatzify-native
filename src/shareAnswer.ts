/** Askers within `forMs` of each other share one answer, so two open screens do not ask the server the same thing twice. */
export function shareAnswer<T>(ask: () => Promise<T>, forMs: number, now: () => number = Date.now): () => Promise<T> {
  let last: { at: number; answer: Promise<T> } | null = null;
  return () => {
    const at = now();
    if (last && at >= last.at && at - last.at < forMs) return last.answer;
    const mine = { at, answer: ask() };
    last = mine;
    mine.answer.catch(() => { if (last === mine) last = null; });
    return mine.answer;
  };
}
