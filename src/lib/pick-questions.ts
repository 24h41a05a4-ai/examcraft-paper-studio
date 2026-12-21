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

  for (const { marks, count, alternatives = 1 } of request.sections) {
    const needed = count * Math.max(1, alternatives);
    const pool = bank.filter(
      (q) =>
        q.marks === marks &&
        !used.has(q.id) &&
        (request.difficulty === "mixed" || q.difficulty === request.difficulty),
    );
    if (pool.length < needed) {
      return {
        ok: false,
        error:
          needed === count
            ? `You asked for ${count} ${level}${marks}-mark questions, but your question bank has only ${pool.length}.`
            : `You asked for ${count} ${level}${marks}-mark questions with an OR choice for each, so ${needed} are needed, but your question bank has only ${pool.length}.`,
      };
    }
    const picked = shuffle(pool, random).slice(0, needed);
    for (const q of picked) used.add(q.id);
    sections.push(picked);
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
