import { useCallback, useEffect, useRef, useState } from "react";
import { photoCache } from "./photoCache";

/**
 * The phone's own copy of a customer's photo. The first view downloads it; every later view, in this chat or after reopening the app,
 * finds it on the phone. uri is null while it is being fetched. failed means it could not be had (no connection): retry tries again.
 */
export function useCachedPhoto(id: string, mime: string, url: string): { uri: string | null; failed: boolean; retry: () => void; broken: () => void } {
  const [uri, setUri] = useState<string | null>(() => photoCache.current.peek(id, mime));
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const repaired = useRef(false);

  useEffect(() => {
    let live = true;
    setFailed(false);
    const known = photoCache.current.peek(id, mime);
    if (known) { setUri(known); return; }
    setUri(null);
    void photoCache.current.get(id, mime, url).then((got) => {
      if (!live) return;
      if (got) setUri(got);
      else setFailed(true);
    });
    return () => { live = false; };
  }, [id, mime, url, attempt]);

  const retry = useCallback(() => { repaired.current = false; setAttempt((n) => n + 1); }, []);
  // The saved file could not be drawn (the phone may have cleared it): throw it away and download it once more, then give up.
  const broken = useCallback(() => {
    if (repaired.current) { setFailed(true); return; }
    repaired.current = true;
    void photoCache.current.forget(id, mime).then(() => setAttempt((n) => n + 1));
  }, [id, mime]);

  return { uri, failed, retry, broken };
}
