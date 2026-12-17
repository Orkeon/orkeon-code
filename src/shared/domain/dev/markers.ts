// The markers of the dev workflow's files: the headings, verdict words and lines a prompt or a renderer writes and
// a parser of shared/domain/dev reads back (ADR 0026).

// ── Open questions and decisions ────────────────────────────────────────────

export const OPEN_QUESTIONS_HEADER = ["| # | Severity | Topic | Question | Impact | Options |", "|---|---|---|---|---|---|"];

export const DECISIONS_HEADER = ["| # | Question | Answer | Date |", "|---|---|---|---|"];

/** What a model may offer to keep a question open; never an option: a tab left unanswered keeps it open. */
export const LEAVE_OPEN = "Leave it open";

/** The free answers that only say the person does not know, English and French: such an answer keeps its question
 *  open, as an empty tab does. Matched whole, case, accents, apostrophes and the punctuation around aside; a longer
 *  answer that starts with one ("je sais pas, plutôt X") is a decision. A word that may be a value ("unknown") is not
 *  one. Question marks alone ("?", "??", "?!") say it too, matched apart: another symbol alone ("👍") decides. */
export const NOT_KNOWN_ANSWERS: readonly string[] = [
  LEAVE_OPEN, "leave open", "I don't know", "I do not know", "don't know", "do not know", "dunno", "idk",
  "no idea", "I have no idea", "no clue", "not sure", "I'm not sure", "I am not sure", "unsure",
  "je sais pas", "je ne sais pas", "ne sais pas", "sais pas", "j'sais pas", "chais pas", "jsp", "nsp",
  "je ne sais plus", "je sais plus", "aucune idée", "pas d'idée", "aucune piste", "pas sûr", "pas sûre",
  "je ne suis pas sûr", "je ne suis pas sûre", "je suis pas sûr", "je suis pas sûre", "laisser ouvert",
];

export const RECOMMENDED_MARK = " (recommended)";

/** Between an option's label and its description in the Options cell (`1. Label — description`): a label never
 *  holds it, so the first one ends the label. */
export const OPTION_SEPARATOR = " — ";

export const OPEN_QUESTIONS_HEADING = /^## .*Open questions/;

export const DECISIONS_HEADING = /^## (\d+\. )?Decisions\s*$/;

// ── Specs and change briefs ─────────────────────────────────────────────────

export const MUST_NOT_CHANGE = /^## (\d+\. )?What must not change/;

export const BLOCKING_CELL = /\| *Blocking *\|/;

export const ID_HEADING = /^#{3,4} (UC|BR|CH)-(\d+)\s*[—:-]\s*(.+)$/;

export const SPEC_TITLE = /^# (\S+) — (.+)$/;

export const BRIEF_TITLE = /^# (\S+) — (.+) — (bug|refactor|perf)\s*$/;

export const STATEMENT = "**Statement**";

// ── Plans and batch sheets ──────────────────────────────────────────────────

export const PLAN_TITLE = /^# (\S+)-PLAN — (.+)$/;

export const SUMMARY_HEADING = /^## 0\. Summary/;

export const BATCH_LINE = /^### Batch (F\d+) — (.+) — (open|done \((\d{4}-\d{2}-\d{2})\))$/;

export const BATCH_PREFIX = /^### Batch (F\d+) — (.*)$/;

export const STEP_BOX = /^- \[( |x|X)\] (\d+)\. (.*)$/;

export const SHEET_TITLE = /^# (\S+)-PLAN-(F\d+) — (.+?)( — done \((\d{4}-\d{2}-\d{2})\))?$/;

export const DEPENDS_ON = /\*\*Depends on\*\*: (.+)$/;
// The repository a batch runs in, in a folder of several (ADR 0054): a line of the batch in the plan, of `## Intent` in
// its sheet. The writer prints the label, the parser reads the line.
export const REPOSITORY_LABEL = "**Repository**: ";
export const REPOSITORY_LINE = /^\*\*Repository\*\*: (.+)$/;

export const STEP_HEADING = /^### Step (\d+) — (.+)$/;

export const TDD_LINE = /^TDD: RED \[( |x|X)\] GREEN \[( |x|X)\] COST \[( |x|X)\]$/;

export const DONE_LINE = /^Done \((\d{4}-\d{2}-\d{2})\) — /;

export const ASSUMPTION_ROW = /^\|\s*(H\d+)\s*\|(.*)\|(.*)\|\s*$/;

export const ASSUMPTION_BULLET = /^- (H\d+) — (.*) — to be validated by (.+)$/;

