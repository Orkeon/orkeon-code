// /analyze over a folder of several repositories: the repository of a package, what crosses, and the external
// dependencies they share. Run:
//   node --test tests/crews/analyze/domain/repositories.test.ts
import { describe, it } from "node:test";
import { strictEqual, deepStrictEqual } from "node:assert";

import {
  externalName, namesNoFile, packageFolder, packageRepositories, platformName, repositoryDependencies, sharedExternals,
} from "../../../../src/crews/analyze/domain/repositories.ts";
import {
  ACROSS, ACROSS_DEPENDENCIES, ACROSS_REPOSITORIES, EXTERNAL_NAME_CASES, FOLDER_CASES, NAMES_NO_FILE_CASES,
  PLATFORM_CASES, SHARED_EXPECTED, SHARED_READS, importsOf, packageIn,
} from "./repositories.fixtures.ts";

describe("packageFolder", () => {
  for (const c of FOLDER_CASES) {
    it(c.name, () => {
      // Arrange
      const { pkg } = c;

      // Act
      const folder = packageFolder(pkg);

      // Assert
      strictEqual(folder, c.folder);
    });
  }
});

describe("namesNoFile", () => {
  for (const c of NAMES_NO_FILE_CASES) {
    it(c.name, () => {
      // Arrange
      const { pkg } = c;

      // Act
      const none = namesNoFile(pkg);

      // Assert
      strictEqual(none, c.none);
    });
  }
});

describe("packageRepositories", () => {
  it("gives each package the repository its code sits in, a folder that is no repository aside", () => {
    // Arrange
    const scanned = ACROSS;

    // Act
    const repositories = packageRepositories(scanned, ["api", "platform"]);

    // Assert
    deepStrictEqual([...repositories], ACROSS_REPOSITORIES);
  });

  it("names no repository when fewer than two folders are repositories", () => {
    // Arrange
    const scanned = [packageIn("api", "Api"), packageIn("api", "Api.Domain"), packageIn("docs", "convert")];

    // Act
    const repositories = packageRepositories(scanned, ["api"]);

    // Assert
    deepStrictEqual([...repositories], []);
  });

  it("gives the packages of a repository its name when the other repository holds no package read", () => {
    // Arrange
    const scanned = [packageIn("api", "Api"), packageIn("docs", "convert")];

    // Act
    const repositories = packageRepositories(scanned, ["api", "platform"]);

    // Assert
    deepStrictEqual([...repositories], [[scanned[0].fqn, "api"]]);
  });
});

describe("repositoryDependencies", () => {
  it("groups by pair of repositories the packages that depend on a package of the other", () => {
    // Arrange
    const repositories = new Map(ACROSS_REPOSITORIES);

    // Act
    const crossing = repositoryDependencies(ACROSS, repositories);

    // Assert
    deepStrictEqual(crossing, ACROSS_DEPENDENCIES);
  });

  it("finds nothing crossing when every dependency stays in its repository", () => {
    // Arrange
    const scanned = [packageIn("api", "Api", ["Api.Domain"]), packageIn("api", "Api.Domain"), packageIn("web", "Web")];
    const repositories = packageRepositories(scanned, ["api", "web"]);

    // Act
    const crossing = repositoryDependencies(scanned, repositories);

    // Assert
    deepStrictEqual(crossing, []);
  });
});

describe("externalName", () => {
  for (const c of EXTERNAL_NAME_CASES) {
    it(c.name, () => {
      // Arrange
      const { id } = c;

      // Act
      const name = externalName(id);

      // Assert
      deepStrictEqual(name, c.expected);
    });
  }
});

describe("platformName", () => {
  for (const c of PLATFORM_CASES) {
    it(c.name, () => {
      // Arrange
      const { external } = c;

      // Act
      const platform = platformName(external);

      // Assert
      strictEqual(platform, c.platform);
    });
  }
});

describe("sharedExternals", () => {
  it("lists the external dependencies two repositories or more import, the most shared first, with their modules", () => {
    // Arrange
    const reads = SHARED_READS;

    // Act
    const shared = sharedExternals(reads);

    // Assert
    deepStrictEqual(shared, SHARED_EXPECTED);
  });

  it("leaves out an external dependency one repository alone imports", () => {
    // Arrange
    const reads = [importsOf("web", { "src/a.ts": ["ext::npm::react"], "src/b.ts": ["ext::npm::react"] }), importsOf("api", {})];

    // Act
    const shared = sharedExternals(reads);

    // Assert
    deepStrictEqual(shared, []);
  });

  it("reads nothing from a repository the index did not answer for", () => {
    // Arrange
    const reads = [importsOf("web", { "src/a.ts": ["ext::npm::react"] }), { repository: "api", imports: null }];

    // Act
    const shared = sharedExternals(reads);

    // Assert
    deepStrictEqual(shared, []);
  });
});
