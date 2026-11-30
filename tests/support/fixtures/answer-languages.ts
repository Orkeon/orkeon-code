// The two settings of answer.language the dev prompts are tested under: set, the line names the session's language;
// unset, it names the fallback of the crew's scope. The domain tests keep their own copy (a domain test imports no
// support fixture): tests/shared/domain/dev/review-brief.fixtures.ts and
// tests/crews/dev-implement/domain/contracts.fixtures.ts.

export interface LanguageCase { name: string; language: string }

export const LANGUAGE_CASES: readonly LanguageCase[] = [
  { name: "names the session's language when answer.language is set", language: "French" },
  { name: "names the crew's fallback language when answer.language is unset", language: "" },
];
