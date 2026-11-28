// /analyze over a folder of several repositories: the repository of a package, what crosses, and the external
// dependencies they share. Run:
//   node --test tests/crews/analyze/domain/repositories.test.ts
import { describe, it } from "node:test";
import { strictEqual, deepStrictEqual } from "node:assert";

import {
  externalName, namesNoFile, noteReason, packageFolder, packageRepositories, platformName, repositoryDependencies,
  sharedDeclared, sharedExternals,
} from "../../../../src/crews/analyze/domain/repositories.ts";
import {
  ACROSS, ACROSS_DEPENDENCIES, ACROSS_REPOSITORIES, DECLARED_FOLDER_NOT_SCANNED, DECLARED_OUTSIDE,
  DECLARED_PARTLY_READ, DECLARED_WITH_NOTES,
  DECLARED_WITH_NOTES_EXPECTED, EXTERNAL_NAME_CASES, FOLDER_CASES, NAMES_NO_FILE_CASES, NOTE_REASON_CASES,
  PLATFORM_CASES, SHARED_DECLARED_CASES, SHARED_EXPECTED, SHARED_READS, declaredReads, importsOf, packageIn,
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

describe("sharedDeclared", () => {
  for (const c of SHARED_DECLARED_CASES) {
    it(c.name, () => {
      // Arrange
      const { scanned, repositoryOf, folders } = declaredReads(c.packages);

      // Act
      const reading = sharedDeclared(scanned, repositoryOf, folders);

      // Assert
      deepStrictEqual(reading.shared, c.expected);
    });
  }

  it("leaves out an id naming a package of the index at one version, counts each reason once with its packages, and the packages outside the repositories", () => {
    // Arrange
    const { scanned, repositoryOf, folders } = DECLARED_WITH_NOTES;

    // Act
    const reading = sharedDeclared(scanned, repositoryOf, folders);

    // Assert
    deepStrictEqual(reading, DECLARED_WITH_NOTES_EXPECTED);
  });

  it("reads nothing from packages whose manifest was not asked for", () => {
    // Arrange
    const scanned = [packageIn("api", "Api"), packageIn("billing", "Billing")];

    // Act
    const reading = sharedDeclared(scanned, new Map([[scanned[0].fqn, "api"], [scanned[1].fqn, "billing"]]), ["api", "billing"]);

    // Assert
    deepStrictEqual(reading, { shared: [], indexed: 0, asked: 0, read: 0, unread: [], notes: [], unplaced: 0 });
  });

  it("counts the packages whose manifest was read, and names the repositories none of whose was", () => {
    // Arrange
    const { scanned, repositoryOf, folders } = DECLARED_PARTLY_READ;

    // Act
    const reading = sharedDeclared(scanned, repositoryOf, folders);

    // Assert
    deepStrictEqual({ asked: reading.asked, read: reading.read, unread: reading.unread }, { asked: 4, read: 2, unread: ["data"] });
  });

  it("counts the manifest of a package outside every repository among those asked and read, as its notes are", () => {
    // Arrange
    const { scanned, repositoryOf, folders } = DECLARED_OUTSIDE;

    // Act
    const reading = sharedDeclared(scanned, repositoryOf, folders);

    // Assert
    deepStrictEqual({ asked: reading.asked, read: reading.read }, { asked: 2, read: 1 });
  });

  it("names a repository folder none of whose packages was read among those not compared", () => {
    // Arrange
    const { scanned, repositoryOf, folders } = DECLARED_FOLDER_NOT_SCANNED;

    // Act
    const reading = sharedDeclared(scanned, repositoryOf, folders);

    // Assert
    deepStrictEqual(reading.unread, ["data"]);
  });
});

describe("noteReason", () => {
  for (const c of NOTE_REASON_CASES) {
    it(`gives the reason of "${c.note}"`, () => {
      // Arrange
      const note = c.note;

      // Act
      const reason = noteReason(note);

      // Assert
      deepStrictEqual(reason, c.expected);
    });
  }
});
