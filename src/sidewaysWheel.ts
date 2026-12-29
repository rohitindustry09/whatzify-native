const scrolls = (overflow: string): boolean => overflow === "auto" || overflow === "scroll";

/**
 * A mouse wheel only turns up and down, so a row of tabs that is wider than its place could not be reached with it.
 * Over such a row the wheel moves it sideways; everywhere else it does what it always does. Returns how to stop.
 */
export function sidewaysWheel(page: Window = window): () => void {
  const turn = (event: WheelEvent) => {
    if (event.deltaX !== 0 || event.shiftKey || event.ctrlKey) return; // a touchpad, Shift+wheel and zooming already say what they mean
    for (let el = event.target instanceof Element ? event.target : null; el; el = el.parentElement) {
      const style = page.getComputedStyle(el);
      if (el.scrollHeight > el.clientHeight + 1 && scrolls(style.overflowY)) return;
      if (el.scrollWidth > el.clientWidth + 1 && scrolls(style.overflowX)) { el.scrollLeft += event.deltaY; event.preventDefault(); return; }
    }
  };
  page.addEventListener("wheel", turn, { passive: false });
  return () => page.removeEventListener("wheel", turn);
}