export const TICKED_TDD_LINE = "TDD: RED [x] GREEN [x] COST [x]";

export const OPEN_BOX = /(RED|GREEN|COST) \[ \]/;

export const APPLIED_ROW = /^\| *Applied rules *\|/;

export const BUILD_STEP = "Build and tests";

/** The state a batch line carries once the plan's review left Blocking questions: written by /dev-plan, read
 *  back as a state of its own, no parse problem. */
export const BLOCKED_STATE = "blocked";

// ── Verdicts ────────────────────────────────────────────────────────────────

export const VERDICT_TITLE = /^# (\S+)-VERIFY-(F\d+) — (\d{4}-\d{2}-\d{2} \d{2}:\d{2}) — (\S+)$/;

export const VERDICT_HEADING = /^##\s+Verdict\s+—\s+(VALID|GAPS)\s*$/;

export const VALIDATIONS_LINE = /^Validations: (.+)$/;

export const NOT_RUN_LINE = /^Not run: (.+)$/;

export const MEASURE_LINE = /^Measure: (.+)$/;

export const CORRECTION_LINE = /^\s*→ \/dev-batches (\S+) (F\d+) — correction: (.+)$/m;

export const CLOSE_LINE = /^\s*→ \/dev-batches (\S+) (F\d+) --close\s*$/;

/** The gap of the row dev-verify writes when the step's budget stopped the audit: not a finding of the code, so
 *  neither the learning harvest nor a resumed audit takes it as one. Its reason goes in the evidence. */
export const AUDIT_UNFINISHED_GAP = "the audit did not finish: the step's budget ran out";

/** The line dev-verify writes once the verdict file is written: that file, then the capture's folder. */
export const verdictWrittenLine = (verdict: string, capture: string): string => `written: ${verdict} — capture: ${capture}/`;
/** That line read back: the verdict file's folder (a work folder may hold a space), its prefix and its batch. */
export const WRITTEN_LINE = /^written: (.+)\/([A-Za-z0-9][A-Za-z0-9._-]*)-VERIFY-(F\d+)\.md\b/m;

/** The opening of the line dev-verify writes when a batch is VALID. */
export const batchValidOpening = (batch: string): string => `→ Batch ${batch} VALID.`;
/** That line read back, at the start of a line: the batch. */
export const VALID_LINE = /^→ Batch (F\d+) VALID\./m;

// ── Written by /dev-plan's sheet, read and edited by /dev-implement ─────────

export const ASSUMPTIONS_SECTION = "## Assumptions";
export const ASSUMPTIONS_TABLE_HEAD = ["| # | Assumption | To be validated by |", "|---|------------|--------------------|"];
export const DECISIONS_SECTION = "## Decisions";
/** The TDD line of a step not yet run: TDD_LINE reads it, OPEN_BOX finds its boxes. */
export const OPEN_TDD_LINE = "TDD: RED [ ] GREEN [ ] COST [ ]";
/** The name of the sheet's test policy section, after its `## `. */
export const TEST_POLICY_SECTION = "Test policy and scopes";
/** The head of a step's test table, in a sheet and in a correction step. */
export const STEP_TESTS_TABLE_HEAD = ["| # | Test | Level | Project | Ids |", "|---|------|-------|---------|-----|"];

// ── The owners /dev-learn may name ──────────────────────────────────────────

/** The files of Orkeon Code a motif may name, paths in the orkeon-code repository, which the learner's prompt lists
 *  and both its answer check and `--accept` read: the behaviour of each crew's prompt (changed first, ADR 0003), the
 *  design rules a plan classifies, the writers of the plan's, the spec's and the change brief's format, this file
 *  (the patterns and headings by which every reader of those formats reads them back), the gate's mechanical checks,
 *  then the charters of the auditor and of the reviewer. Each one is a file of this repository
 *  (tests/repository/learn-destinations). */
export const ORKEON_CODE_DESTINATIONS: readonly string[] = [
  "docs/crew-prompts.md",
  "src/shared/domain/dev/design-rules.ts",
  "src/crews/dev-plan/domain/plan-render.ts",
  "src/crews/dev-spec/domain/spec-render.ts",
  "src/crews/dev-change/domain/change-render.ts",
  "src/shared/domain/dev/markers.ts",
  "src/crews/dev-verify/domain/gate.ts",
  "src/crews/dev-verify/domain/auditor-charter.ts",
  "src/shared/domain/dev/reviewer-charter.ts",
];
