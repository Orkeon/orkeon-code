// The case tables of the checkouts tests.

export interface BuildOutputCase {
  name: string;
  repositories: Array<{ name: string; buildOutputs: string[] }>;
  outputs: string[];
}

/** The build outputs of the repositories of a folder of several, each under its repository's folder. */
export const BUILD_OUTPUT_CASES: BuildOutputCase[] = [
  {
    name: "puts each repository's build outputs under its folder",
    repositories: [{ name: "app", buildOutputs: ["dist", "obj"] }, { name: "lib", buildOutputs: ["bin"] }],
    outputs: ["app/dist", "app/obj", "lib/bin"],
  },
  {
    name: "reads an output written with a leading ./ or slashes around it by its name",
    repositories: [{ name: "app", buildOutputs: ["./dist", "/out/", "build/"] }],
    outputs: ["app/dist", "app/out", "app/build"],
  },
  { name: "drops an empty output", repositories: [{ name: "app", buildOutputs: ["", "/", "./"] }], outputs: [] },
  { name: "gives none for a repository without a pack", repositories: [{ name: "app", buildOutputs: [] }], outputs: [] },
];
