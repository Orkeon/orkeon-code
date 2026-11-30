// Whether a question closes with a question mark, in any of the scripts a session's language may write it in: the
// ASCII mark, the full-width one of Chinese and Japanese (U+FF1F) and the Arabic one (U+061F).

const QUESTION_MARKS: readonly string[] = ["?", "？", "؟"];

/** Whether `text` ends with a question mark of any script. */
export function endsWithQuestionMark(text: string): boolean {
  return QUESTION_MARKS.some((mark) => text.endsWith(mark));
}
