import { describe, expect, it } from "vitest";

import { paperMarks, parseSplit, pickQuestions, type BankQuestion } from "@/lib/pick-questions";

function bank(): BankQuestion[] {
  const out: BankQuestion[] = [];
  for (const marks of [2, 3, 5, 7, 10]) {
    for (const difficulty of ["easy", "medium", "hard"]) {
      for (let i = 0; i < 4; i++) {
        out.push({ id: `${marks}-${difficulty}-${i}`, question_text: "Q", marks, difficulty });
      }
    }
  }
  return out;
}

const sections = (a: number, b: number) => [
  { marks: 2, count: a },
  { marks: 10, count: b },
];

describe("pickQuestions", () => {
  it("picks the asked number of 2-mark and 10-mark questions", () => {
    const result = pickQuestions(bank(), { sections: sections(5, 3), difficulty: "mixed" });
    if (!result.ok) throw new Error(result.error);
    expect(result.sections[0]).toHaveLength(5);
    expect(result.sections[1]).toHaveLength(3);
    expect(result.sections[0]?.every((q) => q.marks === 2)).toBe(true);
    expect(result.sections[1]?.every((q) => q.marks === 10)).toBe(true);
  });

  it("picks questions of custom marks", () => {
    const result = pickQuestions(bank(), { sections: [{ marks: 5, count: 6 }], difficulty: "mixed" });
    if (!result.ok) throw new Error(result.error);
    expect(result.sections[0]).toHaveLength(6);
    expect(result.sections[0]?.every((q) => q.marks === 5)).toBe(true);
  });

  it("picks only questions of the chosen difficulty", () => {
    const result = pickQuestions(bank(), { sections: sections(4, 2), difficulty: "hard" });
    if (!result.ok) throw new Error(result.error);
    expect(result.sections.flat().every((q) => q.difficulty === "hard")).toBe(true);
  });

  it("never repeats a question in one paper, even when two sections carry the same marks", () => {
    const result = pickQuestions(bank(), {
      sections: [
        { marks: 5, count: 6 },
        { marks: 5, count: 6 },
      ],
      difficulty: "mixed",
    });
    if (!result.ok) throw new Error(result.error);
    expect(new Set(result.sections.flat().map((q) => q.id)).size).toBe(12);
  });

  it("refuses when the bank has too few questions of that difficulty", () => {
    const result = pickQuestions(bank(), { sections: sections(5, 1), difficulty: "easy" });
    expect(result).toEqual({
      ok: false,
      error: "You asked for 5 easy 2-mark questions, but your question bank has only 4.",
    });
  });

  it("picks two different questions for each either/OR choice", () => {
    const result = pickQuestions(bank(), {
      sections: [
        { marks: 2, count: 5 },
        { marks: 10, count: 5, alternatives: 2 },
      ],
      difficulty: "mixed",
    });
    if (!result.ok) throw new Error(result.error);
    expect(result.sections[0]).toHaveLength(5);
    expect(result.sections[1]).toHaveLength(10);
    expect(new Set(result.sections[1]?.map((q) => q.id)).size).toBe(10);
  });

  it("refuses when the bank cannot fill every OR choice", () => {
    const result = pickQuestions(bank(), {
      sections: [{ marks: 10, count: 7, alternatives: 2 }],
      difficulty: "mixed",
    });
    expect(result).toEqual({
      ok: false,
      error:
        "You asked for 7 10-mark questions with an OR choice for each, so 14 are needed, but your question bank has only 12.",
    });
  });

  it("splits a 10-mark question into a 7-mark part and a 3-mark part", () => {
    const result = pickQuestions(bank(), {
      sections: [{ marks: 10, count: 5, parts: [7, 3] }],
      difficulty: "mixed",
    });
    if (!result.ok) throw new Error(result.error);
    expect(result.sections[0]?.map((q) => q.marks)).toEqual([7, 3, 7, 3, 7, 3, 7, 3, 7, 3]);
    expect(new Set(result.sections[0]?.map((q) => q.id)).size).toBe(10);
  });

  it("splits 5 + 5 with an OR choice: four different 5-mark questions for each question answered", () => {
    const result = pickQuestions(bank(), {
      sections: [{ marks: 10, count: 3, alternatives: 2, parts: [5, 5] }],
      difficulty: "mixed",
    });
    if (!result.ok) throw new Error(result.error);
    expect(result.sections[0]).toHaveLength(12);
    expect(result.sections[0]?.every((q) => q.marks === 5)).toBe(true);
    expect(new Set(result.sections[0]?.map((q) => q.id)).size).toBe(12);
  });

  it("refuses a split when the bank has too few questions of a part's marks", () => {
    const result = pickQuestions(bank(), {
      sections: [{ marks: 10, count: 5, alternatives: 2, parts: [7, 3] }],
      difficulty: "easy",
    });
    expect(result).toEqual({
      ok: false,
      error:
        "You asked for 5 10-mark questions split as 7 + 3 with an OR choice for each, so 10 easy 7-mark questions are needed, but your question bank has only 4.",
    });
  });

  it("picks different questions on different runs", () => {
    const seq = (value: number) => () => value;
    const a = pickQuestions(bank(), { sections: sections(3, 0), difficulty: "mixed" }, seq(0.1));
    const b = pickQuestions(bank(), { sections: sections(3, 0), difficulty: "mixed" }, seq(0.9));
    if (!a.ok || !b.ok) throw new Error("pick failed");
    expect(a.sections[0]?.map((q) => q.id)).not.toEqual(b.sections[0]?.map((q) => q.id));
  });
});

describe("parseSplit", () => {
  it("reads 7+3, 5 + 5 and other ways that add up to the question's marks", () => {
    expect(parseSplit("7+3", 10)).toEqual({ ok: true, parts: [7, 3] });
    expect(parseSplit(" 5 + 5 ", 10)).toEqual({ ok: true, parts: [5, 5] });
    expect(parseSplit("4+3+3", 10)).toEqual({ ok: true, parts: [4, 3, 3] });
  });

  it("means no split when left empty", () => {
    expect(parseSplit("", 10)).toEqual({ ok: true, parts: [] });
  });

  it("refuses a split that does not add up to the question's marks", () => {
    expect(parseSplit("7+4", 10)).toEqual({
      ok: false,
      error: "7 + 4 adds up to 11 marks, but each question carries 10 marks.",
    });
  });

  it("refuses anything that is not marks joined by +", () => {
    expect(parseSplit("7+", 10).ok).toBe(false);
    expect(parseSplit("seven+3", 10).ok).toBe(false);
    expect(parseSplit("10", 10).ok).toBe(false);
    expect(parseSplit("10+0", 10).ok).toBe(false);
  });
});

describe("paperMarks", () => {
  it("adds marks per question times the number of questions for each section", () => {
    expect(paperMarks(sections(10, 3))).toBe(50);
    expect(paperMarks([{ marks: 5, count: 4 }, { marks: 15, count: 2 }])).toBe(50);
  });

  it("counts an either/OR choice once, because only one of the two is answered", () => {
    expect(paperMarks([{ marks: 2, count: 10 }, { marks: 10, count: 5, alternatives: 2 }])).toBe(70);
  });

  it("counts a split question as its full marks", () => {
    expect(paperMarks([{ marks: 10, count: 5, alternatives: 2, parts: [7, 3] }])).toBe(50);
  });
});
