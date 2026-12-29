import assert from "node:assert/strict";
import { test } from "node:test";
import { sidewaysWheel } from "./sidewaysWheel";

/** Just enough of a page: elements with a size, a parent and an overflow style. */
class Box {
  scrollLeft = 0;
  constructor(readonly parentElement: Box | null, readonly size: { wide?: boolean; tall?: boolean; overflowX?: string; overflowY?: string }) {}
  clientWidth = 100;
  clientHeight = 100;
  get scrollWidth() { return this.size.wide ? 300 : 100; }
  get scrollHeight() { return this.size.tall ? 300 : 100; }
}

function turnOver(target: Box, wheel: { deltaX?: number; deltaY?: number; shiftKey?: boolean; ctrlKey?: boolean } = {}) {
  (globalThis as { Element?: unknown }).Element = Box;
  const listeners = new Set<(event: unknown) => void>();
  const page = {
    getComputedStyle: (el: Box) => ({ overflowX: el.size.overflowX ?? "visible", overflowY: el.size.overflowY ?? "visible" }),
    addEventListener: (_: string, listener: (event: unknown) => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: (event: unknown) => void) => listeners.delete(listener),
  };
  const stop = sidewaysWheel(page as unknown as Window);
  let prevented = false;
  listeners.forEach((listener) => listener({ target, deltaX: 0, deltaY: 50, shiftKey: false, ctrlKey: false, ...wheel, preventDefault: () => { prevented = true; } }));
  stop();
  return { prevented, left: listeners.size };
}

test("over a row of tabs that is too wide, the wheel moves the row sideways", () => {
  const row = new Box(null, { wide: true, overflowX: "auto" });
  assert.deepEqual(turnOver(new Box(row, {})), { prevented: true, left: 0 });
  assert.equal(row.scrollLeft, 50);
});

test("a list that scrolls up and down keeps the wheel, even inside something wide", () => {
  const wide = new Box(null, { wide: true, overflowX: "scroll" });
  assert.equal(turnOver(new Box(wide, { tall: true, overflowY: "auto" })).prevented, false);
  assert.equal(wide.scrollLeft, 0);
});

test("a row that fits, a touchpad, Shift+wheel and zooming are left alone", () => {
  const row = new Box(null, { wide: true, overflowX: "auto" });
  assert.equal(turnOver(new Box(null, { overflowX: "auto" })).prevented, false);
  for (const wheel of [{ deltaX: 4 }, { shiftKey: true }, { ctrlKey: true }]) assert.equal(turnOver(row, wheel).prevented, false);
  assert.equal(row.scrollLeft, 0);
});
