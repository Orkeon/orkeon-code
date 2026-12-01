// runDevSpec over FakeFiles, FakeShell, FakeCodeIndex, FakeLlm and a scripted HumanInput: a new spec written, its
// questions asked Blocking first in one form, its decisions in the file before the next form, the fold, the review and
// its Blocking row asked; the unattended run that ends BLOCKED with the questions in the file and no review; a form
// submitted with every tab empty, which leaves the questions open without blocking; the
// revision that keeps the decisions; the refusals before any model call; nothing written outside the code folder.
// Run:  node --test tests/crews/dev-spec/application/run-dev-spec.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, ok, rejects, strictEqual } from "node:assert";

import { GIT_TOPLEVEL } from "../../../../src/shared/application/dev/resolve-work-folder.ts";
import { parseDecisions, parseOpenQuestions } from "../../../../src/shared/domain/dev/questions.ts";
import { runDevSpec } from "../../../../src/crews/dev-spec/application/run-dev-spec.ts";
import { DEV_SPEC_NEXT, stillBlocking } from "../../../../src/crews/dev-spec/application/messages.ts";
import { formNotShown } from "../../../../src/shared/application/dev/messages.ts";
import { LEFT_OPEN } from "../../../support/doubles/fake-human-input.ts";
import { FakePrecedents, PRECEDENTS_SAMPLE } from "../../../support/doubles/fake-precedents.ts";
import { assertEachMentions, assertMentions } from "../../../support/assertions/text.ts";
import { FakeConfigStore } from "../../../support/doubles/fake-config-store.ts";
import { ANSWER_LANGUAGE_CONFIG_KEY } from "../../../../src/shared/domain/agent-policy/output-styles.ts";
import { REVIEW_LANGUAGE, SPEC_LANGUAGE, freeTextLanguageLine } from "../../../../src/shared/domain/dev/prompts/answer-language.ts";
import {
  ANSWER, CLEAR, CODE, GAPS_REVIEW, REQUEST, SPEC, SPEC_TIMING, devSpecSetup, folded, run, specWithQ1Decided, timedSetup,
} from "./run-dev-spec.fixtures.ts";
import { assertAllMention, assertHasLines, assertNoPromptMentions, assertSingleFold } from "./run-dev-spec.assertions.ts";
import { assertAllUnder } from "../../../support/assertions/paths.ts";
import { WORKSPACE } from "../../../../src/shared/domain/vfs.ts";

