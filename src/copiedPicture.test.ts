import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_PICTURE_BYTES, TOO_LARGE, UNREADABLE, base64Of, bytesOf, markOf, pictureProblem } from "./copiedPicture";

const uri = (bytes: number) => `data:image/jpeg;base64,${Buffer.alloc(bytes, 7).toString("base64")}`;

test("only a JPG or PNG picture is accepted", () => {
  assert.equal(base64Of("data:image/png;base64,QUJD"), "QUJD");
  assert.equal(base64Of("data:image/jpeg;base64,QU\nJD"), "QUJD");
  for (const bad of ["data:text/html;base64,QUJD", "data:image/svg+xml;base64,QUJD", "https://x.test/a.jpg", "data:image/png;base64,", ""]) {
    assert.equal(base64Of(bad), null);
    assert.equal(pictureProblem(bad), UNREADABLE);
  }
});

test("the size is worked out from the base64, and a picture over the server's limit is refused before it is sent", () => {
  for (const n of [1, 2, 3, 1000]) assert.equal(bytesOf(Buffer.alloc(n).toString("base64")), n);
  assert.equal(pictureProblem(uri(1000)), null);
  assert.equal(pictureProblem(uri(MAX_PICTURE_BYTES)), null);
  assert.equal(pictureProblem(uri(MAX_PICTURE_BYTES + 1)), TOO_LARGE);
});

test("two different pictures have different marks", () => {
  assert.equal(markOf(uri(10)), markOf(uri(10)));
  assert.notEqual(markOf(uri(10)), markOf(uri(11)));
});
