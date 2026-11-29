/// <reference path="../../../../src/crews/.orkeon/orkeon.d.ts" />
// The children of a crew run over the runtime (A-3): the ChildRuntime adapter, the child's body
// and withChildAct, over a hand-made agent context and crew. Run:
//   node --test tests/shared/infrastructure/orkeon/child-agents.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, match, rejects, strictEqual } from "node:assert";

import { childAgentBody, createChildRuntime, liveIssuedKey, takeIssuedKey, withChildAct } from "../../../../src/shared/infrastructure/orkeon/child-agents.ts";
import { parseSnapshot, snapshotKey } from "../../../../src/shared/domain/agents/instances.ts";
import { FakeLlmFacade } from "../../../support/doubles/fake-llm-facade.ts";
import { FakeLogger } from "../../../support/doubles/fake-logger.ts";
import { REVIEW_STEPS, STOPS, base, board, fakeRun, openReview, spec, ticking } from "./child-agents.fixtures.ts";

describe("takeIssuedKey", () => {
  it("takes a key the runtime issued", () => {
    // Arrange
    const run = fakeRun();
    const key = createChildRuntime(run.ctx, run.crew).nextKey("main-loop:verify");

    // Act
    const taken = takeIssuedKey(key);

    // Assert
    strictEqual(taken, true);
  });

  it("refuses a key the second time, once a body took it", () => {
    // Arrange
    const run = fakeRun();
    const key = createChildRuntime(run.ctx, run.crew).nextKey("main-loop:explore");
    takeIssuedKey(key);

    // Act
    const taken = takeIssuedKey(key);

    // Assert
    strictEqual(taken, false);
  });

  it("refuses a key retired before a body took it", () => {
    // Arrange
    const run = fakeRun();
    const runtime = createChildRuntime(run.ctx, run.crew);
    const key = runtime.nextKey("main-loop:explore");
    runtime.retire(key);

    // Act
    const taken = takeIssuedKey(key);

    // Assert
    strictEqual(taken, false);
  });

  it("hands out keys a model cannot write from the counter alone", () => {
    // Arrange
    const run = fakeRun();
    const runtime = createChildRuntime(run.ctx, run.crew);

    // Act
    const key = runtime.nextKey("main-loop:verify");

    // Assert
    match(key, /^main-loop:verify:\d+:[0-9a-z]+$/);
  });

  it("refuses a key the runtime never issued", () => {
    // Arrange
    const key = "main-loop:verify:0";

    // Act
    const taken = takeIssuedKey(key);

    // Assert
    strictEqual(taken, false);
  });
});

describe("liveIssuedKey", () => {
  it("holds a key a body took", () => {
    // Arrange
    const run = fakeRun();
    const key = createChildRuntime(run.ctx, run.crew).nextKey("main-loop:explore");
    takeIssuedKey(key);

    // Act
    const live = liveIssuedKey(key);

    // Assert
    strictEqual(live, true);
  });

  it("drops a key a body took once its fan-out retired it", () => {
    // Arrange
    const run = fakeRun();
    const runtime = createChildRuntime(run.ctx, run.crew);
    const key = runtime.nextKey("main-loop:explore");
    takeIssuedKey(key);
    runtime.retire(key);

    // Act
    const live = liveIssuedKey(key);

    // Assert
    strictEqual(live, false);
  });
});

describe("createChildRuntime", () => {
  it("maps the crew's instances", () => {
    // Arrange
    const run = fakeRun();
    const rt = createChildRuntime(run.ctx, run.crew);
    rt.spawn("dev-reviewer", "{}");

    // Act
    const instances = rt.instances();

    // Assert
    deepStrictEqual(instances, [{ id: "a1", agent: "01JID-dev-reviewer", state: "running" }]);
  });

  for (const c of STOPS) {
    it(`maps the crew's stop: ${JSON.stringify(c.id)} ${c.stopped ? "stopped" : "not stopped"}`, () => {
      // Arrange
      const run = fakeRun();
      const rt = createChildRuntime(run.ctx, run.crew);
      rt.spawn("dev-reviewer", "{}");

      // Act
      const stopped = rt.stop(c.id);

      // Assert
      strictEqual(stopped, c.stopped);
    });
  }

  it("pauses on a receive with the timeout, and swallows the timeout", async () => {
    // Arrange
    const run = fakeRun();
    const rt = createChildRuntime(run.ctx, run.crew);
    rt.spawn("dev-reviewer", "{}");

    // Act
    await rt.pause(1000);

    // Assert
    deepStrictEqual(run.receives, [{ timeout: 1000 }]);
  });

  it("maps the crew's memory", async () => {
    // Arrange
    const run = fakeRun();
    const rt = createChildRuntime(run.ctx, run.crew);
    rt.spawn("dev-reviewer", "{}");
    await rt.pause(1000);

    // Act
    const value = await rt.read("dev-plan:child:1");

    // Assert
    strictEqual(value, run.memory.get("dev-plan:child:1"));
  });

  it("lets a pause fail on any error but the timeout", async () => {
    // Arrange
    const run = fakeRun();
    const rt = createChildRuntime(run.ctx, run.crew);
    run.setReceiveError(new Error("cancelled"));

    // Act
    const act = rt.pause(1000);

    // Assert
    await rejects(act, /cancelled/);
  });
});