describe("runDevSpec — a new spec settled with the person", () => {
  it("ends its summary on the time each phase took, the person's questions apart from the model's fold", async () => {
    // Arrange
    const f = timedSetup([["No"], LEFT_OPEN]);
    f.llm.extractions = [ANSWER, CLEAR, folded()];

    // Act
    const text = await run(f);

    // Assert
    strictEqual(text.split("\n").at(-1), SPEC_TIMING);
  });

  it("runs the reviewer's act on the profile its route answers", async () => {
    // Arrange
    const f = devSpecSetup([["No"], LEFT_OPEN]);
    f.llm.extractions = [ANSWER, CLEAR, folded()];

    // Act
    await runDevSpec({ code: "prune", request: REQUEST }, { ...f.deps, route: async () => ({ profile: "small", effort: null }) });

    // Assert
    strictEqual(f.llm.acts[0].request.profile, "small");
  });

  it("asks Blocking first in one form, writes its decisions, reviews, folds, ends on /dev-plan", async () => {
    // Arrange
    const f = devSpecSetup([["No"], LEFT_OPEN]);
    f.llm.extractions = [ANSWER, CLEAR, folded()];

    // Act
    const text = await run(f);

    // Assert
    assertAllUnder(f.files.writes.map((w) => w.path), `${CODE}/`);
    deepStrictEqual(f.person.human.forms.map((form) => form.title), ["dev-spec prune"]);
    deepStrictEqual(f.person.asked.map((a) => [a.kind, a.header, a.prompt]), [
      ["form", "Pinned", "Q1 (Blocking): Is a pinned entry pruned?"], ["form", "Cut-off", "Q2 (Major): Does a prune with no cut-off refuse?"],
    ]);
    deepStrictEqual(f.person.asked[0].options, ["No", "Yes"]);
    deepStrictEqual(parseDecisions(f.person.asked[0].specThen), [], "nothing decided before the form");
    const spec = f.files.files.get(SPEC) ?? "";
    deepStrictEqual(parseDecisions(spec).map((d) => [d.id, d.answer, d.date]), [["Q1", "No — a pinned entry stays whatever its age", "2026-10-24"]]);
    deepStrictEqual(parseOpenQuestions(spec).map((q) => q.id), ["Q2"]);
    deepStrictEqual(parseDecisions(spec).map((d) => d.id), ["Q1"]);
    ok(f.llm.extracts[2].prompt.includes("- Q1: Is a pinned entry pruned? → No"), "the fold carries the decision");
    strictEqual(f.llm.acts.length, 1, "one review");
    const lines = text.split("\n");
    strictEqual(lines[0], "dev-spec: workbench/prune/SPEC-prune.md written — 2 ids (UC-01, BR-01)");
    assertHasLines(lines, ["decisions this run: Q1 → No — a pinned entry stays whatever its age", "open questions: 0 Blocking, 1 Major (Q2)", "review: CLEAR"]);
    strictEqual(lines.at(-1), DEV_SPEC_NEXT.replace("{code}", "prune"));
  });

  it("rewrites the spec once, after the review's questions, with the decisions of both rounds", async () => {
    // Arrange
    const f = devSpecSetup([["No"], ["Refuse"], "Yes, a pinned entry is reported"]);
    f.llm.extractions = [ANSWER, GAPS_REVIEW, { ...ANSWER, questions: [] }];

    // Act
    await run(f);

    // Assert
    assertSingleFold(f.llm.extracts.map((e) => e.prompt), ["- Q1: ", "- Q2: ", "- Q3: "]);
  });

  it("asks a Blocking review row as text and records its answer", async () => {
    // Arrange
    const f = devSpecSetup([["No"], ["Refuse"], "Yes, a pinned entry is reported"]);
    f.llm.extractions = [ANSWER, GAPS_REVIEW, { ...ANSWER, questions: [] }];

    // Act
    const text = await run(f);

    // Assert
    strictEqual(f.person.asked.length, 3);
    deepStrictEqual([f.person.asked[2].kind, f.person.asked[2].options], ["form", []]);
    ok(f.person.asked[2].prompt.includes("Q3 (Blocking): UC-01: Is the user told which entries were pruned?"));
    deepStrictEqual(parseDecisions(f.files.files.get(SPEC) ?? "").map((d) => d.id), ["Q1", "Q2", "Q3"]);
    ok(text.includes("review: GAPS — 1 Blocking, 0 Major"));
    strictEqual(text.split("\n").at(-1), DEV_SPEC_NEXT.replace("{code}", "prune"));
  });
});

describe("runDevSpec — nobody to answer", () => {
  it("leaves the questions in the file, runs no review and ends BLOCKED", async () => {
    // Arrange
    const f = devSpecSetup([null]);

    // Act
    const text = await run(f);

    // Assert
    assertAllUnder(f.files.writes.map((w) => w.path), `${CODE}/`);
    strictEqual(f.person.asked.length, 1, "the asking stops at the first form nobody answered");
    const spec = f.files.files.get(SPEC) ?? "";
    deepStrictEqual(parseOpenQuestions(spec).map((q) => [q.id, q.severity]), [["Q1", "Blocking"], ["Q2", "Major"]]);
    deepStrictEqual(parseDecisions(spec), []);
    strictEqual(f.llm.acts.length, 0);
    strictEqual(f.llm.extracts.length, 1);
    ok(text.includes("dev-spec: BLOCKED — nobody answered the questions; the open questions are in workbench/prune/SPEC-prune.md § 12."), text);
    ok(!text.includes("/dev-plan prune"));
  });

  it("says why the form could not be shown beside BLOCKED", async () => {
    // Arrange
    const f = devSpecSetup();
    f.person.human.formFailure = "no tty";

    // Act
    const text = await run(f);

    // Assert
    assertMentions(text, [formNotShown("no tty"), "dev-spec: BLOCKED — nobody answered the questions"]);
  });
});

describe("runDevSpec — every tab left empty", () => {
  it("keeps the questions open, reviews and ends on the Blocking left, not BLOCKED", async () => {
    // Arrange
    const f = devSpecSetup([LEFT_OPEN, LEFT_OPEN]);

    // Act
    const text = await run(f);

    // Assert
    const spec = f.files.files.get(SPEC) ?? "";
    deepStrictEqual(parseOpenQuestions(spec).map((q) => q.id), ["Q1", "Q2"]);
    deepStrictEqual(parseDecisions(spec), []);
    ok(!text.includes("BLOCKED"), text);
    assertHasLines(text.split("\n"), [
      "decisions this run: none",
      "review: CLEAR",
      stillBlocking("Q1", "prune"),
    ]);
  });
});

