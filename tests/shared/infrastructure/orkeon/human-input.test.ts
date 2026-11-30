// createHumanInput over a stub of tools.humanInput: what each runtime provider returns, read as a person's answer or
// as nobody answering - never a default answer - and a form's answers read by question. Run:  node --test tests/shared/infrastructure/orkeon/human-input.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual } from "node:assert";

import { DECIDE_LATER, NO_ANSWER } from "../../../../src/shared/infrastructure/orkeon/markers.ts";
import {
  CHOICE_NOBODY, FORM_ANSWERS, FORM_FAILED, FORM_INPUT, FORM_NOBODY, FORM_QUESTIONS, FORM_REPLY, MULTI_NOBODY, TEXT_NOBODY, stub,
} from "./human-input.fixtures.ts";

describe("createHumanInput — choice", () => {
  it("sends the recommended first and a sentinel default, and returns the option picked", async () => {
    // Arrange
    const s = stub({ response: "B", was_default: false });

    // Act
    const answer = await s.human.choice("Q?", ["A", "B"]);

    // Assert
    deepStrictEqual(answer, { answered: true, value: "B" });
    deepStrictEqual(s.calls[0], { prompt: "Q?", input_type: "choice", choices: ["A", "B"], recommended: 0, default_value: NO_ANSWER });
  });

  for (const c of CHOICE_NOBODY) {
    it(c.name, async () => {
      // Arrange
      const human = c.human();

      // Act
      const answer = await human.choice("Q?", ["A", "B"]);

      // Assert
      deepStrictEqual(answer, { answered: false });
    });
  }
});

describe("createHumanInput — text and multi", () => {
  it("returns a typed text, trimmed", async () => {
    // Arrange
    const { human } = stub({ response: " yes " });

    // Act
    const answer = await human.text("Q?");

    // Assert
    deepStrictEqual(answer, { answered: true, value: "yes" });
  });

  for (const c of TEXT_NOBODY) {
    it(c.name, async () => {
      // Arrange
      const human = c.human();

      // Act
      const answer = await human.text("Q?");

      // Assert
      deepStrictEqual(answer, { answered: false });
    });
  }

  it("adds 'Decide later' first with no recommended index, and returns the values in the options' order", async () => {
    // Arrange
    const s = stub({ values: ["m2", "m1"] });

    // Act
    const answer = await s.human.multi("Pick", ["m1", "m2", "m3"]);

    // Assert
    deepStrictEqual(answer, { answered: true, values: ["m1", "m2"] });
    deepStrictEqual(s.calls[0], { prompt: "Pick", input_type: "multi", choices: [DECIDE_LATER, "m1", "m2", "m3"] });
  });

  for (const c of MULTI_NOBODY) {
    it(c.name, async () => {
      // Arrange
      const human = c.human();

      // Act
      const answer = await human.multi("Pick", ["m1"]);

      // Assert
      deepStrictEqual(answer, { answered: false });
    });
  }
});

describe("createHumanInput — form", () => {
  it("sends the questions as tabs with a sentinel default, each taking a free answer", async () => {
    // Arrange
    const s = stub(FORM_REPLY);

    // Act
    await s.human.form("dev-spec x", FORM_QUESTIONS);

    // Assert
    deepStrictEqual(s.calls[0], FORM_INPUT);
  });

  it("returns the answers in the order of the questions, a free answer trimmed", async () => {
    // Arrange
    const { human } = stub(FORM_REPLY);

    // Act
    const answer = await human.form("dev-spec x", FORM_QUESTIONS);

    // Assert
    deepStrictEqual(answer, { answered: true, answers: [{ values: ["B"] }, { text: "because" }] });
  });

  for (const c of FORM_ANSWERS) {
    it(c.name, async () => {
      // Arrange
      const { human } = stub(c.reply);

      // Act
      const answer = await human.form("t", FORM_QUESTIONS);

      // Assert
      deepStrictEqual(answer, { answered: true, answers: c.expected });
    });
  }

  for (const c of FORM_NOBODY) {
    it(c.name, async () => {
      // Arrange
      const human = c.human();

      // Act
      const answer = await human.form("t", FORM_QUESTIONS);

      // Assert
      deepStrictEqual(answer, { answered: false });
    });
  }

  for (const c of FORM_FAILED) {
    it(c.name, async () => {
      // Arrange
      const human = c.human();

      // Act
      const answer = await human.form("t", FORM_QUESTIONS);

      // Assert
      deepStrictEqual(answer, { answered: false, reason: c.reason });
    });
  }
});
