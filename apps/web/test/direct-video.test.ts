import test from "node:test";
import assert from "node:assert/strict";
import { isDirectVideoUrl, safeExternalVideoUrl } from "../src/lib/direct-video";

test("recognizes direct browser video files, including signed URLs", () => {
  assert.equal(isDirectVideoUrl("https://cdn.example.invalid/aula.MP4?token=example"), true);
  assert.equal(isDirectVideoUrl("/videos/aula.webm"), true);
  assert.equal(isDirectVideoUrl("https://cdn.example.invalid/aula.ogv"), true);
});

test("does not treat pages or unsafe schemes as video files", () => {
  assert.equal(isDirectVideoUrl("https://youtube.com/watch?v=abcdefghijk"), false);
  assert.equal(isDirectVideoUrl("https://vimeo.com/1234"), false);
  assert.equal(isDirectVideoUrl("javascript:alert.mp4"), false);
  assert.equal(isDirectVideoUrl(""), false);
});


test("external video links accept only safe HTTP addresses", () => {
  assert.equal(safeExternalVideoUrl("https://vimeo.com/123"), "https://vimeo.com/123");
  assert.equal(safeExternalVideoUrl("javascript:alert(1)"), null);
  assert.equal(safeExternalVideoUrl("https://user:password@example.invalid/video"), null);
  assert.equal(safeExternalVideoUrl("not a URL"), null);
});
