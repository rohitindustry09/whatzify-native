import { useEffect, useState } from "react";

/** True when `key` has not changed for `ms` milliseconds (while `active`). Any change of the key starts the wait again. */
export function useIdleFor(key: unknown, ms: number, active = true): boolean {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    setIdle(false);
    if (!active) return;
    const timer = setTimeout(() => setIdle(true), ms);
    return () => clearTimeout(timer);
  }, [key, ms, active]);
  return idle;
}
