import assert from "node:assert/strict";
import { test } from "node:test";
import { IDEAS_WAIT_MS, ideasErrorLine, rememberShown } from "./templateIdeas";

const idea = (text: string) => ({ style: "S", text });

test("a refresh remembers the last six ideas shown, oldest dropped first, so they do not come straight back", () => {
  const one = rememberShown([], [idea("a"), idea("b"), idea("c")]);
  assert.deepEqual(one, ["a", "b", "c"]);
  const three = rememberShown(rememberShown(one, [idea("d"), idea("e"), idea("f")]), [idea("g")]);
  assert.deepEqual(three, ["b", "c", "d", "e", "f", "g"]);
  assert.deepEqual(one, ["a", "b", "c"], "the earlier list is not changed");
});

test("the phone waits longer than the server's own limit, so it hears the server's answer", () => {
  assert.ok(IDEAS_WAIT_MS > 85_000);
});

test("each failure says in plain words what happened", () => {
  assert.match(ideasErrorLine("network"), /connection/i);
  assert.match(ideasErrorLine("too_slow"), /too long/i);
  assert.match(ideasErrorLine("busy"), /already/i);
  assert.match(ideasErrorLine("rate_limited"), /wait/i);
  assert.match(ideasErrorLine("unavailable"), /try again/i);
  assert.match(ideasErrorLine("not_found"), /server/i);
  assert.match(ideasErrorLine("server"), /went wrong/i);
});