describe("childAgentBody", () => {
  it("acts on its call and leaves the reply under its key", async () => {
    // Arrange
    const run = fakeRun();
    const facade = new FakeLlmFacade();
    facade.actResult = { output: "the review", iterations: 2 };
    const body = childAgentBody(() => undefined);
    const input = JSON.stringify({ key: "k1", prompt: "review", request: { system: "S", effort: "high" } });

    // Act
    const reply = await body(input, { ...run.ctx, llm: facade, instanceId: "a3" });

    // Assert
    strictEqual(reply, "the review");
    deepStrictEqual(run.memory.get("k1"), { ok: true, reply: "the review" });
    strictEqual(run.memory.get("k1:instance"), "a3");
    deepStrictEqual(facade.calls[0].args, ["review", { system: "S", effort: "high" }]);
  });

  it("acts on the Llm its caller dressed", async () => {
    // Arrange
    const run = fakeRun();
    const dressed = base();
    const body = childAgentBody(() => undefined, () => dressed);
    const input = JSON.stringify({ key: "k1", prompt: "review", request: { system: "S" } });

    // Act
    const reply = await body(input, { ...run.ctx, llm: new FakeLlmFacade() });

    // Assert
    strictEqual(reply, "inline");
    deepStrictEqual(dressed.acts, [{ prompt: "review", request: { system: "S" } }]);
  });

  it("leaves the failure under its key and rethrows", async () => {
    // Arrange
    const run = fakeRun();
    const facade = new FakeLlmFacade();
    facade.actResult = new Error("model down\nstack");
    const body = childAgentBody(() => undefined);

    // Act
    const act = body(JSON.stringify({ key: "k1", prompt: "p" }), { ...run.ctx, llm: facade });

    // Assert
    await rejects(act, /model down/);
    deepStrictEqual(run.memory.get("k1"), { ok: false, error: "model down" });
  });

  it("refuses an input that is not a call", async () => {
    // Arrange
    const run = fakeRun();
    const body = childAgentBody(() => undefined);

    // Act
    const act = body("nope", { ...run.ctx, llm: new FakeLlmFacade() });

    // Assert
    await rejects(act, /not a child call/);
  });
});

describe("withChildAct", () => {
  it("runs the act in a child, adds the child agent, and fills the crew's effort", async () => {
    // Arrange
    const run = fakeRun();
    const llm = withChildAct(base(), run.ctx, run.crew, { board: board(), clock: ticking(), log: new FakeLogger(), effort: "low" }, spec);

    // Act
    const reply = await llm.act("p1", {});

    // Assert
    strictEqual(reply, "reply of a1");
    deepStrictEqual(run.added, ["dev-reviewer"]);
    deepStrictEqual(run.spawned.map(([, i]) => JSON.parse(String(i)).request.effort), ["low"]);
  });

  it("adds the child agent once over two acts, and keeps the effort an act names", async () => {
    // Arrange
    const run = fakeRun();
    const llm = withChildAct(base(), run.ctx, run.crew, { board: board(), clock: ticking(), log: new FakeLogger(), effort: "low" }, spec);
    await llm.act("p1", {});

    // Act
    const reply = await llm.act("p2", { effort: "high" });

    // Assert
    strictEqual(reply, "reply of a2");
    deepStrictEqual(run.added, ["dev-reviewer"]);
    deepStrictEqual(run.spawned.map(([, i]) => JSON.parse(String(i)).request.effort), ["low", "high"]);
  });

});

describe("openChildAct", () => {
  for (const step of REVIEW_STEPS) {
    it(`runs ${step}'s review in a child that /tasks reads under ${step}`, async () => {
      // Arrange
      const { run, state, child } = openReview(step);

      // Act
      const reply = await child.llm.act("p", {});

      // Assert
      strictEqual(reply, "reply of a1");
      deepStrictEqual(run.added, ["dev-reviewer"]);
      const live = parseSnapshot(await state.readState(snapshotKey(step)));
      deepStrictEqual([live?.crew, live?.step, live?.open], [step, step, true]);
      deepStrictEqual(live?.instances.map((i) => [i.charter, i.task, i.state]), [["dev-reviewer", `review of the ${step}`, "completed"]]);
    });

    it(`closes the run of ${step}'s review`, async () => {
      // Arrange
      const { state, child } = openReview(step);
      await child.llm.act("p", {});

      // Act
      await child.close();

      // Assert
      strictEqual(parseSnapshot(await state.readState(snapshotKey(step)))?.open, false);
    });
  }
});
