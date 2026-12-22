export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export type DifficultyChoice = Difficulty | "mixed";

export const DIFFICULTY_LABELS: Record<DifficultyChoice, string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
  mixed: "Mixed",
};

export function isDifficulty(value: unknown): value is Difficulty {
  return value === "easy" || value === "medium" || value === "hard";
}

export interface BankQuestion {
  id: string;
  question_text: string;
  marks: number;
  difficulty: string;
}

export interface PaperSection {
  /** Marks each question in this section carries. */
  marks: number;
  /** How many questions the student answers in this section. */
  count: number;
  /** Questions offered for each one to answer: 2 for an either/OR choice. Defaults to 1. */
  alternatives?: number;
  /** Marks of the parts each question is split into, such as [7, 3]. Fewer than two parts means no split. */
  parts?: readonly number[];
}

export type SplitResult = { ok: true; parts: number[] } | { ok: false; error: string };

/**
 * Reads how a question is split into parts, such as "7+3" or "5 + 5".
 * Empty text means no split; the parts must be whole marks that add up to the question's marks.
 */
export function parseSplit(text: string, marks: number): SplitResult {
  const trimmed = text.trim();
  if (!trimmed) return { ok: true, parts: [] };
  const pieces = trimmed.split(/[+,]/).map((piece) => piece.trim());
  if (pieces.some((piece) => !/^\d+$/.test(piece) || Number(piece) < 1)) {
    return { ok: false, error: `Write the split as marks joined by +, for example ${Math.ceil(marks / 2)}+${Math.floor(marks / 2)}.` };
  }
  const parts = pieces.map(Number);
  if (parts.length < 2) return { ok: false, error: "A split needs at least two parts, for example 7+3." };
  if (parts.length > 5) return { ok: false, error: "A question can be split into at most 5 parts." };
  const sum = parts.reduce((a, b) => a + b, 0);
  if (sum !== marks) {
    return { ok: false, error: `${parts.join(" + ")} adds up to ${sum} marks, but each question carries ${marks} marks.` };
  }
  return { ok: true, parts };
}

export interface PickRequest {
  sections: readonly PaperSection[];
  difficulty: DifficultyChoice;
}

export type PickResult<Q extends BankQuestion> =
  | { ok: true; sections: Q[][] }
  | { ok: false; error: string };

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const a = copy[i] as T;
    copy[i] = copy[j] as T;
    copy[j] = a;
  }
  return copy;
}

/**
 * Picks questions at random from the bank: only questions of the chosen difficulty
 * ("mixed" allows every level), never the same question twice, and never fewer than asked.
 * A section with an either/OR choice gets two questions for each one the student answers.
 * A section split into parts (7 + 3) gets one question of each part's marks for every question printed,
 * in order: question 1 part a, question 1 part b, question 2 part a, and so on.
 */
export function pickQuestions<Q extends BankQuestion>(
  bank: readonly Q[],
  request: PickRequest,
  random: () => number = Math.random,
): PickResult<Q> {
  const level =
    request.difficulty === "mixed" ? "" : `${DIFFICULTY_LABELS[request.difficulty].toLowerCase()} `;
  const used = new Set<string>();
  const sections: Q[][] = [];

  for (const { marks, count, alternatives = 1, parts } of request.sections) {
    const slots = count * Math.max(1, alternatives);
    const split = parts !== undefined && parts.length > 1;
    const partMarks = split ? parts : [marks];
    const perSlot = new Map<number, number>();
    for (const m of partMarks) perSlot.set(m, (perSlot.get(m) ?? 0) + 1);

    const picked = new Map<number, Q[]>();
    for (const [m, times] of perSlot) {
      const needed = slots * times;
      const pool = bank.filter(
        (q) =>
          q.marks === m &&
          !used.has(q.id) &&
          (request.difficulty === "mixed" || q.difficulty === request.difficulty),
      );
      if (pool.length < needed) {
        const choice = slots === count ? "" : " with an OR choice for each";
        return {
          ok: false,
          error: split
            ? `You asked for ${count} ${marks}-mark questions split as ${partMarks.join(" + ")}${choice}, so ${needed} ${level}${m}-mark questions are needed, but your question bank has only ${pool.length}.`
            : slots === count
              ? `You asked for ${count} ${level}${marks}-mark questions, but your question bank has only ${pool.length}.`
              : `You asked for ${count} ${level}${marks}-mark questions with an OR choice for each, so ${needed} are needed, but your question bank has only ${pool.length}.`,
        };
      }
      const chosen = shuffle(pool, random).slice(0, needed);
      for (const q of chosen) used.add(q.id);
      picked.set(m, chosen);
    }

    const ordered: Q[] = [];
    for (let slot = 0; slot < slots; slot++) {
      for (const m of partMarks) {
        const q = picked.get(m)?.pop();
        if (q) ordered.push(q);
      }
    }
    sections.push(ordered);
  }

  return { ok: true, sections };
}

/** Splits long text into parts at line breaks so each part stays under the limit. */
export function splitText(text: string, limit: number): string[] {
  const parts: string[] = [];
  let current = "";
  for (const line of text.split("\n")) {
    if (current.length + line.length + 1 > limit && current.length > 0) {
      parts.push(current);
      current = "";
    }
    current += (current ? "\n" : "") + line.slice(0, limit);
  }
  if (current.trim()) parts.push(current);
  return parts;
}

/**
 * Marks the paper adds up to: each section's marks per question times its number of questions.
 * An OR alternative adds no marks, because the student answers only one of the two.
 */
export function paperMarks(sections: readonly PaperSection[]): number {
  return sections.reduce((sum, s) => sum + s.marks * s.count, 0);
}
