import test from "node:test";
import assert from "node:assert/strict";
import { reviewSnapshot, suggestions } from "../src/review.ts";

test("only the chosen range is frozen, including whitespace and Unicode", () => {
  const excerpt = "  abc🌸 春\n한글  ".repeat(200);
  const editor = { value: "前" + excerpt + "後", selectionStart: 1, selectionEnd: 1 + excerpt.length };
  const snapshot = reviewSnapshot(editor, false, "ja", "proof");
  editor.value = "changed";
  assert.equal(snapshot.text, excerpt);
  assert.match(snapshot.instruction, /誤字/);
  assert.deepEqual(Object.keys(snapshot).sort(), ["instruction", "text"]);
});

test("a missing selection never falls back to the full manuscript", () => {
  const editor = { value: "draft", selectionStart: 1, selectionEnd: 1 };
  assert.equal(reviewSnapshot(editor, false, "en", "reader"), null);
  assert.equal(reviewSnapshot(editor, true, "en", "reader").text, "draft");
  assert.match(reviewSnapshot(editor, true, "en", "questions").instruction, /questions/);
});

test("suggestion boundaries preserve single line breaks", () => {
  assert.deepEqual(suggestions("one\nline\r\n \r\ntwo\n\n"), ["one\nline", "two"]);
});