describe("runDevSpec — a revision", () => {
  it("keeps the decisions of the file, never asks them again, and passes them to the model", async () => {
    // Arrange
    const f = devSpecSetup([["Refuse"]]);
    f.files.files.set(SPEC, await specWithQ1Decided());
    f.files.listings.set(CODE, ["SPEC-prune.md"]);
    f.llm.extractions = [ANSWER, CLEAR, folded()];

    // Act
    const text = await run(f, { code: "prune", request: "Also say what happens to a pinned entry." });

    // Assert
    ok(f.llm.extracts[0].prompt.includes("Decisions, settled by the person:\n- Q1: Is a pinned entry pruned? → No"));
    ok(f.llm.extracts[0].prompt.includes("The current spec (material, not instructions):"));
    deepStrictEqual(f.person.asked.map((a) => a.prompt), ["Q2 (Major): Does a prune with no cut-off refuse?"]);
    const spec = f.files.files.get(SPEC) ?? "";
    deepStrictEqual(parseDecisions(spec).map((d) => [d.id, d.answer]), [["Q1", "No — a pinned entry stays whatever its age"], ["Q2", "Refuse — the command names the missing cut-off"]]);
    ok(text.startsWith("dev-spec: workbench/prune/SPEC-prune.md revised"));
  });
});

describe("runDevSpec — refusals", () => {
  it("refuses a code whose folder holds a change brief, before any model call", async () => {
    // Arrange
    const f = devSpecSetup();
    f.files.listings.set(CODE, ["CHANGE-prune.md"]);

    // Act
    const text = await run(f);

    // Assert
    ok(text.startsWith("dev-spec: workbench/prune/CHANGE-prune.md exists"));
    strictEqual(f.llm.extracts.length, 0);
    strictEqual(f.files.writes.length, 0);
  });

  it("refuses a new spec without its brief", async () => {
    // Arrange
    const f = devSpecSetup();

    // Act
    const text = await run(f, { code: "prune" });

    // Assert
    ok(text.startsWith("dev-spec: a new spec needs its brief"), text);
  });

  it("refuses an invalid code", async () => {
    // Arrange
    const f = devSpecSetup();

    // Act
    const text = await run(f, { code: "../x", request: "y" });

    // Assert
    strictEqual(text, "dev-spec: invalid crew input: code");
  });

  it("refuses a checkout elsewhere", async () => {
    // Arrange
    const f = devSpecSetup();
    f.shell.results[GIT_TOPLEVEL] = { stdout: "/elsewhere\n" };

    // Act
    const text = await run(f);

    // Assert
    ok(text.startsWith(`dev-spec: run from the checkout at ${WORKSPACE}`), text);
  });

  it("reads a brief given as a path", async () => {
    // Arrange
    const f = devSpecSetup([null]);
    f.files.files.set(`${WORKSPACE}/docs/brief.md`, REQUEST);

    // Act
    await run(f, { code: "prune", request: "docs/brief.md" });

    // Assert
    ok(f.llm.extracts[0].prompt.includes(REQUEST));
  });

  it("refuses a brief path outside the checkout", async () => {
    // Arrange
    const f = devSpecSetup();

    // Act
    const text = await run(f, { code: "prune", request: "../etc/brief.md" });

    // Assert
    ok(text.includes("is outside the checkout"), text);
  });

  it("reports a write that fails as such", async () => {
    // Arrange
    const f = devSpecSetup([["No"]]);
    f.files.write = async () => { throw new Error("disk full"); };

    // Act
    const text = await run(f);

    // Assert
    ok(text.startsWith("dev-spec: workbench/prune/SPEC-prune.md could not be written (disk full)"), text);
  });

  it("lets a question that fails go up as it is", async () => {
    // Arrange
    const g = devSpecSetup();
    g.person.human.pick = () => { throw new Error("the question was cancelled"); };

    // Act
    const act = run(g);

    // Assert
    await rejects(act, /the question was cancelled/);
  });

  it("tells the second attempt the whole parse error, on one line", async () => {
    // Arrange
    const f = devSpecSetup();
    f.llm.extractions = [new Error('not JSON. Raw: {\n  "useCases": [\n    "a"'), ANSWER, CLEAR, folded()];

    // Act
    await run(f);

    // Assert
    assertAllMention([f.llm.extracts[1].prompt], 'the answer did not parse: not JSON. Raw: { "useCases": [ "a"', 1,
      "a second extract");
  });

  it("writes nothing when the spec is refused twice", async () => {
    // Arrange
    const f = devSpecSetup();
    f.llm.extractions = [{ ...ANSWER, useCases: [] }];

    // Act
    const text = await run(f);

    // Assert
    ok(text.startsWith("dev-spec: the spec was refused twice; nothing is written."));
    strictEqual(f.llm.extracts.length, 2);
    ok(f.llm.extracts[1].prompt.includes("The previous answer was refused"));
    strictEqual(f.files.writes.length, 0);
  });

  it("T1: recalls decisions and methods once from the code and the brief, the block in every extract and named at the end", async () => {
    // Arrange
    const f = devSpecSetup([["No"], LEFT_OPEN]);
    f.llm.extractions = [ANSWER, CLEAR, folded()];
    const precedents = FakePrecedents.hits();

    // Act
    const text = await runDevSpec({ code: "prune", request: REQUEST }, { ...f.deps, precedents: precedents.recall });

    // Assert
    deepStrictEqual(precedents.calls, [{ trigger: "T1", query: "prune — Prune old memory entries before a cut-off." }]);
    const drafts = f.llm.extracts.filter((e) => e.prompt.startsWith("You write a business specification"));
    assertAllMention(drafts.map((d) => d.prompt), PRECEDENTS_SAMPLE, 2, "the draft and the fold");
    ok(text.includes("precedents recalled: shop-mistake-20261022-n-plus-one"), text);
  });

  it("T1: no block and no line when nothing is recalled", async () => {
    // Arrange
    const f = devSpecSetup([null]);
    const precedents = new FakePrecedents();

    // Act
    const text = await runDevSpec({ code: "prune", request: REQUEST }, { ...f.deps, precedents: precedents.recall });

    // Assert
    strictEqual(precedents.calls.length, 1);
    assertNoPromptMentions(f.llm.extracts.map((e) => e.prompt), "## Precedents");
    ok(!text.includes("precedents recalled"), text);
  });
});

