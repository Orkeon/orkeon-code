// shared/domain/llm-profile.ts: the notation of `llm.profile` and the profile a crew input names. Run:
//   node --test tests/shared/domain/llm-profile.test.ts
import { describe, it } from "node:test";
import { deepStrictEqual, strictEqual } from "node:assert";
import { LLM_PROFILE_CONFIG_KEY, LLM_PROFILE_INPUT_KEY, actProfilesOf, agentKindProfileConfigKey, agentKindProfileOf, agentProfileOf, agentsProfileOf, llmProfileOf, llmProfileProblem, llmSessionProfileOf, spawnedActProfilesOf, spawnedAgentInput, takesPromptCache } from "../../../src/shared/domain/llm-profile.ts";
import { ACT_PROFILE_INPUTS, AGENT_KIND_PROFILES, AGENT_PROFILE_CHAIN, AGENTS_PROFILES, KIND_ACT_PROFILE_INPUTS, KIND_SPAWNED_INPUTS, CACHE_PROVIDERS, INPUT_PROFILES, KIND_CEILINGS, SPAWNED_ACT_PROFILE_INPUTS, SPAWNED_INPUTS, PROFILE_NAMES, SESSION_PROFILES, WRITER_PROFILE_CHAIN } from "./llm-profile.fixtures.ts";

describe("llmProfileProblem", () => {
  for (const c of PROFILE_NAMES) {
    it(c.name, () => {
      // Arrange
      const value = c.value;

      // Act
      const problem = llmProfileProblem(value);

      // Assert
      strictEqual(problem, c.problem);
    });
  }
});

describe("llmProfileOf", () => {
  for (const c of INPUT_PROFILES) {
    it(c.name, () => {
      // Arrange
      const input = c.input;

      // Act
      const profile = llmProfileOf(input);

      // Assert
      strictEqual(profile, c.profile);
    });
  }

  it("reads the field the command writes, llmProfile, for the key llm.profile", () => {
    // Arrange
    const names = { key: LLM_PROFILE_CONFIG_KEY, field: LLM_PROFILE_INPUT_KEY };

    // Act
    const pair = `${names.key} -> ${names.field}`;

    // Assert
    strictEqual(pair, "llm.profile -> llmProfile");
  });
});

describe("llmSessionProfileOf", () => {
  for (const c of SESSION_PROFILES) {
    it(c.name, () => {
      // Arrange
      const input = c.input;

      // Act
      const profile = llmSessionProfileOf(input);

      // Assert
      strictEqual(profile, c.profile);
    });
  }
});

describe("takesPromptCache", () => {
  for (const c of CACHE_PROVIDERS) {
    it(c.name, () => {
      // Arrange
      const provider = c.provider;

      // Act
      const takes = takesPromptCache(provider);

      // Assert
      strictEqual(takes, c.takes);
    });
  }
});

describe("agentsProfileOf", () => {
  for (const c of AGENTS_PROFILES) {
    it(c.name, () => {
      // Arrange
      const input = c.input;

      // Act
      const profile = agentsProfileOf(input);

      // Assert
      strictEqual(profile, c.profile);
    });
  }
});

describe("spawnedAgentInput", () => {
  for (const c of [...SPAWNED_INPUTS, ...KIND_SPAWNED_INPUTS]) {
    it(c.name, () => {
      // Arrange
      const input = c.input;

      // Act
      const spawned = spawnedAgentInput(input, "explorer");

      // Assert
      deepStrictEqual(spawned, c.spawned);
    });
  }
});

describe("actProfilesOf", () => {
  for (const c of ACT_PROFILE_INPUTS) {
    it(c.name, () => {
      // Arrange
      const input = c.input;

      // Act
      const profiles = actProfilesOf(input);

      // Assert
      deepStrictEqual(profiles, c.profiles);
    });
  }
});

describe("spawnedActProfilesOf", () => {
  for (const c of [...SPAWNED_ACT_PROFILE_INPUTS, ...KIND_ACT_PROFILE_INPUTS]) {
    it(c.name, () => {
      // Arrange
      const input = c.input;

      // Act
      const profiles = spawnedActProfilesOf(input, "explorer");

      // Assert
      deepStrictEqual(profiles, c.profiles);
    });
  }
});

describe("spawnedActProfilesOf, by kind", () => {
  for (const c of KIND_CEILINGS) {
    it(c.name, () => {
      // Arrange
      const input = c.input;

      // Act
      const profiles = spawnedActProfilesOf(input, c.kind);

      // Assert
      deepStrictEqual(profiles, c.profiles);
    });
  }
});

describe("agentKindProfileConfigKey", () => {
  it("names the explorer's key agents.explorer.profile", () => {
    // Arrange
    const kind = "explorer";

    // Act
    const key = agentKindProfileConfigKey(kind);

    // Assert
    strictEqual(key, "agents.explorer.profile");
  });
});

describe("agentKindProfileOf", () => {
  for (const c of AGENT_KIND_PROFILES) {
    it(c.name, () => {
      // Arrange
      const input = c.input;

      // Act
      const profile = agentKindProfileOf(input, "explorer");

      // Assert
      strictEqual(profile, c.profile);
    });
  }
});

describe("agentProfileOf", () => {
  for (const c of AGENT_PROFILE_CHAIN) {
    it(c.name, () => {
      // Arrange
      const input = c.input;

      // Act
      const profile = agentProfileOf(input, "explorer");

      // Assert
      strictEqual(profile, c.profile);
    });
  }
});

describe("agentProfileOf, the writer", () => {
  for (const c of WRITER_PROFILE_CHAIN) {
    it(c.name, () => {
      // Arrange
      const input = c.input;

      // Act
      const profile = agentProfileOf(input, "writer");

      // Assert
      strictEqual(profile, c.profile);
    });
  }

  it("names the writer's key agents.writer.profile", () => {
    // Arrange
    const kind = "writer";

    // Act
    const key = agentKindProfileConfigKey(kind);

    // Assert
    strictEqual(key, "agents.writer.profile");
  });
});
