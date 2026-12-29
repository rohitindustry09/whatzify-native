const DEFAULT_SIZE = { width: 1200, height: 800 };
const MIN_SIZE = { width: 420, height: 560 };
const MIN_SHOWING = 80; // this much of the window's top must be on a screen, so it can always be grabbed

const number = (v) => typeof v === "number" && Number.isFinite(v);

/** Where to open the window: where it was closed, unless that place is no longer on a screen. No x and y means "in the middle". */
function placeFor(saved, screens) {
  const room = screens[0] ?? { x: 0, y: 0, ...DEFAULT_SIZE };
  const known = saved && [saved.x, saved.y, saved.width, saved.height].every(number) && saved.width >= MIN_SIZE.width && saved.height >= MIN_SIZE.height;
  const size = known ? saved : DEFAULT_SIZE;
  const fits = { width: Math.min(size.width, room.width), height: Math.min(size.height, room.height) };
  if (!known) return fits;
  const showing = screens.some((s) => saved.x + saved.width >= s.x + MIN_SHOWING && saved.x <= s.x + s.width - MIN_SHOWING && saved.y >= s.y && saved.y <= s.y + s.height - MIN_SHOWING);
  return showing ? { x: saved.x, y: saved.y, width: saved.width, height: saved.height } : fits;
}

module.exports = { placeFor, DEFAULT_SIZE, MIN_SIZE };