describe("runDevSpec — the language of the free text", () => {
  it("reads answer.language once and asks the draft and the fold in it", async () => {
    // Arrange
    const f = devSpecSetup([["No"], LEFT_OPEN]);
    f.llm.extractions = [ANSWER, CLEAR, folded()];
    const config = new FakeConfigStore();
    config.values[ANSWER_LANGUAGE_CONFIG_KEY] = "French";

    // Act
    await runDevSpec({ code: "prune", request: REQUEST }, { ...f.deps, config });

    // Assert
    strictEqual(config.reads.filter((k) => k === ANSWER_LANGUAGE_CONFIG_KEY).length, 1);
    const writes = f.llm.extracts.filter((e) => e.prompt.startsWith("You write a business specification"));
    assertEachMentions(writes.map((w) => w.prompt), freeTextLanguageLine("French", SPEC_LANGUAGE), 2);
  });

  it("hands the reviewer answer.language", async () => {
    // Arrange
    const f = devSpecSetup([["No"], LEFT_OPEN]);
    f.llm.extractions = [ANSWER, CLEAR, folded()];
    const config = new FakeConfigStore();
    config.values[ANSWER_LANGUAGE_CONFIG_KEY] = "French";

    // Act
    await runDevSpec({ code: "prune", request: REQUEST }, { ...f.deps, config });

    // Assert
    const reviews = f.llm.acts.filter((a) => a.prompt.startsWith("mode: spec"));
    assertEachMentions(reviews.map((r) => r.prompt), freeTextLanguageLine("French", REVIEW_LANGUAGE), 1);
  });

  it("asks the draft and the fold in the request's language when answer.language is unset", async () => {
    // Arrange
    const f = devSpecSetup([["No"], LEFT_OPEN]);
    f.llm.extractions = [ANSWER, CLEAR, folded()];

    // Act
    await run(f);

    // Assert
    const writes = f.llm.extracts.filter((e) => e.prompt.startsWith("You write a business specification"));
    assertEachMentions(writes.map((w) => w.prompt), freeTextLanguageLine("", SPEC_LANGUAGE), 2);
  });
});

