import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { FlatList, LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import { recall, remember } from "./screenCache";
import { reachedOffset, restoreTarget } from "./scrollMemory";

const SCROLL_EVENT_MS = 32;
const COVER_MAX_MS = 700; // if the list cannot be put back (it is shorter now), it is shown anyway after this long
const SETTLE_MS = 120; // after jumping to the exact saved spot, this long for the list to draw there before it is shown

type ScrollProps = {
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  onScrollBeginDrag: () => void;
  onContentSizeChange: (width: number, height: number) => void;
  onLayout: (event: LayoutChangeEvent) => void;
  scrollEventThrottle: number;
};

/** Where this list was left, if it was left scrolled. */
const savedFor = (key: string): number | null => {
  const y = recall<number>(key);
  return y !== null && y > 1 ? y : null;
};

/**
 * Keeps where a list was scrolled to (in memory, per `key`), so a list that is closed and opened again, such as the chat list after
 * you open a chat, lands where you were instead of at the top. Give the FlatList `ref={memory.ref}` and `{...memory.props}`, and
 * make it see-through while `memory.covered` is true: that is the moment it jumps to its place, which should not be seen.
 * The position is put back as soon as the list is tall enough to be there; the moment you touch the list it is yours again.
 */
export function useScrollMemory<T>(key: string): { ref: RefObject<FlatList<T> | null>; props: ScrollProps; covered: boolean } {
  const ref = useRef<FlatList<T>>(null);
  const saved = useRef<number | null>(null); // where this list was left, while it is being put back
  const lastY = useRef(0);
  const sizes = useRef({ content: 0, viewport: 0 });
  const keyNow = useRef(key);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const settle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [doneKey, setDoneKey] = useState<string | null>(null); // the list whose position has been put back (or given up on)
  const covered = savedFor(key) !== null && doneKey !== key;
  const coveredRef = useRef(covered);
  coveredRef.current = covered;
  keyNow.current = key;

  const uncover = useCallback(() => setDoneKey(keyNow.current), []);

  const restore = useCallback(() => {
    if (!coveredRef.current || ref.current === null) return;
    timer.current ??= setTimeout(uncover, COVER_MAX_MS); // counted from when the list is really on screen, not from when it was asked for
    const target = restoreTarget(saved.current, sizes.current.content, sizes.current.viewport);
    if (target === null) return;
    ref.current.scrollToOffset({ offset: target, animated: false });
    if (target === saved.current) settle.current ??= setTimeout(uncover, SETTLE_MS); // the exact spot: the scroll event that follows may show it sooner
  }, [uncover]);

  useLayoutEffect(() => {
    saved.current = savedFor(key);
    lastY.current = saved.current ?? 0;
    restore();
    return () => {
      clearTimeout(timer.current);
      clearTimeout(settle.current);
      timer.current = undefined;
      settle.current = undefined;
      remember(key, lastY.current);
      setDoneKey(null);
    };
  }, [key, restore]);

  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = event.nativeEvent.contentOffset.y;
    if (coveredRef.current) {
      if (saved.current !== null && reachedOffset(y, saved.current)) { lastY.current = y; uncover(); } // back in place: show it
      return; // until then these are the jumps on the way, not where you are
    }
    lastY.current = y;
  }, [uncover]);
  const onScrollBeginDrag = useCallback(() => uncover(), [uncover]); // you touched it: it is yours now
  const onContentSizeChange = useCallback((_width: number, height: number) => { sizes.current.content = height; restore(); }, [restore]);
  const onLayout = useCallback((event: LayoutChangeEvent) => { sizes.current.viewport = event.nativeEvent.layout.height; restore(); }, [restore]);

  return { ref, props: { onScroll, onScrollBeginDrag, onContentSizeChange, onLayout, scrollEventThrottle: SCROLL_EVENT_MS }, covered };
}
