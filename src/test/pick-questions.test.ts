import { describe, expect, it } from "vitest";

import { paperMarks, pickQuestions, type BankQuestion } from "@/lib/pick-questions";

function bank(): BankQuestion[] {
  const out: BankQuestion[] = [];
  for (const marks of [2, 10]) {
    for (const difficulty of ["easy", "medium", "hard"]) {
      for (let i = 0; i < 4; i++) {
        out.push({ id: `${marks}-${difficulty}-${i}`, question_text: "Q", marks, difficulty });
      }
    }
  }
  return out;
}

describe("pickQuestions", () => {
  it("picks the asked number of 2-mark and 10-mark questions", () => {
    const result = pickQuestions(bank(), { twoMarkCount: 5, tenMarkCount: 3, difficulty: "mixed" });
    if (!result.ok) throw new Error(result.error);
    expect(result.twoMark).toHaveLength(5);
    expect(result.tenMark).toHaveLength(3);
    expect(result.twoMark.every((q) => q.marks === 2)).toBe(true);
    expect(result.tenMark.every((q) => q.marks === 10)).toBe(true);
  });

  it("picks only questions of the chosen difficulty", () => {
    const result = pickQuestions(bank(), { twoMarkCount: 4, tenMarkCount: 2, difficulty: "hard" });
    if (!result.ok) throw new Error(result.error);
    expect([...result.twoMark, ...result.tenMark].every((q) => q.difficulty === "hard")).toBe(true);
  });

  it("never repeats a question in one paper", () => {
    const result = pickQuestions(bank(), { twoMarkCount: 12, tenMarkCount: 12, difficulty: "mixed" });
    if (!result.ok) throw new Error(result.error);
    const ids = [...result.twoMark, ...result.tenMark].map((q) => q.id);
    expect(new Set(ids).size).toBe(24);
  });

  it("refuses when the bank has too few questions of that difficulty", () => {
    const result = pickQuestions(bank(), { twoMarkCount: 5, tenMarkCount: 1, difficulty: "easy" });
    expect(result).toEqual({
      ok: false,
      error: "You asked for 5 easy 2-mark questions, but your question bank has only 4.",
    });
  });

  it("picks different questions on different runs", () => {
    const seq = (values: number[]) => {
      let i = 0;
      return () => values[i++ % values.length] ?? 0;
    };
    const a = pickQuestions(bank(), { twoMarkCount: 3, tenMarkCount: 0, difficulty: "mixed" }, seq([0.1]));
    const b = pickQuestions(bank(), { twoMarkCount: 3, tenMarkCount: 0, difficulty: "mixed" }, seq([0.9]));
    if (!a.ok || !b.ok) throw new Error("pick failed");
    expect(a.twoMark.map((q) => q.id)).not.toEqual(b.twoMark.map((q) => q.id));
  });
});

describe("paperMarks", () => {
  it("counts 2 marks per short question and 10 per long question", () => {
    expect(paperMarks(10, 3)).toBe(50);
  });
});
