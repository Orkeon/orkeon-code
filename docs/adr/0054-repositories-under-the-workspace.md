# ADR 0054: the dev chain on a folder whose subfolders are repositories

- **Status**: accepted
- **Date**: 2026-11-30

## Context

Every step of the dev chain (`/dev-spec`, `/dev-change`, `/dev-plan`, `/dev-learn`, `/dev-implement`, `/dev-verify`,
`/dev-batches`) asks git for the top of the work tree and refuses to run unless it is the opened folder,
`/workspace`. A product often spans several repositories kept side by side under one folder, and a change to it
touches more than one of them: opened on that parent, the chain refused at its first step ("git reports no work
tree"), and opened on one repository it saw only that one.

Behind the check, the chain assumes one checkout throughout: one repository pack, one work folder, a shell that runs
every command in `/workspace`, batch worktrees under `/workspace/.orkeon/worktrees/`, one work branch, one push.

## Decision

1. **The checkouts of the opened folder.** When git reports the opened folder as the top of a work tree, it is the
   one checkout and nothing changes. When git reports no work tree there, the checkouts are the direct subfolders
   (one level, hidden ones skipped) that git reports as the top of their own; none of them is a refusal that says
   so. A folder inside a larger work tree is refused as before. One function (`resolveCheckouts`) answers for every
   step.
2. **The steps before the code run from the parent.** Spec, change, plan and learn read the whole folder. The work
   folder is the parent's (`/workspace/<work>/<code>/`, from the parent's optional pack, else the default). Each
   repository has its own pack, found under its own root; the plan's prompt receives the repositories with their
   commands and layout.
3. **A batch belongs to one repository.** In a folder of several, each batch of the plan carries a
   `**Repository**: <name>` line, and its sheet the same line in `## Intent`. A batch without one, or naming a
   folder that is not a repository, is a problem of the plan. With one checkout the line is absent, and present it is
   a problem. A spec may touch several repositories: the plan splits it into batches, one repository each.
4. **A batch runs against its checkout.** Implement, verify and batches take the batch's root (`CheckoutRoot`)
   where they took `/workspace`: their shell runs each command from the repository's subfolder (`rootedShell`, so the
   `Shell` port is unchanged), and the pack, the capture, the gate, the commit and the close are relative to it.
5. **Worktrees, branches and pushes by repository.** A batch's worktree sits under
   `<repository>/.orkeon/worktrees/<code>-<Fn>`; the work branch has the same name in every repository; a `VALID`
   batch is merged (`--ff-only`) into its repository's branch; the close pushes each repository it touched and opens
   one pull request per repository. The work folder lies outside every repository: it is seeded into the worktree
   and harvested back, as the untracked files already are.

## Consequences

- A single checkout behaves as before: every new line, field and check is absent or empty there.
- Paths in a spec, a plan and an inventory stay relative to the opened folder, so in a folder of several they start
  with the repository's folder; a step that runs in a repository makes them relative to it.
- The detection runs one `git rev-parse` per subfolder, fifty subfolders at most.
- The work lands in steps: the detection and the plan's line first, then the steps before the code, then implement
  and verify on a root, then the batches by repository.
