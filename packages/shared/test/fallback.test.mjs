import test from "node:test";
import assert from "node:assert/strict";
import { applyTanarStudyFallback, mergeTanarLibraryBooks, tanarLibraryBookDetailFallback, TANAR_COURSE } from "../dist/index.js";

test("preserves article lessons and extra payload fields for other courses", () => {
  const payload = {
    course: { slug: "outro" },
    curriculum: { items: [{ order: 0, type: "article", id: "a", slug: "a", title: "Artigo", breadcrumb: [], prev: null, next: null }] },
    lessonNotes: {}, completedSlugs: ["a"]
  };
  assert.equal(applyTanarStudyFallback(payload), payload);
  assert.deepEqual(payload.completedSlugs, ["a"]);
});

test("adds a single Tanar library fallback without discarding existing books", () => {
  const existing = { id: "one", slug: "outro", title: "Outro" };
  const merged = mergeTanarLibraryBooks(TANAR_COURSE.slug, [existing]);
  assert.equal(merged.length, 2);
  assert.equal(merged[1], existing);
  assert.deepEqual(mergeTanarLibraryBooks(TANAR_COURSE.slug, merged), merged);
  assert.equal(tanarLibraryBookDetailFallback(TANAR_COURSE.slug, merged[0].slug)?.slug, merged[0].slug);
  assert.deepEqual(mergeTanarLibraryBooks("outro", [existing]), [existing]);
});
