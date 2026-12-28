import { describe, expect, it } from "vitest";
import {
  clearDraft,
  DRAFT_MAX_AGE_MS,
  DRAFT_MAX_CHARS,
  loadDraft,
  saveDraft,
  type DraftStorage,
} from "./draft-storage";

function memoryStorage(): DraftStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

describe("draft storage", () => {
  it("keeps and returns a draft", () => {
    const storage = memoryStorage();
    saveDraft(storage, "talk-new", "Hello world", 1000);
    expect(loadDraft(storage, "talk-new", 2000)).toBe("Hello world");
    expect(loadDraft(storage, "talk-reply:12:0", 2000)).toBe("");
  });

  it("removes the draft when the text is blank or after it is sent", () => {
    const storage = memoryStorage();
    saveDraft(storage, "talk-new", "x", 1);
    saveDraft(storage, "talk-new", "   ", 2);
    expect(storage.data.size).toBe(0);
    saveDraft(storage, "talk-new", "again", 3);
    clearDraft(storage, "talk-new");
    expect(loadDraft(storage, "talk-new", 4)).toBe("");
  });

  it("drops a draft older than a day and one dated in the future", () => {
    const storage = memoryStorage();
    saveDraft(storage, "talk-new", "old", 0);
    expect(loadDraft(storage, "talk-new", DRAFT_MAX_AGE_MS + 1)).toBe("");
    expect(storage.data.size).toBe(0);
    saveDraft(storage, "talk-new", "future", 10 * 60 * 1000);
    expect(loadDraft(storage, "talk-new", 0)).toBe("");
  });

  it("cuts very long text and ignores damaged values", () => {
    const storage = memoryStorage();
    saveDraft(storage, "talk-new", "a".repeat(DRAFT_MAX_CHARS + 50), 1);
    expect(loadDraft(storage, "talk-new", 2)).toHaveLength(DRAFT_MAX_CHARS);
    for (const raw of ["not json", "null", '{"t":"x","text":1}', "[]"]) {
      storage.data.set("sv:draft:v1:talk-new", raw);
      expect(loadDraft(storage, "talk-new", 2), raw).toBe("");
    }
  });

  it("only accepts short fixed keys, and works without storage", () => {
    const storage = memoryStorage();
    saveDraft(storage, "../evil key", "x", 1);
    expect(storage.data.size).toBe(0);
    expect(loadDraft(null, "talk-new")).toBe("");
    expect(() => saveDraft(null, "talk-new", "x")).not.toThrow();
    expect(() => clearDraft(null, "talk-new")).not.toThrow();
  });

  it("never throws when storage does", () => {
    const broken: DraftStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("full");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    expect(() => saveDraft(broken, "talk-new", "x")).not.toThrow();
    expect(loadDraft(broken, "talk-new")).toBe("");
    expect(() => clearDraft(broken, "talk-new")).not.toThrow();
  });
});
