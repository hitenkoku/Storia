export type Locale = "ja" | "en";
export type Mode = "proof" | "reader" | "questions";

const prompts = {
  ja: {
    proof: "誤字脱字や文法上の問題を指摘し、理由を添えてください。",
    reader: "試読者として、印象に残った点と分かりにくい点を教えてください。",
    questions: "展開や人物の動機を深めるための問いを挙げてください。",
  },
  en: {
    proof: "Identify typos and grammar issues and explain each correction.",
    reader: "As a first reader, describe what stood out and what was confusing.",
    questions: "Ask questions that help develop the plot and character motivations.",
  },
};

export function reviewSnapshot(editor: Pick<HTMLTextAreaElement, "value" | "selectionStart" | "selectionEnd">,
  whole: boolean, locale: Locale, mode: Mode) {
  const text = whole ? editor.value : editor.value.slice(editor.selectionStart, editor.selectionEnd);
  if (!text.trim()) return null;
  const format = locale === "ja"
    ? "原稿を書き直さず、日本語で項目ごとに空行を挟んで回答してください。"
    : "Do not rewrite the manuscript. Reply in English, separating points with blank lines.";
  return { text, instruction: prompts[locale][mode] + " " + format };
}

export const suggestions = (reply: string) => reply.split(/\r?\n(?:[ \t]*\r?\n)+/).filter(s => s.trim());
