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
   folder is the parent's (`/workspace/<work>/<code>/`, from `dev.workDir`, else the parent's optional pack, else the default). Each
   repository has its own pack, found under its own root; the plan's prompt receives the repositories with their
   commands and layout.
3. **A batch belongs to one repository.** In a folder of several, each batch of the plan carries a
   `**Repository**: <name>` line, and its sheet the same line in `## Intent`. A batch without one, or naming a
   folder that is not a repository, is a problem of the plan. With one checkout the line is absent, and present it is
   a problem. A spec may touch several repositories: the plan splits it into batches, one repository each.
   `/dev-batches` stops at its preflight on a sheet whose line names another repository than the plan's.
4. **A batch runs under a worktree of its repository.** Implement and verify already run a parallel batch under a
   working root, its worktree, where `/workspace` names that root at every boundary (`path-rebase.ts`: the files,
   the shell and its jobs, the tools of the roles, their briefs). A batch of a folder of several runs the same way,
   under a worktree of its repository: the steps' code is unchanged, and the repository's pack, capture, gate and
   commit come with the root. A sheet therefore writes its paths relative to its repository (the plan checks every
   anchor lies inside it, then the sheet drops the folder). `/dev-implement` and `/dev-verify` typed in the parent
   are refused and name `/dev-batches`, which makes the worktree.
5. **Worktrees, branches and pushes by repository.** A batch's worktree sits under
   `<repository>/.orkeon/worktrees/<code>-<Fn>`, made even at concurrency 1 since no batch runs on the parent; the
   work branch is named after the code in every repository, by that repository's pack; a `VALID` batch is merged
   (`--ff-only`) into its repository's branch; the preflight checks git in each repository whose batches remain; the
   close pushes each repository it touched and opens one pull request per repository, its body named after the
   repository. The work folder lies outside every repository: it is seeded into the worktree, with the repository's
   own pack, and harvested back, as the untracked files already are; each repository ignores it, as it ignores
   `.orkeon/`. A wave's batches run at the same time whatever their repository (`--concurrency` at most in all), and a close that failed part way skips,
   on the next run, the repositories it already closed.

## Consequences

- A single checkout behaves as before: every new line, field and check is absent or empty there.
- Paths in a spec, a plan and an inventory stay relative to the opened folder, so in a folder of several they start
  with the repository's folder; a batch sheet's paths are relative to its repository, where its batch runs.
- In a folder of several, a batch is run, audited and closed by `/dev-batches` only: there is no typed
  `/dev-implement` nor `/dev-verify` on the parent.
- The detection lists the opened folder (a thousand entries at most), sorts the visible subfolders and runs one
  `git rev-parse` on each of the first fifty. A symlinked or nested repository is not counted.
- `/dev-change` from an issue names its repository (`app#12`, `owner/repo#12`): a bare `#12` is refused, since the
  folder has no one remote.
- The work lands in steps: the detection and the plan's line first, then the steps before the code, then the sheet's
  paths and the refusal of a typed batch step, then the batches by repository.
