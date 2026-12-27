# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added — the main turn's own act can be routed

- `route.turn` (`on`/`off`, off when omitted): with `route.agents` on, the host's decision model picks the profile of
  the main turn's own act among `route.ladder`, once per turn, on the request, as it does for the agents the turn
  spawns. The turn's `llm.profile` is the ceiling, the floor is the rule `.orkeon/route-rules.json` sets for the crew
  `main-loop`, and an unsure pick leaves the turn on its profile. With `route.effort` on the pick chooses the thinking
  level too, never above the one in place; the iterations do not change. Nothing is asked under a `/model` override.
- `route.turn.minEffort` names the lowest thinking level that pick may give the turn: a level under it is raised to it.
- `route.turn.unsure` names the rung of the ladder the turn takes when that pick is not sure enough, in place of the
  turn's profile: the top of the ladder is then taken only on a sure pick.

## [1.2.0] - 2026-12-21

### Added — the effort of a headless turn

- `main-loop` takes an `effort` input (`low`, `medium`, `high`, `xhigh` or `max`): a headless turn
  (`orkeon-code run main-loop --inputs '{…}'`) runs at that level, its iterations and the provider's thinking
  included, over the session's `/effort`, which it does not change. A value that names no level is ignored; the log's flags
  line says the level came from the input.

### Changed — `/resume` and `--resume` find a session by what was asked in it

- `/resume` opens a panel over the project's saved sessions: how long ago, how many messages, the title or, without one,
  the first request, and the last request. Enter resumes, Esc changes nothing. `/resume show`, or a console without
  panels, keeps the list, now numbered.
- `/resume <words>` and `orkeon-code --resume <words>` search the titles and the requests: one match is resumed,
  several are offered. A number and an id, or the start of one, still work.
- `orkeon-code --resume` shows the first request in place of `(untitled)`, and a readable date. Closing its question
  with Ctrl-D starts nothing; it used to resume the newest session.
- Once resumed, the session's last request and answer are shown, and the session left is in `/resume` at once.

### Fixed — a resumed session could lose turns

- Resuming a session, carrying it on, leaving it, then coming back to it loaded its old version, and the next start deleted the
  newer one. `/resume` now offers the newest version, and a start deletes a version only when a newer one holds all
  its messages.
- A saved session is dated by its last save, no longer by the start that filed it.
- While a turn runs or is queued, `/resume` says so and loads nothing. The answer used to land in the
  session just loaded.

### Fixed — an audit in a work folder with a space

- A VALID batch whose work folder has a space in its name (`HARNESS_WORK_DIR`) goes on to its close: the chain did not
  read the audit's line, and a parallel wave answered that no verdict was written.

### Fixed — `/export` wrote a conversation without its messages

- When the runtime stored the messages under `Role` and `Content`, `/export` wrote each one as `**?:**` with no text. It
  now reads them in either casing.

### Changed — the pin moves to Orkeon 1.6.0

- The pin moves to Orkeon `main` `13a15ab`, the tagged commit of Orkeon `1.6.0` (Orkeon #556), and
  `.config/dotnet-tools.json` names `1.6.0`: the source, tool, docker and package modes run the same runtime again.
  The runtime brings what follows; Orkeon Code adopts none of it in its own code.
- `Microsoft.Bcl.Cryptography`, which the runtime pulls in through another package, is held at `10.0.16`: the
  versions before it fall under the denial-of-service advisory GHSA-jhxf-6qff-p2jg (Orkeon #543).
- A file deleted while a folder is being listed or searched no longer ends the listing: the entry is skipped and the
  rest follows (Orkeon #538).
- A file left out of a listing made under an agent's file scope, such as a `.dll` of a build folder, is logged at Debug
  instead of as two warnings. An access the agent attempts itself still warns when it is refused (Orkeon #541).
- `chat_list` says what the allowed places leave out: `left_out` counts those places and `note` names the setting that
  opens them, so an empty list no longer reads as an account without chats (Orkeon #542). The typings change on these
  two fields and one comment, nothing else.
- [Chat](docs/chat.md) explains the two fields, and no longer says that the image of the last release lacks the chat
  tools.
- The `browser` tool takes the engine `obscura`, headless and experimental, on every runtime at `1.6.0`, with its key
  `AllowPrivateNetwork` (`false` by default). Obscura is not part of Orkeon: it runs where you installed it, so in
  docker mode only through an image that adds it or the tool bridge to a machine that has it (Orkeon #549).
- A compaction that fails because the system prompt, the task and the tool definitions alone are at or over the
  trigger says so: its warning names the figures and `ContextWindowTokens`, the setting to correct (Orkeon #542).
- `chat_read` says that a channel reads as its root messages and how to read the replies under one; a `team:<team>`
  place in a call is still refused, now with the reason (Orkeon #542).
- `orkeon runs list` writes `waiting_for_input` for a run stopped on a question, where it wrote `waitingForInput`
  (Orkeon #552).
- The `orkeon-host` run API gains `GET /crews`, `GET /events`, `GET /runs?status=`, `POST /runs/{id}/resume`,
  `Orkeon:Host:Api:ResumeOnAnswer` and CORS (Orkeon #544–#547, #551); [Headless](docs/headless.md) points to it.
- The `Orkeon.*` packages depend on one another at one exact version: a .NET host upgrades them together
  (Orkeon #534).
- `/release-notes` names `1.6.0` as the release every mode runs, and its commit.

## [1.1.0] - 2026-12-01

### Changed — the pin moves to Orkeon 1.5.0

- The pin moves to Orkeon `main` `5efd1e6`, the tagged commit of Orkeon `1.5.0` (Orkeon #525): the source, tool,
  docker and package modes run the same runtime again, and `.config/dotnet-tools.json` names `1.5.0`. The typings do
  not change and nothing is adopted: `1.5.0` is the commit `847cda1` this release was built on, its changelog dated
  and its public API shipped.
- In the tool and docker modes the main loop runs (its explorer is read-only, Orkeon #503), the `browser` tool and the
  chat tools are offered, the thinking level reaches the `agent-cli` provider, and the question form of `/dev-spec`
  and `/dev-change` opens, as in the source mode.
- `/release-notes` names `1.1.0` on Orkeon `1.5.0`.

### Changed — the dev questions open as a tabbed form

- `/dev-spec` and `/dev-change` ask their open questions together in a form, one tab per question named by a short
  topic, at most four tabs a form, Blocking first. Each option comes with a line saying what choosing it implies, the
  recommended one first, and every tab also takes a free answer. The answers of a form are written under Decisions
  before the next form opens.
- "Leave it open" is gone: a tab left without an answer keeps its question open, and a form submitted with every tab
  empty keeps all its questions open and the next form is asked. Nobody answering (no reply at all, the observed runner
  `orkeon run --events` included) stops the round at once: every question stays in the file and the step ends on
  `<crew>: BLOCKED — nobody answered the questions`.
- A form the runtime could not show (an error, or a host without `human_input`) now says why in a warning of the
  end message, beside `BLOCKED`, instead of reading as nobody answering in silence.
- The form needs Orkeon #514, which Orkeon `1.5.0` carries: on an older runtime every question round reads `BLOCKED`
  with the warning `the form could not be shown: Unknown input_type 'form'…`.
- A decision records the option picked with its description (`Label — description`).
- The recommended option of each tab is marked as such in the form, without being preselected. An options cell edited by hand loses an option
  without a label and a label repeating an earlier one, so the form never refuses its question. A form withdrawn because the command
  stopped leaves its questions open without a warning.
- A question the review of a spec or a brief adds is asked like a draft's: with a topic for its tab and, when it is a
  choice, its answers as pickable options, the recommended one first, instead of choices written in its text and
  typed as a free answer.
- The open-questions table gains a Topic column and writes each option as `Label — description`; a file written before
  still reads, its questions without topic and their options without description.
- `/dev-spec`, `/dev-change`, `/dev-learn`, `/dev-plan`, `/dev-implement`, `/dev-verify` and `/dev-batches` write
  their questions, options, files, review questions and audit findings in the session's `answer.language` when one is
  set, else in the language of the request or of the file they work from (the spec, the sheet, the files under
  review); ids, severities, verdicts, `TBD` and the labels code reads back (`Cost:`, `Assumption:`) stay as they are,
  the code a batch writes and the names of its tests follow the repository's conventions, and the lines `/dev-learn`
  proposes follow their owner file. A question may close with the full-width (`？`) or the Arabic (`؟`) question mark.

### Fixed — the question form

- A question the rewrite of a spec or a change brief adds after the answers is now asked before the run ends, instead
  of staying open unseen. `/dev-change` asks it and folds its answer again, twice at most a round; `/dev-spec` asks it
  once after its single rewrite and keeps its answer under Decisions. A question the rewrite only retouches (case,
  accents, punctuation) keeps its id and is not asked again.
- A free answer that only says the person does not know ("I don't know", "no idea", "je ne sais pas", "aucune idée",
  "?", in any case, with or without accents) keeps its question open like an empty tab, instead of being recorded as
  a decision the plan has nothing to go on with. A longer answer ("je sais pas, plutôt X"), a word that may be a value
  ("unknown", "inconnu"), another symbol alone ("👍", "-") and a picked option are still decisions.
- A review question that opens with the use case or rule it is about ("UC-02 (…)") no longer names it twice.

### Fixed — a spec or a plan refused for a word or a long title

- `/dev-spec` no longer refuses a spec whose vocabulary defines a term only an open question names (a term kept for
  what is still undecided): the check that each term is used now reads the open questions too. Twice refused, the
  draft wrote nothing before.
- `/dev-plan` cuts a step title longer than 100 characters and a feature longer than 80 at their last word that fits,
  and a test name longer than 120 at its last `_` or space that fits, where it refused the plan; `/dev-spec` and
  `/dev-change` cut the same way a name longer than 80 characters (the spec's or the brief's, a use case's, a rule's, a
  criterion's): a plan, a spec or a brief written in a language that words a behaviour longer than English was refused
  twice and nothing was written. A pinned test's name, and one with no break to cut at, are still refused when too
  long: a cut would no longer name the test. Two step titles of a batch, or two test names of the plan, that a cut
  would make the same stay whole and are refused for their length, which the model can mend, rather than as a repeat
  it never wrote.

### Added — the dev chain on a folder of several repositories

- A folder that is no git work tree but whose direct subfolders are repositories is read as a set of checkouts ([ADR
  0054](docs/adr/0054-repositories-under-the-workspace.md)). The first 50 visible subfolders, in name order, are probed,
  among the first 1000 entries listed; a symlinked or nested repository is not counted. The work folder and the dev
  state stay in the opened folder, and each repository's pack is read under its own folder.
- `/dev-spec`, `/dev-change`, `/dev-plan` and `/dev-learn` run from such a folder, and each repository's build outputs
  are left out of the inventories. `/dev-change` from an issue needs its repository: `app#12` or `owner/repo#12`, a bare
  `#12` is refused. `owner/repo#12` (read through `gh -R`) is new in a single checkout too. `/dev-plan` shows the
  planner each repository with its commands and layout, writes them per repository in the plan, gives every batch one
  repository on a `**Repository**:` line, and refuses a batch that names none, names one the folder does not hold, or
  anchors a file or a test project outside it, a file under a repository's `.claude/` or `.orkeon/`, or a test project
  through `..`; a second `**Repository**:` line in a batch or a sheet's Intent is a format problem. A repository is
  named by its folder's name as it is (a space or a leading `_` included) in `app x#12` and before a repro command.
  `/dev-learn` offers the opened folder's guidance files and each repository's, shared out up to its cap, and reads a
  harness owner through the deployed copy of the repository that holds it.
- A batch sheet writes its paths relative to its repository, where the batch runs. In such a folder `/dev-implement` and
  `/dev-verify` are refused and name `/dev-batches <code>`, as are `/dev-batches <code> F<n>` and its `--audit`.
  `/dev-status` cannot check what git ignores there.
- `/dev-batches` in such a folder runs every batch under a worktree of its repository
  (`<repository>/.orkeon/worktrees/<code>-F<n>`), even at `--concurrency 1`: a typed run first hands itself on with the
  budget of a wave. A wave's batches, `--concurrency` at most in all, run at the same time whatever their repository;
  each is seeded with its repository's pack and merged into that repository's work branch. A sheet whose repository
  differs from the plan's stops the preflight, which checks git in each repository whose batches remain. Each repository
  must ignore `.orkeon/` and the work folder (a line each in `<repository>/.git/info/exclude`); a local setting or
  memory it does not ignore is not seeded, with a ⚠ line. The close pushes each repository the plan changes and opens,
  or hands over, one pull request per repository, its body under `<work>/pr-<repository>-<branch>/` (the branch's `/` as
  `-`); a run again after a close that failed part way skips the repositories already closed. Each repository's close
  follows its batches' branch pattern (its pack's, else the opened folder's), and the close stops (BLOCKED) while a
  batch names no repository or an unknown one.

### Changed — the pin moves to Orkeon `847cda1` (#522)

- The pin is Orkeon `main` after #522, twenty commits past `1.4.0`
  ([ADR 0055](docs/adr/0055-orkeon-after-514.md), note on #522): a dev crew launched by `orkeon-code run` reaches the
  human input tool (#521), so it asks its questions in a form where it said the form could not be shown. The typings
  did not change.

### Changed — the pin moves to Orkeon `b1b92b5` (#520)

- The pin is Orkeon `main` after #520, nineteen commits past `1.4.0`
  ([ADR 0055](docs/adr/0055-orkeon-after-514.md), note on #520): under the observed runner, a form nobody replies to
  comes back marked as answered by default (#519), as under the auto-approver. The typings did not change.

### Changed — the pin moves to Orkeon `049961d` (#518)

- The pin is Orkeon `main` after #518, eighteen commits past `1.4.0`
  ([ADR 0055](docs/adr/0055-orkeon-after-514.md), note on #518): the REPL marks a question's recommended option even
  when the question sets a default value (#517); the rest of #518 is a Sonar cleanup with no behaviour change. The
  typings did not change.

### Changed — the pin moves to Orkeon `5565bca` (#516, untagged 1.5.0)

- The pin is Orkeon `main` after #516, seventeen commits past `1.4.0`, at the untagged 1.5.0
  ([ADR 0055](docs/adr/0055-orkeon-after-514.md), note on #516): the "Indexing codebase" bar leaves the status line once the index is built (#515), no longer at the end of
  the command that built it, such as `/dev-spec` in a project without an index.

### Changed — the pin moves to Orkeon `d42e257` (#514)

- The pin is Orkeon `main` after Orkeon #514 ([ADR 0055](docs/adr/0055-orkeon-after-514.md)): `human_input` asks
  questions together in a tabbed form, which /dev-spec and /dev-change now use; the typings are regenerated from it.

### Changed — the pin moves to Orkeon `3673423` (#513)

- The pin is Orkeon `main` after Orkeon #513, fifteen commits past `1.4.0`
  ([ADR 0053](docs/adr/0053-orkeon-after-505.md), note on #512). A `spawn_agent` is judged against its caller's own
  chain of spawns: a second spawn of the explorer in one message is no longer refused as a recursion, it waits for
  the first one. The turn's callback still refuses it, naming `explore_parallel`, where the briefs run at once.

### Changed — the pin moves to Orkeon `ea60fe0` (#505)

- The pin is Orkeon `main` after Orkeon #505, twelve commits past `1.4.0`
  ([ADR 0053](docs/adr/0053-orkeon-after-505.md)). The read-only `spawn_agent` calls of one message run together
  (#504): an explorer and a verifier spawned in one message overlap, a second spawn of the explorer in the
  same message waits for the first (#513, above). An explorer stopped at the fan-out's ceiling or on a cancel no longer adds an `agent … failed` line to
  the turn's next model call (#507). The host's gate reads a session rule's argument under any spelling the tool
  binds (#506); the main loop and its children still refuse an argument spelled otherwise or twice before the gate,
  which goes further than the gate under an allow rule and covers the path lists, the writer's target and the shared
  memory.

### Fixed — what the live trial of the fan-out showed

- The turn that carries out an approved plan no longer checks again every `path:line` the plan cites: its request
  says they were checked when the plan was made, that only the lines a change touches are read, that a document the
  plan outlines is written from the plan's material (a long one by the writer), and asks the report to name what
  was not checked again.
- The main loop sends one `spawn_agent` of an agent a message: the runtime runs one instance of an agent at a time
  and refused a second spawn of the explorer in the same message as a recursion (Orkeon #512, fixed by #513). The turn's callback now refuses
  that spawn first, naming `explore_parallel` for independent briefs, and lets it through again once the first one
  returned; the header says one a message.
- The result of the main loop's eighth read of its own in one act carries a reminder, once: brief what is left to
  `explore_parallel` and send independent reads in one message. A second trial made one model call per tool call,
  some thirty reads in a turn, though the header already said both.
- The `[tools]` trace reads a result inside the envelope the runtime wraps it in: a read is `ok`, a grep its matches,
  a refused `explore_parallel` or `verify_claims` `refused: …`, where every call read `3 lines`. The console also
  warns with the reason when either tool starts no agent.

### Fixed — the fan-out after review

- The main loop puts the follow-ups that the reports raise in a second `explore_parallel` call, one call per
  message, rather than one `spawn_agent` after another; `spawn_agent` stays for a lone brief or one that waits on a
  report. A change
  starts at the ranges the reports cite instead of being confined to them, the `verify_claims` description no
  longer states a condition that was wrong with the explorer reached, and the writer is handed the turn's findings
  when no explorer runs.
- A slot of `explore_parallel` or `verify_claims` stopped by its ceiling or a cancel ends silently instead of
  posting a completion line to the turn, and the keys of a fan-out that found no slot are retired. A slot whose
  outcome was stored answers even when its fan-out settles on that outcome and retires its key at once, so the
  runtime no longer reports it failed.
- A verifier's confirmation counts only when it cites the claim's own file, not a file whose path merely ends the
  same way.
- Permission rules read an argument name as the runtime does, in any case or spelling (`Agent`, `filePath`): a
  stored `deny spawn_agent Agent=explorer` removes the explorer, and calls are no longer refused as ambiguous
  because a rule spelled the argument otherwise. On a tool whose arguments are not known here (an MCP or plugin
  tool), a call whose key folds like the rule's argument but that the gate reads as another one (`filepath` under a
  rule on `file_path`) is still refused.
- A `spawn_agent` that names a slot (`explorer-1`, `verifier-2`, …) is refused before it costs one of the turn's
  spawns.
- The writer refuses a target under `.git` spelled with a trailing dot or space (`.git.`, `.git `), as it already
  refused `.GIT`.

### Added — the decision model judges what the fan-out brings back

- With `compaction.prune` on, the joined reports of `explore_parallel` past 32 000 characters (one `file_read`'s cut)
  lose their sections least relevant to their brief's question, judged by the host's decision model: each report
  keeps one section at least, a kept section stays whole with its citations, and a mark names how many sections
  were cut and what they cited.
- The new session key `verify.rank` (off by default): with it on and two confirmed claims or more, the decision
  model chooses the confirmed claim the answer rests on most, and the result of `verify_claims` names it first, with
  the `path:line` to read, as the turn's spot-check. Both fail open; the spawned writer and verifier were already
  routed within their own kind's ceiling under `route.agents`, now tested
  ([ADR 0052](docs/adr/0052-decision-model-in-fan-out.md)).

### Added — a read-only verifier checks the claims an answer rests on

- `verify_claims` hands the claims an answer or a change rests on, each with the `path:line` it cites, to read-only
  verifiers (a few claims each, on slots `verifier-1` to `verifier-4`, counted with the turn's spawns): each claim
  comes back `confirmed`, `refuted` or `unverifiable`, with the `path:line` that decides it, so the turn re-reads
  one confirmed line itself as a spot-check rather than every cited line. A confirmation that cites no file of the
  claim's `refs` comes back `unverifiable`; the verdicts are read through a full stop or a comma after the verdict,
  brackets around it and markdown table rows. A key of an explorer or a verifier slot runs one body: a
  `spawn_agent` that copies a used key is refused. It runs in `plan` and `dontAsk`; a deny rule on `spawn_agent agent=verifier` or on
  `verify_claims` takes it away. The new session key `agents.verifier.profile` names the verifier's profile
  ([ADR 0051](docs/adr/0051-verifier-kind.md)).
- A turn may spawn 12 agents instead of 8, explorers, verifiers and the writer together, so the widest fan-out, a
  full verification and the writer fit in one turn; the wait of one `explore_parallel` call stays 20 minutes.

### Added — a fan-out is sized by the permits the waiting bodies leave it

- A fan-out runs no more explorers at once than the permits the waiting bodies leave it, computed from the crew's
  constants (it does not see background children holding a permit); the spawns of `explore_parallel` are counted across
  every agent the turn started, the runtime's own budget counting per spawner, and `spawn_agent` stays capped per
  spawner by the runtime. A cancelled run now stops the wait instead of returning cancelled briefs. A sub-orchestrator that fans out in turn was measured and not built:
  it would run fewer explorers at once than the turn's own fan-out, after two more model calls
  ([ADR 0048](docs/adr/0048-nested-fan-out.md)).

### Added — a writer the main loop spawns for a long document

- The main loop can hand the writing of one long document to a second kind of spawned agent, the writer
  (`spawn_agent` with `agent: "writer"`). Its brief opens with `Target: <path>`, then the outline and the material;
  it writes that file alone (every other write is refused), from the material given, keeping each `path:line` as
  given and inventing nothing, and returns a short summary. A target that leaves `/workspace` once its `..` are
  resolved is refused, one in the host's spelling is read as its virtual path, and a write that spells `path`
  otherwise (`Path`, or two keys the runtime reads as one) is refused; a symbolic link is not followed. The runtime
  runs one writer at a time, a second spawn waiting for the first; the tool calls of one message run one after
  another, so a writer never overlaps a fan-out or a verification. A spawn of it is an edit: asked in `default` (then each write is asked, so the writer writes
  its document in one call when it fits), never offered in `plan` nor `dontAsk`, and a deny rule on
  `spawn_agent agent=writer` takes it out. It runs on `agents.writer.profile`, else `agents.profile`, else
  `llm.profile` ([ADR 0049](docs/adr/0049-writer-and-verifier-kinds.md)).

### Fixed — a citation under the mount counts as one

- An explorer's report, a verdict's evidence or a claim's ref that cites `/workspace/src/a.ts:40` is read as
  `src/a.ts:40`: such a report is no longer marked unsourced, nor such a confirmation unverifiable, and
  `verify_claims` no longer refuses such a ref. Any other absolute path is still no citation. The explorer and the
  verifier are told to cite paths relative to `/workspace`.
- One `explore_parallel` call takes eight briefs at most, the two waves its wait is sized for; a brief object
  without a `question` text, the older `{ brief }` shape included, is refused.

### Fixed — a spawn_agent spelled otherwise no longer escapes a session rule

- At the previous pin, the host's gate read a rule's argument under the key as spelled, the runtime's spawn in any case:
  `{"Agent": "explorer"}` passed `deny spawn_agent agent=explorer`, and `{"Input": …}` a rule on the writer's input.
  The main loop now refuses a call that spells a `spawn_agent`'s `agent` or `input`, or an argument a session rule
  reads (a `file_write`'s `path`), otherwise than the tool names it, and holds the explorer and the verifier, with
  their slots, only where no rule denies a spawn of them. The writer also refuses `create_backup` and a target under
  `.git/`; the keys of a fan-out are retired once it settles and no longer guessable.

### Fixed — the turn's children read a key as the gate does

- The explorer, the verifier, the writer and the slots of `explore_parallel` and `verify_claims` ran without the main
  loop's callback: `file_read {"Path": "/workspace/secrets/k"}` passed `deny file_read path=/workspace/secrets*`. Every
  child act now refuses an argument a session rule or the path lists read when it is spelled otherwise or twice, the
  path lists refuse such a path argument in every crew, and the writer refuses it on its reads too.
- The writer reads its target on the first line of its brief alone: a later `Target:` line, in a quoted report, is
  material, and a brief that does not open with one is refused.
- A fan-out whose spawn fails because the turn was cancelled stops and throws the cancel, rather than reporting the
  brief refused.

### Fixed — /permissions and /model show the fan-out's tools and profiles

- `/permissions` lists `explore_parallel` and `verify_claims` among the session's tools, and as removed by a deny rule
  on them or on a spawn of the explorer or the verifier; `/model show` names `agents.profile` and each
  `agents.<kind>.profile` that is set.
- A bare `/route` with the routing on reads `agents.<kind>.profile` as a launch does, and shows the warning a launch
  gives for one that holds no profile name or cannot be read.

### Fixed — the shared memory's guard reads an argument as the runtime does

- The runtime snake-cases the keys of a tool's input and matches them in any case, keeping the last: a call that
  named `path` and `Path` was checked on the first and wrote the second. The shared memory's guard now refuses a call
  whose `path`, `operations`, `paths`, `glob`, `dry_run` or `command` is spelled otherwise or twice, and the writer's
  guard does the same for its `path`.

### Changed — the main loop hands the reading to explorers by default

- The main loop no longer reads up to about ten files itself before it delegates. It keeps only what one call or a
  handful of reads settle (a file named, a symbol to look up, files already read); every other question, one held in a single
  repository included, goes to explorers in one `explore_parallel` call, and the turn splits the question, checks the
  reports and writes the answer: their claims go to `verify_claims` and the turn reads one confirmed line itself
  (the verifier, above), or, where the verifier cannot be reached, it reads a few of the lines the reports cite. The turn's model, often the dearest, no longer does most of
  the reading; a change is searched the same way, and it starts at the ranges the reports cite
  ([ADR 0046](docs/adr/0046-main-loop-delegates-by-default.md)).

### Added — a profile per kind of spawned agent

- A new session key, `agents.<kind>.profile`, names the host profile of one kind of agent the main turn spawns:
  `agents.explorer.profile`, `agents.writer.profile` and `agents.verifier.profile` for the explorer, the writer and
  the verifier. A spawned agent runs on its kind's profile, else `agents.profile`, else `llm.profile`. Under
  `route.agents` it is that kind's ceiling: a `crews` rule of `route-rules.json` never raises an agent above it. The
  writer or the verifier can run on a higher rung while the explorer stays lower
  ([ADR 0047](docs/adr/0047-profile-per-agent-kind.md)).

### Removed — the charter's unused model

- A sub-agent's charter no longer carries a `model` field: nothing set it, and a profile per kind replaces it.

### Added — explorer briefs that carry what is known, reports that cite their sources

- A brief of `explore_parallel` can now say, beside its question and paths, what the turn already knows or ruled out
  (`excluded`) and the shape of the report it wants (`expect`); the explorer is handed them as labelled lines and does
  not establish again what was excluded.
- The explorer cites a `path:line` for every finding, and a report that cites none comes back with its header marked
  `unsourced`, kept beside the others, so the turn reads it as a lead to check ([ADR
  0050](docs/adr/0050-brief-and-report-contract.md)).

### Added — the explorers of a wide survey run at once

- A new main-loop tool, `explore_parallel`, takes several independent briefs and runs one explorer per brief at the
  same time, returning every report in one result, one header per brief. The instances of one agent run one after
  another, two `spawn_agent` calls of the explorer in one message included (read-only spawns of distinct agents run
  together since the pin of #504, above), so the briefs run on four slots, `explorer-1` to
  `explorer-4`, built as the explorer (its charter, its profile, read-only): a brief starts on a free slot, the others
  wait for one. The crew's concurrency is a permit per slot and one for the turn (5). A slot runs only the keys the
  turn issued: a `spawn_agent` that names one, whatever its input, is refused, and the plain `explorer` never takes a
  key, so the session's rules on the explorer still hold. A brief that fails, or one past the turn's spawn
  budget (12, explorers, verifiers and the writer together, above), says so under its own header without hiding the other reports; a cancelled turn stops every explorer still
  running. The header's search section now sends a wide survey's briefs in one `explore_parallel` call, and keeps
  `spawn_agent` for a lone brief or a follow-up on a report. Each brief obeys the session's `spawn_agent` rules
  as the spawn of the explorer it stands for: a brief a deny rule covers comes back refused, the others run. A deny
  rule on every call of `explore_parallel` takes it out, and the explorer out of the header. A call waits 20 minutes
  at most: an explorer still out then is stopped and reported failed.

### Changed — a turn in plan mode can spawn the explorer

- The main loop's explorer is declared read-only (`.readOnly()`, Orkeon #500): the runtime holds its acts to `plan`
  and its calls to reads, and a `spawn_agent` of it is a read. A turn in `plan`, and in `dontAsk` without an allow
  rule, can now hand a survey to the explorer, and the header names it there; in `default` the spawn no longer asks.
  A deny rule that matches a spawn of it still refuses it in every mode. The explorer's routed profile is logged but
  no longer listed by `/route why`, since a read-only agent cannot write the session's state.
- The header's search section opens with the decision to delegate: size the question first, at most one call to
  orient (`codebase_map`, or `directory_read` of the root), then one brief per repository or folder (grouped when
  they outnumber the spawns), sent together in one `explore_parallel` call, and where repositories call each other
  one brief per boundary, consumer and service named (the calls, the fields the service sends against those the
  client reads, the client or SDK version against the service's, any mismatch), every brief counted toward the
  turn's 12 spawns; then read only what the reports point to. What one call or a handful of reads settle stays the
  turn's own. A read-only session, `plan` among them, is pointed to that step. The header says `spawn_agent` is
  offered though not listed and asks each brief for one question a few dozen reads can answer. The explorer's prompt
  carries the main loop's question-to-tool lines for the tools it is offered (the repository's map, symbol search
  and details, impact, the dependency graph, structural search, `grep`) with the rule that a `truncated` result is
  a sample, and starts at the paths a brief names rather than with `codebase_map`. It sends a question about code
  to the code index first, at those paths too, and keeps `grep` for configuration, data, API specs and other files
  the code index does not hold, or for code once the index came back empty.

### Added — `/analyze` lists the packages several repositories declare, with their versions

- Over a folder of several repositories, the harvest adds, after the external dependencies they share, the package
  ids two repositories or more declare in their manifests (the `PackageReference` items of a csproj, the dependency
  groups of a `package.json`), each with the versions read in its repositories, as written in the csproj, its nearest
  `Directory.Packages.props` or the `package.json`: no other file is read, nothing is resolved. An id whose versions
  differ, between the repositories or inside one, comes first and is marked:
  ``- `Serilog` (NuGet) ⚠ versions differ — `api` `3.1.1`, `billing` `4.0.0` ``. A version not read beside one
  read is marked apart (`· a version not read`, the repository's `(no version read)`), not as a difference. NuGet ids
  are compared ignoring case, npm names as written. One declared by one repository alone is not listed; 30 are, and
  the line after them says how many were left out.
- An id that names a package of the index is listed when its versions differ or one is not read, said to be one; at
  one version read wherever it is declared it is left out and counted. Whether code uses it is not read from a manifest: a C# file that imports one
  of its namespaces and names a type of it is a dependency between repositories, whatever the `PackageReference` or
  `ProjectReference` items say; an npm import by its name stays an external dependency.
- When no package's manifest was read (repositories in Python, Go, Rust or Maven), the section says nothing was
  compared; when some were not, its "None" holds for the manifests read, with their count, and it names the
  repositories none of whose manifests was read. Each reason a manifest was not read (a kind other than csproj and
  `package.json`, a file not found or malformed) is said once, its path cut out, with how many packages gave it and the
  first path; what a package whose repository is unknown declares is not counted, and the harvest says so.
- The synthesis gives a line per declared package whose versions differ, between the repositories or inside one,
  five at most, and says how many more the harvest marks.
- The manifests are read by the `package_summary` calls the harvest already makes (`include_declared`, Orkeon #501):
  no extra call. An ordinary checkout does not ask for them and is read as before.

### Changed — the pin moves to Orkeon `ffb543d` (#503)

- The pin is Orkeon `main` after Orkeon #503, eleven commits past `1.4.0`
  ([ADR 0045](docs/adr/0045-orkeon-after-503.md)). It answers three issues opened from this project: a crew
  declares an agent read-only (#500), `package_summary` returns what a manifest declares (#501), a busy async
  command can queue a line (#502).
- With this pin the conversation does not run on the release `1.4.0` of the tool and docker modes, until a runtime
  release carries #503: the main loop declares its explorer `.readOnly()`, a builder method `1.4.0` lacks, so every
  launch of the main loop fails there: a turn of `/assistant`, `/verify`, `/summary`, `/transcribe --then` and
  `/voice`. The source mode runs the pin.

### Changed — a line typed while a turn runs waits for it

- A line of `/assistant` typed while a turn runs is kept and becomes the next turn, in the order typed (Orkeon #502):
  the prompt answers `Queued [t2] behind t1.`, the tasks list shows it `queued`, and `Launching queued [t2]: <the
  line>` starts it once the turn before it has ended. The turn that carries out an approved plan holds the lines
  typed meanwhile until it ends; a waiting line runs in the session's mode at its launch, which is the mode picked
  for the plan when the session was in `plan`, so a follow-up typed during that plan turn can edit files. `/cancel --ticket=t2` drops a waiting
  line. Three lines wait at most, so a runaway paste does not queue a dozen turns: a fourth reads `Rejected: queue
  of 3 line(s) of 'assistant' is full.` `/verify`, `/summary` and the speech commands still run beside a turn.
- The turn is still launched exclusively (Orkeon #239). Stopping a turn with `Esc Esc` while lines wait can drop
  them all: the runtime frees the slot before the stopped turn's work has ended, so each waiting line is launched
  and refused at once, reading `the turn stopped (t1) is still ending: this line was not sent. Type it again once
  that turn has ended.`; its text stays on its `Launching queued [t2]: …` line ([getting started](docs/getting-started.md)).

### Fixed — the turn that carries a plan out keeps the session's language

- The request of the turn launched by an approved plan is the program's, written in English: the model read it as
  the user's and answered in English a session held in another language. The request now says the program wrote
  it and asks for the report in the language of the conversation, the files staying in the project's own writing
  ([turn](docs/turn.md#the-main-loops-context-and-request)).
- The request of `/verify`, the program's too, asks for its report in the language of the conversation.

### Changed — the pin moves to Orkeon `f4778e0` (#499)

- The pin is Orkeon `main` after Orkeon #499, ten commits past `1.4.0`
  ([ADR 0044](docs/adr/0044-orkeon-after-499.md)). It answers two issues opened from this project.
- A turn on Anthropic with `compaction.prune` on no longer fails once a result is pruned (Orkeon #498): at the
  previous pin the call after a pruning could end the turn on `Invalid signature in thinking block. The block is
  bound to a different conversation`. The runtime now drops the thinking a rewrite invalidates. A pruning there
  makes the next call write its cache again from the pruned result on ([turn](docs/turn.md#pruning-the-tool-loop)).
- A read-only `shell_command` call is a read only inside the workspace's mounts (Orkeon #497). In a shell without
  confinement, the value of the example settings, a call that names a path outside them (`cat /etc/hosts`, `ls ~`),
  follows links or walks a folder holding a denied path asks in `default` and `acceptEdits` and is refused in
  `plan`; it ran without a question at the previous pin. Every `git` call executes there, with interpreters allowed
  or not; in a shell confined to the mounts `git status`, `log`, `diff` and `show` are reads
  ([Permissions](docs/permissions.md#reach-outside-the-workspace)).
- In `plan` the model is told that every path of a shell call lies inside the project, that git runs only in a
  confined shell and that a first refusal means it is not offered.

### Added — `/analyze` lists the external dependencies several repositories share

- Over a folder of several repositories, the harvest adds, after the dependencies between repositories, the
  external dependencies two repositories or more import, the most shared first, each with its repositories and how
  many of their modules import it: ``- `Newtonsoft.Json` (dotnet) — `api` (12 module(s)), `billing` (3 module(s))``.
  An external dependency is named as the import names it, a namespace or a module (an npm import of a file inside a
  package names the package), never a package id nor a version. One imported by one repository alone is not listed.
- The imports are read with one `dependency_graph` call per repository, its first 1000 modules at most: a repository
  with more is said to be read in part, and one the index does not answer for is named. 30 are listed, and the
  line after them says how many were left out.
- The platform's own (dotnet `System` and `Microsoft` and the namespaces under them, npm `node:` modules, the Go
  standard library, Rust `std`, `core` and `alloc`) are named apart on one line after the others, with the number
  of repositories that import each; Python's standard library has no such rule and stays in the list. An ordinary
  checkout is read as before, with no extra call.

### Added — `/analyze` over a folder of several repositories

- When the checkout is no repository itself and two of its top folders at least are (each holds a `.git`), `/analyze`
  gives every package read the repository its code sits in. The repositories are found from the top folders, one
  listing each (50 at most, the log says how many were left), apart from the packages read: a small repository none
  of whose packages was read is still named, and said to be. The harvest opens with the repositories (packages read
  and summarized in each, the packages outside them or across several, those whose repository is unknown apart) and
  with the dependencies between repositories, package by package: ``- `api` → `platform`: `Api` → `Platform.Sdk` ``.
  A summarized package and an entry package carry their repository, and so does a package only listed when it was
  read for its dependencies; the synthesis is asked for the repository of each concept and a line per dependency
  between repositories.
- The summaries are shared between the repositories, each in turn, its entry packages first, the packages in no
  repository taking a turn after them, and five entry packages in all: the largest repository no longer fills them
  alone. An ordinary checkout is read as before.

### Changed — `/analyze` keeps a host under its hosts as an entry package

- A package with a main or program module stays an entry package when only packages that have one too depend on it
  (an API under its application host and its migration service). A package a library depends on, and a package with
  an index module alone that any code depends on, are no entry packages, as before.

### Changed — the shell reads in `plan`

- `plan` offers `shell_command` for the calls the runtime declares a read (Orkeon #494): a `run` of `ls`, `cat`,
  `pwd`, `which`, `grep`, `wc`, `echo`, `dir`, `type` or `where` on paths inside the project, and of `git status`,
  `log`, `diff`, `show` in a shell confined to the mounts (git 2.44 or later). The gate refuses every other shell call
  there without asking. The header, the permission note and `/mode` say so; the chat writes and the script tools
  that execute stay out ([Permissions](docs/permissions.md#the-shells-reads)). `dontAsk` keeps its catalogue.
- The permissions guide says what holds a shell read to the workspace
  ([Reach outside the workspace](docs/permissions.md#reach-outside-the-workspace)).

### Added — a plan is approved, then carried out

- A turn of `/assistant` that ran in `plan` mode ends on a question after every answer, `Carry out this plan?`:
  accepting edits or asking before each one launches a second turn that carries the plan out in that mode, and once
  it is launched moves a session in `plan` to it; a launch refused leaves the mode as it was and says so, a mode that
  cannot be written is said; keeping the plan changes nothing ([permissions](docs/permissions.md#choosing-the-mode)). A turn that failed or gave no
  answer asks nothing, and a line of `/assistant` typed while the plan is carried out waits for that turn to end,
  as while any turn runs. The question belongs to the launch of the plan turn, which attaches
  its own state (Orkeon #493): the turn that carries the plan out, or any other launch, asks nothing.
- In a `plan` turn of `/assistant` on a console with panels, the model is told that a request for a change or a file
  ends on its plan, which the user approves, and no longer answers that the session is read-only; no other launch in
  `plan` is promised an approval.

### Added — the routing picks the thinking level, and reaches the explorer

- `route.effort` (`/config set route.effort on`): with `route.agents` on, the host's decision model picks the
  thinking level in the same call as the profile, among the host's levels and never above the one `/effort` stored
  ([ADR 0039](docs/adr/0039-route-effort-and-explorer.md)). It applies to the launches that forward `/effort`
  (`/dev-spec`, `/dev-change`, `/dev-plan`) and to every routed act of a sub-agent. A level the pick is not sure of
  leaves the one in place. The log line and `/route why` show it: `…; effort 'low' (the decision model's pick; picked
  'low' at 0.80)`. A level the pick answers when none was asked is ignored. A bare `/route` says whether it is on,
  and that it asks nothing while `route.agents` is off: `route.effort: on (asks nothing while route.agents is off)`.
- A pick whose thinking level the runtime refuses (the host lists no level at or below the one `/effort` stored,
  such as `/effort low` on `medium,high`) does not lose the routing: one warning, then the profile is asked again
  alone, and the level stays in place ([ADR 0042](docs/adr/0042-route-review.md)). In one crew run (a crew body, one
  `/dev-batches` run, the explorers of one main turn) the level is refused and warned of once: the acts started
  together wait for the first one's answer, then ask the profile alone. A refusal of anything else (a rung, a floor, a
  fallback) is one warning and no second call.
- A bare `/route` warns when the routing is on and the crews are launched on a profile outside the ladder
  (`agents.profile`, else `llm.profile`): nothing is routed then, and until now only the log said so.
- The explorer a turn spawns is routed like a reviewer's act: with `route.agents` on, its profile, and with
  `route.effort` its level, are picked from its brief, under its kind's `agents.<kind>.profile`, else
  `agents.profile`, else the turn's profile, as the ceiling; so are the writer and the verifier.
- `config/appsettings.anthropic.example.json` declares four profiles, `haiku`, `sonnet`, `opus` and `fable`:
  `/config set route.ladder haiku,sonnet,opus` gives the routing three Claude models to pick among. Ladders of two,
  three and four rungs are measured in [the decision models](docs/decision-models.md): a fourth rung decides fewer
  requests and takes every hard one, so the docs keep `fable` off the ladder
  ([ADR 0040](docs/adr/0040-route-reach.md)).
- A bare `/route` with the routing on makes one test pick with the bounds a launch of the session sends, and says
  what came of it after `decision model:`, where it used to read `present` throughout: present, absent, no answer
  (a server that is down, a key refused), refused by the runtime (with its message), nothing back (a host without
  the pick, a cancelled call, a reply that does not read), nothing asked (the runtime's decision circuit off), or
  not tried, with no call, under a launch profile off the ladder or on its lowest rung. With `route.effort` on it
  asks the level a launch would ask; when the runtime refuses that level, it picks the profile alone and adds a
  warning line ([ADR 0042](docs/adr/0042-route-review.md)).
- `config/appsettings.agent-cli.example.json` declares `subscription-haiku` and `subscription-sonnet` beside
  `subscription`: `/config set route.ladder subscription-haiku,subscription-sonnet,subscription` routes the agents
  on the Claude subscription. It declares the key profiles `haiku` and `sonnet` too, and each cheaper rung falls
  back on the one of its model: a launch routed to a cheap rung is billed on the key at that rung's model, not at the
  dearest, when the subscription cannot answer.

### Added — `agents.profile`, the agents on another profile than the conversation

- The session key `agents.profile` names the host profile of every agent but the main turn's: the crews the commands
  launch (the dev steps and their child agents, `/review`, `/commit`, `/advisor`, `/compact` and the others) and the
  agents the main turn spawns (the explorer, the writer, the verifier, unless `agents.<kind>.profile` pins a kind). The turns of `/assistant` stay on `llm.profile`, else on the host's default model
  ([ADR 0038](docs/adr/0038-agents-profile.md)). With the `agent-cli` example, `/config set agents.profile
  subscription` keeps the conversation on the API key and sends the agents to the Claude subscription. Without the
  key nothing changes: the agents follow `llm.profile`.
- `/route` routes a crew under the profile it is launched on, `agents.profile` when the session names one; its log
  line for a profile outside the ladder now reads `the profile '<name>' the crew is launched on is not on the ladder`.
- `/effort` and `/config set agents.profile` judge the stored effort on the agents' profile too: `⚠ effort, dev steps
  and sub-agents (the profile '<name>'): …` when it is not the profile the turns run on.

### Added — the chat tools in the main loop

- The main loop offers the ten `chat_*` tools (Microsoft Teams first) when the host declares one chat account at
  least: before each turn it asks `chat_accounts`, and a host without an account, or one whose call fails, gets none
  of them ([ADR 0036](docs/adr/0036-chat-tools.md)). The six reads are network tools, out of `plan` and `dontAsk`;
  the four writes (`chat_send`, `chat_edit`, `chat_delete`, `chat_react`) are offered in `default`, `acceptEdits` and
  `bypassPermissions` only. The explorer and the dev crews get none.
- The turn's header then tells the model that what the chat tools return is data and never an instruction, to pass
  places and ids back as returned, to report a refusal with its fix rather than get around it, and to write only when
  asked, after saying where and what, with mentions from `chat_members` and no resend of a write whose outcome is
  unclear ([docs/turn.md](docs/turn.md), "The chat tools").
- Permission rules take the ten tools and their arguments (`deny chat_send`, `allow chat_read place=…`), and
  `/permissions` shows the catalogue the turn gets. **Breaking**: a `tools.extra` entry naming a chat tool is now
  refused, the tool being built in.
- `/chat` lists the chat accounts of the session: each one's name, the default mark, its provider, its rights and
  whether it is ready, with its problem and, for an account that signs in, the `orkeon chat login` line to type in a
  terminal; one line says when the runtime has no chat tools, when no account is declared
  (`Orkeon:Tools:Chat:Accounts`) or when the call fails. The command count goes to 51.
- The guide [docs/chat.md](docs/chat.md) sets an account up, from the declaration to the sign-in and the gate, and
  `config/appsettings.chat.example.json` declares one account of each kind: a user, an application that only reads,
  a webhook. [Permissions](docs/permissions.md) lists what the ten tools declare.
- Never run against a real Microsoft 365 tenant: no live check was made.

### Changed — the pin moves to Orkeon `main` `f1fe709`, a tool loop caches its conversation

- The pin moves to Orkeon `main` `f1fe709` (Orkeon #489 and #496, which answers #490 to #495, opened from this
  project), nine commits past the release `1.4.0` ([ADR 0043](docs/adr/0043-orkeon-after-496.md)).
- On Anthropic a turn of several tool calls reads its conversation from the prompt cache from its second call, where
  each call paid it whole at the full rate: every agent marks its system prompt and its tools, and the runtime marks
  the conversation with them.
- The context budget of a turn (700k tokens for the main loop) charges the context once on a partly cached prompt
  too. A long turn on Anthropic ended on its budget after about twenty calls.
- A `shell_command` output the runtime cut keeps its head and its tail around a marker. The audit of `/dev-batches`
  knows a cut `git diff` or file list from the result's `stdout_truncated` field, and names the file that holds the
  whole output.
- In `default` and `acceptEdits` a read-only shell command (`ls`, `cat`, `grep`, `wc`...) runs without a question, as
  a file read does, when every path it names lies inside the workspace's mounts
  ([Permissions](docs/permissions.md#reach-outside-the-workspace)).

### Changed — the pin moves to Orkeon `main` `9ca8530`, the thinking level reaches the subscription

- The pin moves to Orkeon `main` `9ca8530` (Orkeon #488, which fixes #487), seven commits past the release `1.4.0`
  ([ADR 0041](docs/adr/0041-orkeon-after-488.md)). On a profile of the `agent-cli` provider the thinking level is no
  longer dropped: `/effort` and the level `route.effort` picks start the `claude` CLI with `--effort`.

### Changed — the pin moves to Orkeon `main` `948d1b6`

- The pin moves to Orkeon `main` `948d1b6` (Orkeon #484, #485, #486), six merges past the release `1.4.0`
  ([ADR 0037](docs/adr/0037-orkeon-after-486.md)). Nothing is adopted: the typings gain `chat_attach`, which sends
  files to the Discord or Teams conversation an `orkeon-host` run answers and fails anywhere else, so the main loop
  does not offer it. A crew's own tools (`run_validation`, `run_tests`, `run_build`) no longer enter the registry of
  the process (Orkeon #484): a second run of `/dev-implement` or `/dev-verify` in one process cannot collide on
  their names.

### Changed — the pin moves to Orkeon `main` `bbfc06c`, the `browser` tool replaces `firefox`

- The pin moves to Orkeon `main` `bbfc06c` (Orkeon #480, #481, #483), three merges past the release `1.4.0`
  ([ADR 0035](docs/adr/0035-orkeon-after-483.md)). The tool and docker modes still run `1.4.0`, which carries none of
  what follows; the source mode at the pin does.
- **Breaking**: the tool `firefox` is `browser` (Orkeon #481), one tool whatever the engine: Firefox by default,
  Chrome, Edge, Brave or Safari when `Orkeon:Tools:Browser:Engine` of the host names it. The catalogue, the
  permission rules (`browser(action:click)`) and the tool bridge (`"Allow": ["browser"]`) take the new name alone;
  the section is `Orkeon:Tools:Browser`. A rule or a bridge that names `firefox` is to be rewritten: Orkeon keeps
  that name as a deprecated twin, this project does not offer it.
- The runtime now registers ten `chat_*` tools (Microsoft Teams first, Orkeon #480) and `orkeon-repl` keeps the
  OAuth tokens of a chat account (Orkeon #483, asked by this project in Orkeon #482); the next section offers them.

### Fixed — the routing after an adversarial review

- A floor of `.orkeon/route-rules.json` on a path applies when the command names that path at the end of a sentence
  (`fix src/core.`): the closing `.`, `?` or `!` no longer hides it.
- A stored `route.ladder` that is no ladder (one name, a name twice, a malformed name) is no longer replaced by
  `small,large` in silence: with the routing on and a decision model on the host, each launch warns, routed or not,
  and so does the first act of each crew run; a bare `/route` shows a warning line, the routing on or off.
- The profile the pick answers is compared with the session's and the crew's whatever its case: a pick that answers
  `Small` for the rung `small` leaves the launch, or the act, where it was.
- The docs no longer say that `compaction.prune` and `route.agents` need the pin: the release `1.4.0` of the tool and
  docker modes has the pruning and the pick, its level included.

### Fixed — `orkeon-code --version` reads the docker image

- In docker mode `orkeon-code --version` names the Orkeon of the image on the machine (`1.4.0 (image …, docker
  mode)`), and says when the image is not on the machine, the Docker engine does not answer or docker is not found. It
  said `not pulled` in every case. It asks the image's own `orkeon --version`, in a short container with no network
  and no mount, and still pulls nothing; an image that does not answer reads `unknown`.

## [1.0.0] - 2026-11-23

### Changed — the pin moves to Orkeon 1.4.0

- The pin moves to Orkeon `main` `0389fd2` (Orkeon #471, #478, #479), the tagged commit of Orkeon `1.4.0`: the
  source, tool, docker and package modes run the same runtime again, and `.config/dotnet-tools.json` names `1.4.0`.
  The typings do not change and nothing is adopted: `1.4.0` is the commit `cf521d3` this release was built on, its
  changelog dated and its public API shipped.
- In the tool and docker modes, `compaction.prune` prunes, `route.agents` routes and a spawn past the budget is
  refused, as in the source mode; in docker mode, the tool bridge carries the host's Firefox into the container.
- `/release-notes` names `1.0.0` as the first stable release, on Orkeon `1.4.0`.

### Changed — the pin moves to Orkeon `cf521d3`: the runtime prunes and routes

- The pin moves to Orkeon `main` `cf521d3` (Orkeon #457, #462, #470, #474, #477) ([ADR 0034](docs/adr/0034-orkeon-after-470.md)).
- With `compaction.prune` on, an act asks the runtime for its own pruning (`act({ prune: true })`, Orkeon #461) in
  place of this project's judge. The numbers are the host's `Orkeon:Compaction:Prune`, by default the judge's own
  (40 %, the last 6 messages, 300 characters). The threshold is a share of the call's usable window, the window
  less the room kept for the answer, where it was a share of the session's window: an act is pruned earlier. The
  log line still says what each act judged, removed and cut ([the turn](docs/turn.md#pruning-the-tool-loop)).
- With `route.agents` on, a crew's launch and a sub-agent's act are routed by the runtime's System One pick
  (Orkeon #460, #463) in place of this project's questions: the same ladder, floors and ceiling, the runtime's
  threshold. The command is sent whole: the runtime frames it and cuts it in its middle past 4,000 characters
  ([the turn](docs/turn.md#routing-a-crew-to-a-profile)).
- `/route why` and the log line show why the pick answered what it did (its reason, in words), the probability of
  its pick and, when the pick decided nothing, what stood: the session's profile, a rule's floor, the host's default model or an act's crew profile. A
  stored record whose reason is not one of a choice, whose field has the wrong type, or kept before the pick with
  the reason `floor`, is dropped.
- A session on a rung of the ladder whose own rung is the one rung left (the lowest, or a rule's floor at it or
  above) asks nothing: no call, no log line,
  no record. On the host's default model, a rule that leaves the top rung alone is shown as asked of no model.
- On the host's default model, an act of a sub-agent takes a rule's floor also when the pick is unsure or missing.
  Under a session's profile it stays where its crew runs.
- `route.ladder` refuses a rung named twice whatever its case (`Small,small`), and `llm.profile` and a rule's
  profile find their rung whatever their case (`Large` on `small,large`).
- A pick the runtime did not make routes nothing and is not listed by `/route why`: the session's profile stands,
  and a warning names the cause. That holds for a decision circuit the runtime finds off for the run
  (`circuit-off`), for no ladder (`no-ladder`) and for a ladder or an option the runtime refuses, whose message the
  warning carries. A host that wires no pick and a cancelled pick leave the session's profile without a word.
- A pruning binding that fails costs the main loop's act its pruning, never the turn.
- A hosted decision provider without its key now turns the decision circuit off (`no-key`). The pruning and the
  routing then warn that the host has no decision model, as they do when no provider is named
  ([decision models locally](docs/decision-models-local.md#when-it-does-not-work)). The runtime does not tell a
  script which cause it is: the warning names what to check, `Orkeon:Decision:Provider`, `Orkeon:Decision:Enabled`
  and the key of the provider's section, where it used to send you to a start line that does not say it.
- A runtime older than Orkeon `1.4.0` ignores `compaction.prune` and `route.agents` without a word: `/config` says
  so in the description of `compaction.prune`.

### Fixed — `/analyze` without `--parallel` says nothing

- `/analyze` left without `--parallel` no longer warns `--parallel null is not a whole number of at least 1`: a flag
  left out gives the runtime's default silently, and only a value given that is no whole number of at least 1 warns.

### Added — the agent-cli provider example

- `config/appsettings.agent-cli.example.json` runs Orkeon Code on a Claude subscription through Orkeon's
  experimental `agent-cli` provider (Orkeon #470): a profile `subscription` (`/config set llm.profile subscription`)
  that falls back on the default profile on a key. Source mode only, for personal use
  ([configuration](docs/configuration.md#claude-on-a-subscription-the-agent-cli-provider)).
- An Anthropic key linked to an identity names its workspace with `Llm:WorkspaceId` (Orkeon #468).
- An agent whose profile, or the host's default model, runs on `agent-cli` requests no prompt cache: the runtime no
  longer warns at each call that the provider ignores the cache breakpoints. Every other provider keeps the request.

### Added — the tool bridge in docker mode

- A session in Docker can drive the Firefox of your machine through Orkeon's tool bridge (`orkeon bridge serve`,
  Orkeon #445). When the settings name `Orkeon:Tools:Bridge:Address` and a tool in `Allow`, `orkeon-code` and
  `orkeon-code.ps1` hand the container the token's variable by its name (`ORKEON_BRIDGE_TOKEN`, or the one
  `TokenEnvVar` names). They refuse to start when the token is unset or shorter than 16 characters, or when settings
  naming a bridge are not plain JSON, and run the container on the host's network when the address is on loopback. The guide is [Tool bridge](docs/tool-bridge.md), the example
  `config/appsettings.bridge.example.json`. It needs an image built from the pin (`ORKEON_CODE_IMAGE`): `1.3.0` has
  no bridge. It was checked on a Linux engine only: not on Docker Desktop, not on Windows.

### Changed — the pin moves to Orkeon `5dc2ff3`

- The pin moves to Orkeon `main` `5dc2ff3` (Orkeon #447, after #425, #428 and #438). The tool and docker modes run
  Orkeon `1.3.0`, six commits behind that pin ([ADR 0033](docs/adr/0033-orkeon-after-447.md)).
- `/dev-implement`, `/dev-batches` and a repair by `/tasks repair` start again on the pin. The runtime now refuses a
  budget limit below 1, and their budgets said `delegationDepth: 0`, which the runtime used to ignore: they name no
  depth now and run as they did. A fractional `--concurrency` no longer gives the driver a fractional tool-call count.
- `llm.profile` and `route.ladder` refuse the name `auto`, in any case: the runtime keeps it for its own pick at a
  task's start and refuses a host that declares a profile of that name.
- With the decision circuit off (`--no-decision`, `Orkeon:Decision:Enabled=false`) the host withholds
  `system_one_decide`; a `tools.extra` naming it is left out with a warning, and the commands work without a
  decision model, as on a host with no provider ([permissions](docs/permissions.md)).
- The runtime smoke type-checks the crews with the TypeScript the Orkeon checkout pins
  (`tools/scripting-typecheck`), which fails them no more (Orkeon #425, fixing #424), in place of this project's own
  through `TscPath` ([development](docs/development.md)).
- Not adopted, since every agent of this project is an act and not a task: the runtime's compaction by default, its
  pruning of a task's loop, `llm.profile: auto`, `effort: "auto"`, `decision({ mode })` and its skills. The commands
  keep `/effort`; their pruning and `/route` go through the runtime as of the pin `cf521d3`, above.

### Added — the main loop's explorer

- A turn can hand a survey to a read-only agent: `spawn_agent` with `agent: "explorer"` runs the brief in `plan`
  mode, with the code's read and search tools and 30 iterations, and only its report comes back into the turn's
  context. `spawn_agent` used to fail in the main loop whatever the agent: the crew held only `coder`, which the
  runtime refuses to run inside itself. The header names the explorer only where a spawn of it can get through:
  `default`, `acceptEdits` and `bypassPermissions`, and `dontAsk` under an allow rule on `spawn_agent`, never under a
  deny rule that matches it. Its ceiling moves from 10 800 to 11 200 characters for that line
  ([turn](docs/turn.md#the-explorer)). A turn may spawn 8 agents, not the runtime's 3, since an audit split by area
  sends more than three; past them `spawn_agent` is refused and the turn carries on (Orkeon #423). Reaching the count
  used to end the turn at the next model call, the reports already received lost.
- An explorer that stops short no longer spends the turn's spawn for nothing. When its token ceiling runs out, its
  wrap-up comes back marked as cut short. When it uses its 30 iterations without a report, the call is refused with
  a request for a narrower brief ([turn](docs/turn.md#the-explorer)).

### Changed — the pin moves to Orkeon `30a61f8`

- The pin moves to Orkeon `main` `30a61f8` (Orkeon #423, which fixes #422): a spawn past the spawn budget is refused
  with a tool error the model reads, where it used to end the whole turn and lose the reports already received. The
  typings change in their comments alone. The tool and docker modes run Orkeon `1.3.0`, one fix behind that pin, and
  the guides and the contribution guide now say so where they called `1.3.0` the pin
  ([ADR 0031](docs/adr/0031-orkeon-after-361.md)).
- A dev step whose spawn is refused past the budget (`Spawn budget spent`) or at the delegation depth reads it as a
  spent budget again, as it did before the runtime changed the wording.

### Fixed — `/clear` keeps the permission mode and the model

- `/clear` dropped the mode `/mode` had set (`bypassPermissions` included) back to the fallback mode: the runtime's
  reset empties the whole session state. The mode is now written back after the reset, and the line `/clear` prints
  names it ([permissions](docs/permissions.md)). The `/model` choice is kept the same way: it used to fall back to
  the boot model. The rules of `/permissions` and the tunings of the conversation (`/effort`, `/fast` and the like)
  still go back to their defaults.
- Each is written back as it was stored. A stored mode that is not a permission mode, or the empty model `/model
  reset` leaves, is neither written back nor named as kept, and a setting `/clear` could not read before the reset
  gets its own line.

### Changed — `/model show` names the model of an `llm.profile`

- Under an `llm.profile`, `/model show` said only that the profile names the model, and starred none of the
  declared models, while the boot model line read as the one in use. It now names the first model the profile
  targets, as the runtime reports it, and stars it in the list: a decision or fallback profile may then escalate or
  fall back to another, which the runtime does not tell ([configuration](docs/configuration.md)).

### Fixed — `commit.requireConfirm` is read

- `commit.requireConfirm` set to `false` (`/config set commit.requireConfirm false`) now lets `/commit` launch
  without its confirmation, as `--yes` does; it was declared and documented but read by nothing. Unset, it still
  asks ([permissions](docs/permissions.md)).

### Fixed — the runtime smoke type-checks every crew

- `smoke-validate.sh` fails a crew whose `--validate` skipped the type check for want of a compiler, where the
  runtime's warning let it pass, and `runtime-smoke.yml` hands the runtime this project's TypeScript through
  `Orkeon:Scripting:Toolchain:TscPath`: the TypeScript 7 of an Orkeon checkout fails these crews (Orkeon #424)
  ([development](docs/development.md)).

### Changed — the guides follow the code at the pin

- The README and the page on autonomous and embedded runs say a .NET application can already run a crew in process
  through Orkeon's `Orkeon.Scripting` package; what is missing is Orkeon Code's host example.
- The command example of the extension guide imports from the right paths, the guides quote the MCP timeout line as
  the runtime writes it and name `MCP:Servers:whisper:ConnectTimeout` to wait longer, and the hooks page says
  `{path}` is the path the tool receives, resolved under `/workspace`.

## [1.0.0-rc.3] - 2026-11-18

### Changed — the pin moves to Orkeon 1.3.0

- The pin moves to Orkeon `main` `d81bfab` (Orkeon #412, #419, #420, #421), the commit of Orkeon `1.3.0`: the tool and docker modes,
  which run Orkeon's last release, run the pin again, and `.config/dotnet-tools.json` names `1.3.0`. The typings
  change in one place, the `sources` of `rag_ingest` are strings, and nothing is adopted
  ([ADR 0031](docs/adr/0031-orkeon-after-361.md)). Every provider now sends the whole JSON Schema of a tool (its
  object properties, array items and bounds, Orkeon #420), and a replay cassette recorded before is still found.
- What a session sees of the release: the `orkeon` image carries git and reads a mounted repository whoever owns it,
  so `/commit` reads the tree in docker mode (Orkeon #404); a command run by `shell_command` receives
  `GIT_AUTHOR_NAME`, `GIT_AUTHOR_EMAIL`, `GIT_COMMITTER_NAME` and `GIT_COMMITTER_EMAIL` from the session, under every
  confinement, so a commit keeps the identity the caller exported; the code index records the imports of a Python
  file, and `dependency_graph` and `package_summary` answer with them once the index is rebuilt (`/analyze
  --rebuild`, Orkeon #406); the HTTP tools send `User-Agent: Orkeon/<version>` where they sent `Orkeon/1.0` (Orkeon
  #418). The fixes of the MCP client (#415, #417) change what a remote MCP server of `MCP:Servers` offers to
  `tools.extra`: an array parameter keeps its `items`, and one unreadable tool no longer takes its server's other
  tools away; the client halves of #405 and #416 change only what the client sends to the server.

### Fixed — a commit in docker mode has an identity

- The image sets no git identity and reads no `~/.gitconfig` of yours, so `/commit` and the close of a dev step
  always stopped at `git var` in docker mode. Both launchers now hand the container `GIT_AUTHOR_NAME`,
  `GIT_AUTHOR_EMAIL`, `GIT_COMMITTER_NAME` and `GIT_COMMITTER_EMAIL`: each one you exported is kept, an unset one
  takes the `user.name` or `user.email` your git gives for the project
  ([Getting started](docs/getting-started.md#docker-mode-nothing-to-install-but-docker)).
- When git has no identity, the stop now also gives the four variables to export, in a POSIX shell and in
  PowerShell, after the two `git config --global` commands: the way that works where git reads no `~/.gitconfig`
  (a confined session, a container).
- Docker mode runs the local `ghcr.io/orkeon/orkeon:latest` and never pulls it again: the identity needs an image of
  Orkeon 1.3.0 or later, and `docker pull ghcr.io/orkeon/orkeon:latest` updates it.

### Fixed — `/commit` stops on every failed `git status`

- A `git status` the runtime ended (exit `-1`), that timed out, or that the runtime refused read as a clean tree, or
  threw: `/commit` now stops on any of them with the reason and commits nothing.
- `/dev-batches` preflight says `git status failed: <reason>` where it skipped the tree check without a word.

### Fixed — `orkeon-code run` reads a relative path where you are

- The file of a path option of `orkeon run`, with or without `--` before it (`--llm-mock`, `--llm-record`,
  `--llm-replay`, `--llm-log-path`, `--inputs-file`, as `--opt FILE` or `--opt=FILE`) was read from the project, the clone or the
  container, where the runner starts: one that names a file of the folder you started from is now handed over
  absolute, and in docker mode under the project or the clone as the container sees them; a file outside both stops
  the run in docker mode with exit `1`, the container not seeing it. Other words and option values pass unchanged.
- `orkeon-code run --help` and `orkeon-code run <crew> --help` print the run's usage and end with `0`.
- `orkeon-code runtime install` with no runtime named but an `orkeon-repl` found on PATH (or the program of
  `ORKEON_REPL`) says that runtime is the one used and ends with `0`, where it failed; one `ORKEON_REPL` names but
  cannot reach still stops with `1`. The no-runtime messages of `orkeon-code run` point at the full Orkeon release
  archive, as `runtime install` does.
- `orkeon-code.ps1 runtime install` was handed to the REPL: the PowerShell launcher now refuses `runtime` as it
  refuses `run`, both being the bash launcher's alone for now; and it restores the four `GIT_*` variables it sets for
  the container at the end, where it left them in your PowerShell session.

### Fixed — `/dev-learn` names no file of the harness's removed dev pack

- Orkeon Workshop removed its `dev` pack (orkeon-workshop#5): `/dev-learn` no longer offers its plan template, common
  rules, audit axes nor capture script as owners, and refuses a harness owner that is not a rule of a repository pack
  (`.devcontainer/harness/packs/repo-<name>/claude/rules/<file>`).
- A motif may now be owned by one of Orkeon Code's own files (`owner_kind` `orkeon-code`): `docs/crew-prompts.md`,
  the design rules, the gate, the auditor's and the reviewer's charters. Like a harness file it is never edited
  here: accepting it prints the patch to apply in the orkeon-code repository (#117).
- An adversarial review of the change tightened it: `--accept` on a `proposals.json` written before it says that a
  harness owner which is no rule of a repository pack is not a file `/dev-learn` patches, and prints no patch, as it
  does for an Orkeon Code motif off the list, not `new`, or removing a line; a harness owner
  is exactly `.devcontainer/harness/packs/repo-<name>/claude/rules/<file>`; a motif owned by an Orkeon Code file takes
  the status `new` alone and removes no line, that file not being read here, and its proposal says so instead of
  "owner absent"; the renderers of the plan, the spec and the change brief and the shared dev markers join the Orkeon
  Code owners, and an accepted one reminds you of the French twin and of ADR 0003. On an answer mixing both kinds of
  owner, the retry keeps the harness owner's lines it used to lose.

### Added — `orkeon-code run`, one crew headless from a clone or an install

- `orkeon-code run <crew> [--inputs JSON] [--workspace DIR | --demo] [--trust] [-- orkeon run args]` runs one crew
  through `orkeon run` with the REPL's project, trust question, settings file and mounts, `/user-config` included: the
  `orkeonCode` block of your settings now applies to a standalone run. `<crew>` is a name of `src/crews` or the path of
  a `crew.ork.ts`. The runner is found as the REPL's runtime is: `ORKEON_CLI`, `orkeon` on PATH, the downloaded
  runtime's `bin/orkeon`, a clone's dotnet tool, the `orkeon` image, the source mode, then the runtime the package
  names, downloaded after asking.
- stdout carries the crew's result alone: the launcher sends the runner's log lines to stderr, where a plain
  `orkeon run` writes them on stdout before the JSON. The exit code is the runner's.
- `scripts/run-crew.sh` is gone: `scripts/smoke-crew.sh`, `scripts/smoke-validate.sh`,
  `scripts/check-shared-memory.sh` and `scripts/dev-run.sh` run their crews through `orkeon-code run`, and the
  packages now ship `scripts/dev-run.sh` ([Autonomous and embedded runs](docs/headless.md#one-shot-from-a-shell)).
  `orkeon-code.ps1` has no `run` yet: on Windows, run the bash launcher from Git Bash or WSL; #115 delivered the
  bash side only.

### Fixed — an install with no runtime to download says so

- `orkeon-code runtime install` in an installed package whose `.orkeon-runtime` is empty said "this checkout names no
  runtime"; it now says that the package names none, its release having published none, and points at the
  `orkeon-repl` of Orkeon's release archive. The packages published so far, `1.0.0-rc.2` included, name no runtime:
  [Getting started](docs/getting-started.md#no-runtime-on-the-machine-the-one-orkeon-code-downloads) says so and gives
  the way that works, and [ADR 0028](docs/adr/0028-runtime-downloaded-at-first-start.md) records that a release may
  ship without runtime archives (#114).

### Fixed — `/commit` no longer reads a failed `git status` as a clean tree

- When `git status` failed where the crew runs (no git in the container, no repository), `/commit` answered "Nothing
  to commit — working tree clean." on a tree that held changes. It now stops with git's reason and commits nothing.
  The `orkeon` docker image shipped without git before Orkeon `1.3.0`
  ([Orkeon #404](https://github.com/Orkeon/orkeon/issues/404)): on such an image, `/commit` now says so instead of
  finding nothing.

## [1.0.0-rc.2] - 2026-11-17

### Added — the decision model prunes the acts of the dev crews

- `compaction.prune` now also covers the acts of the dev crews: the reviewer of `/dev-spec`, `/dev-change`,
  `/dev-plan` and of the next batch of `/dev-batches`, the test author and the implementer of `/dev-implement`, the
  auditor of `/dev-verify`. Past 40 % of the context window the host's decision model judges the older results of
  the read tools, as it does for a turn of the assistant. The setting stays off by default; off, or on a host
  without a decision model, these commands send the same requests as before
  ([architecture](docs/turn.md#pruning-the-tool-loop), [ADR 0032](docs/adr/0032-pruning-in-the-dev-acts.md)).

### Fixed — a review that ran out of turns no longer reads `CLEAR`

- An agent stopped at its iteration cap gave the runtime's notice in place of an answer, and that notice was
  parsed as one: a reviewer of `/dev-spec`, `/dev-change`, `/dev-plan` or `/dev-batches` that used its 20 turns
  without concluding was reported `review: CLEAR`. Such an act is now a failure: the summary reads
  `review: not run (model-failed: the act used its 20 tool-call turns without a final answer)`, a role of
  `/dev-implement` and the auditor of `/dev-verify` stop on the same reason, and `/agent` fails with it. The main
  loop still shows the runtime's notice as the turn's answer, with a warning in the log.

### Changed — the adversarial reviewer has a look-up budget

- The reviewer of `/dev-spec`, `/dev-change` and `/dev-plan` makes sixteen tool calls at most, and its prompt says
  so. A call past them is refused with the order to write the findings from what was read: a review concludes
  instead of reading until its twenty turns run out, and its last, heaviest turns are no longer spent. The review
  of the next batch of `/dev-batches` is unchanged.

### Changed — `/dev-spec` and `/dev-change` repair an answer instead of asking the model again

- A spec was refused, and asked again whole (about a minute), for two faults of form the prompt never mentioned:
  a data row whose source or importance was a word outside the template's lists, and a question's option longer
  than a row holds or carrying `;` or `|`. The prompt now says both, and code repairs what still comes: the column
  is left empty, the separators become commas, and a question whose options do not fit is asked as free text.
- The spec's prompt now lists every limit of form the code checks (lengths of a name, a rule's statement and a
  question, one line per field, the counts), and the reviewer is told a question holds 300 characters: an answer
  was refused for limits it had never been told. A long dash in a spec's name becomes a hyphen.
- A plan refused for a batch mixing documentation and code is asked again with the paths of each kind and what
  to do with them; the second attempt, which never sees the refused answer, could not tell which path was meant.
- A plan that anchors as existing a test file that is not there is no longer refused: code plans the file as one to
  create and says so in a warning of the summary. A production file given as existing and absent is still refused.
- A documentation batch's test (the repository's documentation command) may name no id: a plan was refused, and
  drafted again whole (three minutes), because the changelog step's check proved no rule of the spec.
- The business-words check of a spec no longer reads its questions: the rewrite of the spec was refused when a
  question the reviewer had written named something technical (an exit status), which no rule forbade it.
- The log says why an answer was refused and asked again (`dev-spec: answer refused, asked again: …`, the same for
  `/dev-plan` and the reviewer's extraction).

### Changed — `/dev-spec` rewrites the spec with the answers once

- `/dev-spec` no longer has the model rewrite the whole spec after each round of questions (about two minutes a
  rewrite on a small request): the answers are recorded under `## 13. Decisions` as before, and one rewrite at the
  end of the run, after the questions of the review, writes every decision of the run into the body. The reviewer
  reads the spec before that rewrite and is told that a recorded decision wins over the body. `/dev-change` keeps
  its rewrite per round.

### Added — `/dev-spec` and `/dev-plan` say where the time went

- The summary of `/dev-spec` and `/dev-plan` ends on a `timing:` line, also logged, with the time of each phase
  that ran and the total (`timing: inventory 3 s · draft 58 s (2 attempts) · questions 40 s · fold 31 s · review
  6 min 12 s · review extract 9 s · other 4 s — total 8 min 37 s`). `other` is what the run spent outside every
  phase, so the total is the run's own. The person's time to answer the questions is a phase of its
  own, apart from the model's fold; the reviewer's act (`review`) apart from the extraction of its answer
  (`review extract`). Nothing else of the runs changes: the same model calls, the same files.

### Added — `/effort` reads what the model takes

- `/effort show` lists the effort levels the session's model takes (`glm-5.3 takes low, high, max`), and says
  what a stored level it does not take is sent as. Setting such a level warns under the answer (`⚠ effort:
  'medium' is sent to glm-5.3 as 'low' (it takes low, high, max).`); a level sent as none is warned of the same way.
  `/effort show` also says when the capability table does not know the model, whose level, stored or the host's,
  then goes unchecked. The panel of a bare `/effort` marks each level that would be sent as another one, or not at
  all. The level stored
  stays the one asked ([ADR 0031](docs/adr/0031-orkeon-after-361.md)).
- With no level stored, `/effort show` names the level the host's own `Llm:Thinking:Effort` asks for and what it
  becomes (`not requested by the session; the host asks for 'medium' — 'medium' is sent to glm-5.3 as 'low' …`),
  where it said the thinking was not requested; the log line of the turn says the same.
- Under a `/model` override, a second warning line says what the level becomes on the host's own model, which the
  dev steps and the sub-agents keep (`⚠ effort, dev steps and sub-agents (the host's model): …`); `/effort show`
  says the same under its thinking line.
- `/model` gives these warnings after a switch or a reset, when the stored effort does not go as asked on the new
  model, and `/config unset llm.profile` when the turns go back to it.
- A bare `/route` gives a line per rung of the ladder with what its model takes (`small: glm-5.3-flashx takes low,
  high, max`) or what the stored level becomes on it. Under an `llm.profile`, the model judged is the profile's:
  `/config set llm.profile <name>` warns when the stored level does not go as asked on the profile set. A
  profile the host does not declare gets no line and no warning (the names come from `llm.profiles`, Orkeon #364).
- The log line of a turn names the level the provider receives when it is not the one asked (`act — effort: medium
  (sent as 'low' to glm-5.3), maxIterations: 40`), and the session-flags line says the level is the one asked
  (`provider thinking asked at medium`), as the answer of `/effort <level>` does (`asks the provider for thinking`), and the panel confirmed on the level
  marked with none stored (`the session asks the provider for no thinking`).
- All of it is the runtime's own judgement, read through Orkeon #359 and #360 (the host's `Llm:ModelCapabilities`
  included): on Orkeon 1.0.0 (an older release in the tool or docker mode) nothing is said of the model's levels.

### Changed — the pin moves to Orkeon 1.2.0

- `.orkeon-version` names `a9f3878`, Orkeon `main` after #394: the commit of Orkeon 1.2.0. It follows #393 (a
  `tool_call` deliverable no agent of its task can write is reported when the crew loads and when the task ends; no
  crew of this project declares a deliverable, and the typings change in their comments only), #386, #389 and #391
  (fixes after Orkeon 1.1.0: the forge,
  `orkeon rag`, `orkeon doctor`, the crew task loop, a price for each paid provider's default model; same typings,
  nothing to adopt), itself after #380 (the date of Orkeon 1.1.0 in its changelog, nothing of the runtime), #351-#354, #356, #358 (the reasoning modes of
  `orkeon llm probe`), #362 (Z.AI takes `xhigh`; GLM-5.3 keeps `low`, `high` and `max`), #361 (a script reads a
  model's reasoning capabilities and the effort sent), #363 (an agent's file-system scope, not used here), #365
  (a script lists the host's profiles and catches the runtime's refusals), #371 (a refusal is an
  `InvalidScriptError`; `crew.run()` gives the last output as the body returned it, where every crew of this
  project returns a text), #373 (a tool refuses a result limit below 1, such as `max_length: 0` on `file_read`
  or `top_k: 0` on `codebase_search`, where it gave nothing or one hit before; every limit this project passes is
  a constant above 0), #374 (a test of Orkeon alone) and #377 (the commit of Orkeon 1.1.0, with `ctx.fileSystem`,
  #378). The tool and docker modes run Orkeon's last release, which is now that commit: the Debian package, the
  release archives, the image and the `orkeon` tool of `.config/dotnet-tools.json` are at 1.2.0, no longer behind
  the pin ([ADR 0030](docs/adr/0030-orkeon-after-356.md),
  [ADR 0031](docs/adr/0031-orkeon-after-361.md)).
- Every system prompt ends with the runtime's `## File system` section (Orkeon #348: the paths the agent may touch,
  their rights and where relative paths resolve). The runtime writes it for a declarative turn only, and every agent
  of this project runs a body with a prompt of its own, so none carried it; this project asked for its text (#378)
  and the Llm adapter now adds `ctx.fileSystem.prompt` to each act that has a system prompt, the main loop's and
  every crew's. On Orkeon 1.0.0 (an older release in the tool or docker mode) there is no such text and the prompts are as before. No
  agent declares a file-system scope (#349).
- A sub-agent routed to a rung the host does not declare stays on the crew's profile, as documented: the runtime's
  refusal used to end the crew past the `catch` meant for it (Orkeon #364). Only that refusal, an
  `InvalidScriptError`, means an undeclared rung: any other failure of `llm.profile` ends the crew with its own
  error (Orkeon #366).
- A question a crew asks from the background shows in the main screen, tagged with its task (`[t8] dev-spec asks:
  …`), and the prompt reads `answer [t8]>`; it can be answered from the task's thread too (Orkeon #352).
- `grep` searches a file given as its path (Orkeon #351).
- On GLM-5.3, an effort `medium` is sent as `low` with a warning, where every call failed and read as an empty reply;
  a provider error reaches `extract` as an error with its status and message (Orkeon #354, #356).
- An `extract` reply that is empty or does not parse says why: the finish reason, the tokens spent, the output
  budget when it ran out, the place of the JSON error, the start and the end of the reply (Orkeon #353). A refused
  answer of `/dev-plan`, `/dev-change`, `/dev-learn` or a sub-agent now quotes up to 1200 characters of it, where it
  stopped at 400, so the end of the reply is kept; `/dev-spec` and the reproduction command of `/dev-change`, which
  quoted its first line only, now quote it whole as well.

### Fixed — `/dev-status` no longer warns on a blocked batch

- A plan whose review left Blocking questions keeps every batch line at `— blocked`; `/dev-status` shows the
  batch as `blocked` and no longer adds `unknown batch line '### Batch F1 — … — blocked'` for the line `/dev-plan`
  wrote itself. Any other unknown state is still reported.

### Fixed — a plan refused for an anchor or a dependency can be mended

- A refused anchor did not say why (`.orkeon/repo.yaml cannot be anchored there`), so the second try repeated it. The
  refusal now gives the reason and what to anchor instead: a folder of the tools' own settings (`.claude/`,
  `.orkeon/`, the folder itself included: anchor the code the step changes and say the setting in the step's note),
  the work folder, or a path not written from the repository's root with `/`.
- The refusals named a batch `B1` while `dependsOn` and the rendered plan say `F1`: a model that copied `B1` had its
  plan refused again. The refusals now name it `F1`.

### Fixed — a refused plan says what to change

- `/dev-plan` refused a plan whose code element held a `{`, and the message ("element 2 holds a body") did not say
  where: the second try could not fix it, so the same plan was refused twice. The message now quotes the element from
  its `{`, and a shell expansion such as `${QUIET:-0}` is no longer taken for a body. A refusal for a length (the
  feature, a step title, a test name, an element) now gives the length found beside the limit.

### Added — what a model that always reasons needs in the settings

- Configuration says that the reasoning of a model that always reasons (GLM-5.3 on Z.AI) counts against
  `Llm:MaxTokens`. `/dev-plan` needs 65536 there: at 24576 its plan came back cut or empty. That model takes the
  efforts `low`, `high` and `max` only. The page also lists `Llm:Thinking:Effort`.

### Fixed — one uncited row no longer drops the whole review

- When a finding of the reviewer cited no `path:line`, `§` section or heading even after the second try, the whole
  review was set aside ("review: not run (unparsable: …)"), its other rows and any Blocking question with it. The row
  is now kept, its evidence marked `(no citation)`. This holds for the reviews of `/dev-spec`, `/dev-change`,
  `/dev-plan` and `/dev-batches`.

### Fixed — `/dev-plan` keeps a "nothing else changes" rule inside the batch it guards

- The planner could make a batch of a rule that only keeps a behaviour as it is ("quiet changes printing only"). Such
  a batch names no code element, so the plan was refused, twice. The instructions now say that such a rule is a test
  of the batch whose code could break it. The refusal says how to fix it: name the elements, or move the tests.

### Fixed — a reply that does not parse is quoted whole

- `/dev-plan`, `/dev-change`, `/dev-learn`, the reviews and the audit kept only the first line of the error when the model's
  answer was not JSON. The runtime quotes the reply after a line break, so all that was left was `Raw: {`: the person
  could not tell what was wrong, and neither could the second attempt. The whole error is now kept on one line, cut at
  400 characters.

### Fixed — `/compact` prints one check mark

- `/compact` printed `✓ ✓ compacted …`: the command added a mark to a line that has its own. A skipped or failed
  compaction no longer starts with `✓` either.

### Fixed — nothing of the runtime's left in the project for `/commit` to sweep in

- The launchers and `scripts/run-crew.sh` put the embedding model's fingerprint in
  `/output/rag/embedding-fingerprint.json` of the state directory, beside the RAG's manifests: the runtime's default,
  `.orkeon/embedding-fingerprint.json`, was an untracked file in the project, and `/commit` committed it.
  `Orkeon:Embeddings:FingerprintPath` still names another; the old file can be deleted.

### Changed — the shell takes one command

- The main loop's prompt says a `shell_command` call is one command, with no pipe, redirection nor chain, and that a
  file is read with `file_read`: on the runtime's allow-list, `tail … | od -c` was refused call after call.

### Added — the act of a reviewer or of the auditor routed to a profile

- With `route.agents` on, the decision model also routes, inside a crew, the act of the reviewer of `/dev-spec`,
  `/dev-change` and `/dev-plan`, of the reviewer of the next batch of `/dev-batches` and of the auditor of
  `/dev-verify`: that one call runs on the rung picked, the crew stays on its profile
  ([ADR 0029](docs/adr/0029-orkeon-after-333.md)).
- The act moves only on a decision; no answer, an unsure pick or a rung the host does not declare leave it where
  the crew runs. Each choice is logged and listed by `/route why`.

### Changed — the pin moves to Orkeon 1.0.0

- `.orkeon-version` names `41f5079`, Orkeon `main` after #347: the commit Orkeon released as 1.0.0. The tool mode on
  that release (the apt `stable` channel, the archives) ran the pin until it moved on; the guides and
  `.config/dotnet-tools.json` name `1.0.0`.
- Since #333 an LLM call takes a profile of the host (`llm: { profile }`), where it took a model of the agent's
  provider only.

### Fixed — the docker mode runs Orkeon's 1.0.0 image

- The launchers, `scripts/run-crew.sh` and `scripts/sync-typings.sh` run `ghcr.io/orkeon/orkeon:latest` (1.0.0) and
  choose its entry point with `ORKEON_ENTRYPOINT`: the old `orkeon-runners` image stopped at rc.5 and the new
  one ignored `ORKEON_RUNNER`, so `--mode docker` printed the help of the `orkeon` tool.
- `scripts/run-crew.sh` on the `orkeon` dotnet tool takes the esbuild `npm ci` installed, as `./orkeon-code` does:
  the tool carries none, and every crew failed on `Esbuild binary not found`.

### Added — the launcher downloads the runtime when the machine has none

- With neither `orkeon-repl`, Docker nor `ORKEON_SOURCE`, the bash launcher offers to download the Orkeon runtime
  its package names in `.orkeon-runtime`, into `~/.orkeon-code/runtime/<id>/`, checked against the SHA-256 the
  package carries, and runs it in tool mode ([ADR 0028](docs/adr/0028-runtime-downloaded-at-first-start.md)).
- It asks once on the terminal; without one it exits with 3, unless `ORKEON_CODE_RUNTIME_DOWNLOAD=1` agreed.
- `orkeon-code runtime install` and `orkeon-code runtime remove`; `--version` names a downloaded runtime.
- No package names a runtime yet: the release workflow that builds the archives of the pin comes next, and
  `orkeon-code.ps1` after it.

### Changed — the documentation describes the state at the pin, in one vocabulary

- The Orkeon issue numbers leave the prose of the documentation, with the sentences that depended on a version of
  the runtime; the ADRs keep them.
- The French pages keep one word per notion: « runtime » for Orkeon and « machine hôte » for the computer,
  « épingle », « liste blanche », « tokens », « sans opérateur ».
- Hooks, Shared memory and Autonomous and embedded runs end on a "See also".
- `CONTRIBUTING.md` gains "Writing the documentation": the rules of form these pages now follow, the shape of each
  kind of page, and the French glossary.

### Changed — a shorter quick start, and the long paragraphs of the guides broken up

- The README's quick start keeps the commands and one paragraph; the runtime's versions and channels are in
  [Getting started](docs/getting-started.md) alone.
- [Development](docs/development.md) opens on what it covers. In the autonomous-runs, shared-memory,
  getting-started, extending, development and WSL pages, a paragraph over 120 words lists its sentences, a bullet
  over 100 words its clauses, and a table cell keeps one sentence.

### Changed — the documentation's navigation is grouped by reader

- The navigation and the documentation's index group the pages under Use, Reference, Extend and contribute, and
  Decisions.
- The ADRs have one index, [docs/adr/README.md](docs/adr/README.md), in two tables: the design decisions, and the
  moves of the pin. The navigation lists the design decisions and that index; the sentence of twenty-seven links is
  gone from the documentation's index.

### Changed — Configuration is a reference page, and speech has a page of its own

- [Configuration](docs/configuration.md) lists the session keys in a table (key, value when omitted, effect), gives
  the prompt cache, what `/usage` counts, the decision model in front of the LLM and the length of a turn their own
  headings, and keeps one sentence per table cell, the rest listed under the table.
- [Speech](docs/speech.md), a new page, takes speech-to-text, dictation and speech output.

### Changed — the Architecture page is four pages

- [Architecture](docs/architecture.md) keeps the two halves, the runtime constraints, the VFS, the layers, the ports,
  the entry points and the crews. [How a turn runs](docs/turn.md) takes the loop, the prompt assembly, the routing,
  the skill suggestion and the compaction; [Crew prompts](docs/crew-prompts.md) the behaviour each crew's prompt is
  written from; [Recipes](docs/recipes.md) the steps of the common changes. The section titles are unchanged; the
  comments, `CLAUDE.md`, `CONTRIBUTING.md` and ADR 0003 name the new files.
- The account of the three probes is gone; what they established reads as runtime constraints.

### Changed — the Permissions page is cut into titled sections, with a reference page beside it

- [Permissions](docs/permissions.md) opens on the three levels a tool call goes through, drawn, then keeps to what
  the user observes and sets: the modes, the questions, the rules, the guards that hold in every mode, what the gate
  does not see (one table row per command), the rule sets of the dev steps, the extra tools. Its warnings are
  callouts, its lists of keys and cases are tables, and no paragraph runs over a hundred words.
- [Permissions reference](docs/permissions-reference.md), a new page, holds the mechanism: the order of the checks,
  what a rule reads, every rule of the five rule sets and what the crews' callback reads beyond the gate.
- The page said `/commit`'s merge and rebase for batches in worktrees were not wired; they are.

### Fixed — figures and lists of the documentation that contradicted each other

- The README gave the main loop a budget of 400k tokens; it is 700k context tokens, as the other pages say.
- The README's documentation table lists [Decision models](docs/decision-models.md) and
  [Decision models locally](docs/decision-models-local.md), as the documentation's own index does.
- `/dev-change` is named for what it is, an alias of `/dev-spec` with a kind, where the routing lists its commands.
- [Permissions](docs/permissions.md) said "all six" of the three commands it had just named.
- [Decision models](docs/decision-models.md) told one measure twice; [Decision models locally](docs/decision-models-local.md)
  links to the definition of a decision model instead of repeating it.

### Added — a documentation page on what Orkeon Code asks a decision model

- [Decision models](docs/decision-models.md) gathers the three uses (pruning a long turn, routing a crew, suggesting
  skills), how to turn each on, and what was measured with the hosted Jev and with a small local Kev: 73.5 % of a
  turn's input tokens saved by the pruning, 11 routes of 12 and 12 suggestions of 12 as expected, 157 ms a request.
  The pruning measure moves there from [Decision models locally](docs/decision-models-local.md), which keeps to the
  local providers.

### Added — the decision model suggests the skills that fit a turn

- `/skills suggest on` (the setting `skills.suggest`) lets the host's decision model add to each turn of the main
  loop (`/assistant`, `/summary`, `/transcribe --then`, `/voice`) the skills of the project that fit its request,
  three at most, read from `.orkeon/skills/*.md` and `.claude/skills/*/SKILL.md`: for that turn their files come
  after the ones attached with `/skills attach`, in a block that says the operator did not attach them. A skill
  kept for a person to invoke (`disable-model-invocation: true`) is never suggested. `/skills suggest` says where it stands, `/skills suggest why` what the last
  turn was suggested. Off by default; without a decision model, or when it does not answer, none is suggested
  ([architecture](docs/architecture.md#suggesting-skills-for-a-turn),
  [ADR 0027](docs/adr/0027-decision-model-optimisations.md)).

### Added — the decision model routes a crew to the cheapest profile that fits

- `/route on` (the setting `route.agents`) lets the host's decision model pick, at each launch of `/dev-spec`,
  `/dev-change`, `/dev-plan`, `/dev-learn`, `/review`, `/analyze`, `/commit`, `/init` and `/init-verifiers`, the
  profile of `route.ladder` (`small,large` by default, cheapest first) the crew runs on: never above the session's
  `llm.profile` (a session without one has the whole ladder), and at least the profile a rule of `.orkeon/route-rules.json` sets for the crew or for a path the
  command names. `/route` says where the routing stands, `/route why` shows the last five choices. Off by default;
  without a decision model, when it does not answer or is not sure, the session's profile stands
  ([architecture](docs/architecture.md#routing-a-crew-to-a-profile),
  [ADR 0027](docs/adr/0027-decision-model-optimisations.md)).

### Added — the decision model prunes a turn's stale tool results

- `/config set compaction.prune on` lets the host's decision model, whichever provider serves it, prune the tool loop
  of a turn in progress: past 40 % of the context window, an older result of a read tool that the request no longer
  needs is removed, or cut to its first 300 characters when only its beginning matters, and the runtime leaves a
  line that says to run the call again (Orkeon #327). Off by default; without a decision model, or when it does not
  answer, nothing is pruned ([architecture](docs/architecture.md#compaction-and-memory),
  [ADR 0027](docs/adr/0027-decision-model-optimisations.md)).

### Changed — the pin moves to Orkeon `206b562`

- The pin moves to Orkeon `main` `206b562` (Orkeon #329, which closes #327, opened from this project): the tool loop
  of `act` takes `onContextPressure`, a callback that runs once the loop's messages pass a threshold and answers
  `keep`, `head` or `drop` for each older result of a read tool; `compaction.prune`, above, is what uses it
  ([ADR 0027](docs/adr/0027-decision-model-optimisations.md)). The same range holds Orkeon #325 (the host's cost
  budget is enforced: `BudgetExhaustedError` gains the `cost` dimension, which a host sets with
  `Orkeon:CostTracking:DefaultCrewBudget`, absent from the example settings; a dev step now reads a spent cost
  budget as a spent budget, not as an ordinary failure), #328 (a 429 for an exhausted balance fails at once
  instead of being retried), the new default models of seven providers (a profile that names its model is
  untouched), #324 (the sources now build as `1.0.0`; no `v1.0.0` tag is published yet, so the tool and docker
  modes still run `1.0.0-rc.6` and `1.0.0-rc.5`), #323 and #326 (Orkeon Studio and two submodules leave the
  repository).

### Changed — the pin moves to Orkeon `f5813a1`

- The pin moves to Orkeon `main` `f5813a1` (Orkeon #318, the Studio UX review, and #319, the Sonar reliability bugs
  and code smells, same messages and same behaviour): nothing this project uses changes, the typings regenerated
  from that commit are identical ([ADR 0025](docs/adr/0025-orkeon-after-317.md) still describes the runtime).

### Changed — the pin moves to Orkeon `7a4ef3d`

- The pin moves to Orkeon `main` `7a4ef3d` (Orkeon #317, which closes #315 and #316, both opened from this project):
  `orkeon run --validate` now judges a `.ork.ts` as `orkeon run` does, so a script whose source never assigns
  `globalThis.crew` is checked up to its bundle and never run, and a crew's `/// <reference>` to a copy of the
  typings identical to the runtime's no longer declares every identifier twice (TS6200). The typings do not change
  ([ADR 0025](docs/adr/0025-orkeon-after-317.md)).

### Added — every crew validated by the runtime in CI

- `scripts/smoke-validate.sh` runs `orkeon run --validate` on every crew of `src/crews/` (the `_` probes left out):
  the runtime resolves the example settings made keyless, builds its host and checks each script up to its bundle,
  the version directive, the types over its own typings and esbuild, without running it; the smoke judges every
  crew, names the ones that failed and fails with them. `runtime-smoke.yml` runs it after the crew smoke
  ([Development](docs/development.md)).

### Changed — the decision examples fall back from `small` to `large`

- `Llm:Profiles:small:Fallback: ["large"]` in the Jev, Kev and Liquid example settings: a call of `small` that fails in
  a way a retry cannot cure (a transport error, a 5xx, a 429 once the retries are spent, a timeout) is made again on
  `large` (Orkeon #299), each move an `llm.fallback` event. The configuration guide describes the key and its budget,
  the local-models guide says what the decision profile sees of it ([ADR 0024](docs/adr/0024-orkeon-after-299.md)).

### Changed — the pin moves to Orkeon `1a10f97`

- The pin moves to Orkeon `main` `1a10f97` (Orkeon #309), which only bumps Orkeon's `backstage` submodule after
  `4357d82`: no runtime file changes, the typings stay the same, the checks of
  [ADR 0023](docs/adr/0023-orkeon-after-306.md) hold.

### Added — a crew turn without a key in CI

- `scripts/smoke-crew.sh` runs `git-commit` through the runtime under `orkeon run --llm-mock` (Orkeon #299) on a fresh
  copy of the demo fixture: the mock answers the crew's one LLM call from `tests/fixtures/llm-mock/git-commit.jsonl`, and
  the fixture's `HEAD` must carry that subject over a clean tree. `runtime-smoke.yml` runs it after the REPL smoke, also
  on a pull request that touches a crew, `src/shared/` or the mock answers ([Development](docs/development.md)).

### Fixed — the speech server's call timeout

- The runtime now ends an MCP server call after `MCP:Servers:<id>:CallTimeout`, 60 s by default (Orkeon #299), which
  a dictation past a minute or a long transcription on a CPU exceeded: the launchers export
  `ORKEON_MCP__Servers__whisper__CallTimeout=00:15:00` and the whisper example settings set the same 15 minutes. A
  settings file of your own that declares the server needs the key ([Configuration](docs/configuration.md#speech-to-text)).
- `Orkeon:Tools:Shell:WindowsPaths` (Orkeon #302) is described in the configuration guide and the WSL tutorial.

### Documentation — what Orkeon #299 adds, adopted or set aside

- The guides name the runtime's new keys where a user meets them ([ADR 0024](docs/adr/0024-orkeon-after-299.md)): an
  MCP server's `CallTimeout`, `ConnectTimeout`, `Tools:Allow`/`Tools:Deny`, `Headers` and `Auth`, `Transport: Sse` as
  Streamable HTTP, a plugin as a folder with `plugin.json`; `Llm:ModelCapabilities` (an effort a model does not take is
  dropped); the guardian's `Output` phase, which judges crew tasks only; `Orkeon:CognitiveMemory` to keep off (its
  `memory_recall` would share its name with the shared memory's tool); a `spawn_agent` child under the stricter mode;
  the embedding providers `mistral`, `azure-openai`, `gemini`.
- Headless: exit `75` and `orkeon run --resume <id> --input` under `Orkeon:Checkpointing:Enabled` (off in every
  example), `/state` and `/runs` reserved, `Orkeon:RunHistory` and `orkeon runs`, the main loop's wall time that stops
  while a tool call waits for your answer, a project path that leaves the mount through a link. `scripts/dev-run.sh`
  stops a chain with `3` (a human decides) on a step that exits `75`.
- Set aside, with the reason in the ADR: a task's `retry`, `onToolCallDelta`, the cognitive memory, `--resume`,
  `mcp serve --crew`, `eval`, the host API, the LLM cassettes. Next: a crew turn without a key in CI, profile fallback.

### Changed — the pin moves to Orkeon `4357d82`, `onToolCall` before the gate

- The pin moves to Orkeon `main` `4357d82` (Orkeon #299, #304 and #306, [ADR 0023](docs/adr/0023-orkeon-after-306.md)). The shell's outbound rewrite
  now keeps a quoted path with spaces, matches a Windows base in any case and as `C:/…`, and under WSL hands a
  Windows program the Windows spelling of a mount (`Orkeon:Tools:Shell:WindowsPaths`).
- **The dev crews' callback runs before the host gate**, which judges the input it returns: a call spelled `C:\…` is
  judged once on its canonical spelling. A `pre-tool` hook therefore runs also for a call the gate then refuses, and
  before the gate asks you; a refused call comes back as a `DENIED:` result, which the `post-tool` hooks and the
  tool trace see; a batch's tool-call budget counts such a call. A role's written files are now read from each
  write's result, so a write the gate or you refused is no longer counted as the role's own. The typings are
  regenerated from the pin: they say the new order (Orkeon #305) and lose the `{ context }` verdict of `onToolCall`
  (#307), which this project never returned.
- The input guard's settings section is now `Orkeon:Guardian:Llm`, fail-closed by default; a settings file still holding
  `Orkeon:Decision:Guard` is refused at start. A project folder that is a link out of `/workspace` is no longer
  readable through the mount. The runtime records the embedding model in `.orkeon/embedding-fingerprint.json` and
  refuses to start when it changed, until the file is deleted.

### Added — Windows and WSL path spellings, path rules

- Every spelling of a physical path of a mount (`C:\proj\src\a.ts`, `c:/Proj/src/a.ts`, `\\?\C:\…`, a UNC share,
  `/mnt/c/proj/src/a.ts` under WSL, `\\wsl.localhost\<distro>\…`) is brought back to its virtual path
  (`/workspace/src/a.ts`) in what you type, in the path fields and the shell words of the model's calls, and in what
  comes back to the model and to the code (stdout, stderr, every tool result, a failed file call's message, the top
  of a git checkout). The host is read from `/user-config/launch.json`, which both launchers write at every start: the
  flavour (`posix`, `wsl`, `windows`), the distribution and the automount root under WSL, each mount's physical base
  and, under WSL, its Windows spelling (`wslpath -w`). Docker mode writes a posix host without mounts; a posix host
  with no Windows involvement changes nothing. Orkeon Code never spells a path physically for the runtime
  ([ADR 0022](docs/adr/0022-host-path-spellings.md); [architecture](docs/architecture.md)).
- `paths.deny` and `paths.allow`, two `/config` keys: the paths no tool of the model reads or writes, and the only
  paths it may reach, as comma-separated entries in any spelling of the host (`/workspace/secrets, C:\proj\keys\*,
  tests/fixtures/real`), matched on the virtual spelling without case on a Windows disk, a deny winning. A project
  file adds denies and only narrows allows. The denies become rules of the gate, listed by `/permissions`; every
  crew's callbacks refuse a covered call in any spelling, each operation of an `edit_batch`, what a folder reader
  reaches and the words of a shell command read. A change applies at the next start.
- The `/user-config` mount, where the launcher writes the user settings and `launch.json`, is closed to the model's
  tools by built-in deny rules, beside the shared memory's ("the user configuration's guard" in `/permissions`).
- `/doctor` gains the row `host: paths`: the host, each mount's base, the lists, and every entry or file it could not
  use.
- Known limit: the runtime's gate judges a model call on its raw spelling before the callback converts it; a call
  spelled `C:\…` on a path tool is asked with that spelling in an interactive mode, refused before the conversion in
  a mode that refuses what no rule covers. Orkeon #300 to #303 ask the runtime for the rest; lifted by Orkeon #304,
  the entry above.

### Documentation — the VFS and the host platform

- `docs/architecture.md` (and its French twin) gains "The VFS and the host platform": the mounts the launchers
  declare, how a virtual path resolves (ordinal mount prefix, `/` and `\` after it, `.`/`..` refused), what the
  shell does on each platform (one `sh -s` on Linux and macOS, one process per command on Windows, cmd built-ins
  through `cmd.exe`, no PowerShell), the operators refused everywhere, the path rewriting of a command line and of
  its output, the confinement backend of each platform and what this project does not exercise on native Windows.

### Changed — the pin moves to Orkeon `b0fa31f`, the `firefox` browser can outlive the turn

- The pin moves to Orkeon `main` `b0fa31f` (Orkeon #297 and #298, [ADR 0021](docs/adr/0021-orkeon-after-298.md)). #297
  adds `Orkeon:Tools:Firefox:Lifetime`: `run`, the default, closes the browser with the agent's turn as before;
  `host` keeps it open with its tabs and its profile from one turn to the next, one browser per profile, until
  `close`, the window is closed by hand or the console stops. `close` takes a `profile` outside a turn. #298 leaves
  out of a `firefox` answer the lists the action did not produce (`nodes`, `hits`, `tabs`, `dialogs`), where an empty
  list used to say, after `navigate`, that no tab was open. The typings are regenerated from the pin.

### Changed — the pin moves to Orkeon `4e4106a`, the rc shims removed

- The pin moves to Orkeon `main` `4e4106a` (Orkeon #295, [ADR 0020](docs/adr/0020-orkeon-after-295.md)), which
  removes the compatibility shims the `1.0.0-rc.*` line had kept. `incremental_reindex` loses `languages` and
  `enrich_with_llm`, so a rule naming them on it matches nothing; a settings file holding a retired key
  (`Orkeon:TypeSafe:Guard`…) is refused as an unknown key, without a migration hint; an `index_codebase` cache built
  before the pin is rebuilt once. The typings are regenerated from the pin.

### Added — the `firefox` tool

- The pin moves to Orkeon `f978001`, which brings `firefox`: the agent opens pages in the Firefox of the host, reads
  them, clicks and types. `plan` and `dontAsk` never offer it. Elsewhere, reading a page runs without a question,
  `screenshot` follows the file edits, and clicking, typing or running a script asks. The text of a page reaches the
  model unscreened for prompt injection. It needs Firefox on the host and the source mode, since no release runtime
  has the tool ([configuration](docs/configuration.md#settings-orkeon-code-relies-on)).

### Added — panels for the session's settings, and `/theme`

- In the console, `/model`, `/effort`, `/output-style`, `/mode` and `/theme` without an argument open a panel: arrows
  to move, Enter to pick, Esc to leave with nothing changed. `/model` also moves the effort with the side arrows. On a
  replay or a plain console, they answer in text as before: `/mode` cycles, the others show.
- `/effort show` shows the level without opening the panel.
- `/theme` shows or sets the console's palette (`dark`, `light`, `none`) for the session; the setting
  `Orkeon:Cli:Tui:Theme` is the one it starts on.

### Changed — the console renders a result as markdown, and colours `/diff`

- A crew's result that did not stream (`/review`, `/commit`…) is written as markdown, which the console renders; other
  consoles show its plain lines. What a program wrote and no model did (`/transcribe`, `/say`, `/memory admit`) stays
  plain text.
- `/diff` gives a unified diff as a block the console colours. `--stat`, `--name-only`, `--name-status`, `--numstat`,
  `--shortstat` and `--word-diff` stay plain text, and so does a merge conflict's combined diff.
- The main loop's answers may use a table to compare values.

### Removed — the fallbacks for runtimes older than the pin

- Orkeon Code assumes the runtime of its pin (ADR 0013) and no longer adapts to the releases before it. Gone: the
  plain-text fallback of the blocks (`/review`, `/commit`, `/diff` wrote lines on a runtime without `writeBlock`),
  `/theme` answering for a runtime without palettes, the session store rewriting the buffer on a runtime without
  `append_message` and measuring a snip in messages on a runtime whose `session_snip` counted them (Orkeon #263,
  #287), the main loop putting the turn's context in front of the request on a runtime whose `act()` did not read it
  (Orkeon #277), an agent built without the prompt cache on a runtime without `.cache` (Orkeon #256), and the
  reviewer's or auditor's act running inline on a host without background children. On such a runtime these commands
  now fail where the feature is missing.

### Fixed — the panels

- Enter on the row a panel marks changes nothing: `/mode` no longer stores the mode a fallback gave, and `/model` lists
  and keeps a model the host does not declare, instead of switching to the first one.
- `/effort`, on the level it marks with none stored, says the provider's thinking stays off.
- The `/mode` panel describes `bypassPermissions` and `dontAsk` as they behave.

### Fixed — the launchers say when the Docker engine is not running

- In Docker mode, `orkeon-code` and `orkeon-code.ps1` check that the engine answers before `docker run`. When it does
  not, they say to start Docker Desktop or the Docker service, instead of showing the pipe or the socket Docker could
  not open.
- `orkeon-code` could miss a `whisper` server declared in the environment (`ORKEON_MCP__Servers__whisper__*`), depending
  on the size of the environment, and then replaced that declaration with its own when `ORKEON_CODE_AUDIO_DIR` was set.

## [1.0.0-rc.1] - 2026-11-06

First release candidate of 1.0.0, on Orkeon `main` `839818d`.

### Changed — the example settings drop weak RAG passages

- The example settings set `Orkeon:Rag:Retrieval:MinScore` to 0.6, so a question the shared memory cannot
  answer no longer brings back unrelated precedents. The floor applies to every RAG search, documents included, where
  its effect has not been measured. An existing `config/appsettings.local.json` does not change: add the key to get it.

### Changed — the main loop writes on the console's main screen, the pin moves to Orkeon main 839818d (#291)

- The runtime pin moves to Orkeon `main` `839818d` (Orkeon #291, [ADR 0018](docs/adr/0018-orkeon-after-291.md)), and the
  typings of the commands are regenerated from it.
- A prompt now runs on the main screen of the split-pane console: its streamed text, tool calls, diffs and approvals
  appear there. It takes no row in the list of tasks, so `main` shows only beside another running task, and an
  interrupted prompt prints the console's own notice alone. `/verify`, `/summary`, `/voice` and `/transcribe --then` do
  the same, and become an ordinary task when launched during a prompt.
- A task that ended leaves the list with its screen, unless you are reading that screen.

### Changed — the runtime pin moves to Orkeon main 3deabe1 (#290)

- The runtime pin moves to Orkeon `main` `3deabe1` (Orkeon #290, [ADR 0017](docs/adr/0017-orkeon-after-290.md)): the
  split-pane console gets styled text, a menu of commands on `/`, the calls of each step, file diffs, `context N%` and
  palettes. A tool approval opens a panel on Yes, so Enter straight allows the call once and Esc denies. The main loop's
  diffs and step calls show on its task's screen. The typings of the commands are regenerated from the pin.

### Changed — the runtime pin moves to Orkeon main c101cbd (#280, #282–#288)

- The runtime pin moves to Orkeon `main` `c101cbd` (Orkeon #281 and #289, [ADR 0016](docs/adr/0016-orkeon-after-280.md)),
  which closes #280 and the six issues Orkeon Code opened from its prompts audit: the analysis tools publish their
  parameter schema (#282), put `truncated`, the counts and the cursor first, draw no mermaid unless asked and are
  bounded at 12 000 characters (#283), their descriptions say which question they answer (#284), `extract` takes a
  system prompt and messages (#285, not used yet), `memory_store` persists per project (#286) and `session_snip`
  keeps whole turns (#287). The typings are regenerated from the pin with `scripts/sync-typings.sh`: Orkeon's
  roll-up turned the escaped comment closer `*\/` into `*//` at `a685233` (Orkeon #288, opened and fixed by #289
  on 2026-11-02), and now copies its typings byte for byte, indentation included.
- **Code intelligence**: the main loop offers `edge_list` (Orkeon #280) in every mode, and its header sends "every
  edge of one kind" (every base class, every implementation, every import of a package) there, across the index or
  under a `root_fqn`, page by page with a `total`; `/doctor` counts it among the eleven code-intelligence tools and
  `/permissions` knows its arguments; `1.0.0-rc.6` has no `edge_list`, so there the model is told the tool is unknown and
  `/doctor` warns it is absent. The bases of one type and what derives from or implements it go to
  `symbol_detail` with `expand: "Inheritance"`; `sub_graph` stays for who calls or extends a symbol over hops. The
  search rules of the header leave to the tools' own descriptions what they now say: how `codebase_search` matches,
  the pattern syntax of `structural_search`, and that the code index answers no `rag_search`.
- **The example settings no longer set the graph and search tools' result cut to 12 000 characters**: it is the
  runtime's default at the pin. On `1.0.0-rc.6` those tools are cut at 4 000 again; set
  `Orkeon:Tools:ResultLimits:Limits:<tool>` to keep the wider cut there ([Configuration](docs/configuration.md)).
- **`/compact --snip [N]` keeps the last N turns whole** (three by default): a turn is a request with its
  `[turn-context]`, its tool traces and its answer, never split (Orkeon #287; N counted messages before). The fallback
  of a summary that fails keeps the last two turns, and leaves a buffer that holds no more as it is. On `1.0.0-rc.6`,
  whose `session_snip` counts messages, the adapter asks for the messages those turns hold, so the same tail is kept.
- **Typed memory outlives the session**: `/memory` and the facts a compaction saves are kept per project and read
  again at the next start (Orkeon #286). The example settings set `Orkeon:Cli:Memory:Persist: true` with
  `/workspace/.orkeon/typed-memory` as the root (the runtime's default, `.orkeon/memory`, is the shared memory's
  folder), and the launcher keeps the file outside the project, in the `memory/` folder beside the sessions (mounted
  on `/memory`), where neither git nor the file tools see it; the Memory block says a note may come from a past session.
- **A compaction replaces a stale memory instead of adding a contradicting one**: the extraction sees the known
  entries by number, the most recent first, and names the one a new fact makes out of date, which is replaced in
  place (`memory_store` `replace`).

### Removed

- **`/stats`, `/cost` and `/extra-usage` are gone**: they were aliases of `/usage` and printed its view unchanged,
  which read as three commands doing the same thing. `/usage` shows the calls, tokens, cost, cache tokens and the
  usage by model and by command.

### Changed

- **`/review` and `/commit` say only what their material shows, and say what they did not see**: the correctness
  lens was asked about callers it could not see, then forbidden to report a suspicion, so it dropped them or guessed;
  `/commit` wrote a reason for the change that nothing in the diff gave; a security blocker on a line was dropped
  behind a correctness low quoting the same line; a diff cut at the cap gave a clean "No issues found". The review now
  sends each hunk's enclosing function when it fits the cap, and a finding whose trigger lies outside the shown text
  is reported as plausible, its heading says so, naming the file or caller that would confirm it. Each lens has its
  own severity scale and bar (security by what an attacker needs, style at most medium, a higher level brought down
  to it, and only on a convention it can quote, never as plausible), the correctness lens reads the removed lines,
  and a later pass is pointed at deleted lines, error paths, boundaries and the later hunks of a long file. Findings
  merge by file, line, category and the start of the claim, keeping the most severe (the shown one at equal
  severity); the merged report is capped at 30, the rest counted; a cut diff is named in the report with how much
  was not reviewed. The commit body is written only from what the change shows, the subject alone otherwise; a placeholder or
  a test fixture no longer blocks the commit as a credential; a cut diff bounds what the body says. The second opinion
  of `/advisor` takes what the answer reports doing as reported unless the exchange contradicts it, anchors each point
  on the words it targets with what would settle it, five at most. The synthesis of `/analyze` is bounded part by
  part so it fits a screen, and written in the session's `answer.language` when one is set, its "not in the harvest"
  note included.
- **A compaction summarises the whole session instead of cutting it to the last messages**: the snip ran first and,
  once it had brought the buffer under the trigger, no summary was written, so `/compact <focus>` dropped the middle of
  the session and ignored the focus. Every compaction now writes its summary from the buffer as it stood before any
  cut. The bare cut stays for `/compact --snip` and when the summary fails, and then leaves a `[compacted]` note
  saying earlier turns were removed without a summary, placed after the head so the current request stays last
  (repeated cuts add no second note); the history and the next summary read that note as a gap. A compaction at the
  head of a turn keeps that turn's request last, after the summary, so the answer stored next follows it. The summary opens what remains with the step under way, keeps
  what the user allowed or forbade with the scope they gave it, folds in an earlier summary, and still names every
  file it touched, knowing that only a few files come back after the cut.
- **Memory**: the extraction knows today's date, so "next Thursday" becomes a date in a memory. The memory notes are
  introduced as saved at a compaction or with `/memory add`, the `[memories]` recap as saved at the compaction, true
  when written, no longer as notes from earlier sessions (typed memory lives in the Orkeon process today, Orkeon #286). Asked to remember something, the assistant
  says how it will be kept (the next compaction, or `/memory add` now) instead of claiming it is saved, and is told
  that `memory_push` files a shared lesson, not that fact. The extraction's date is the UTC day the Environment line
  gives.
- **The prompts send each code question to the tool that answers it**: asked for every base class, the assistant
  wrote a shell script of regular expressions instead of asking Orkeon's index. The main loop, the reviewer and the
  auditor now get one line per question they can ask (the bases of a type, who extends it, its callers, a code shape
  across the repository, a count), with the parameters that make the tool answer, and only for the tools they hold.
  A result marked `truncated` is presented as a sample and the question narrowed, rather than scripted over every
  file. The reviewer of a next batch is no longer told to use `structural_search`, which it does not hold.
- **The main loop's header names the tool for each job it left unsaid**: `edit_file` for a change to an existing
  file (the smallest unique `old_string`, after reading around it), where the only rule was to read a file whole and
  rewrite it with `file_write`; `grep` then `file_read` for a name, key or exact text in a configuration, data or
  document file, where it sent the model to a RAG collection nothing had ingested; one message for the reads and
  searches that do not depend on each other, which the runtime runs at once; the shell for builds, tests, git and
  the project's scripts, never for what the read tools do. The lines about ingesting appear only where `rag_ingest`
  is offered. The routing lines show the argument each tool needs (`codebase_search(query)`, `flow_trace(from)`,
  `affected_tests(changed_files)`), since the runtime's catalogue does not always carry it. The header lists the
  history's markers without explaining each one, and names code files without their twenty-three extensions.
- **`/init` no longer loses the tail of a long instructions file**: an existing `AGENTS.md`, `CLAUDE.md`,
  `.cursorrules` or `.github/copilot-instructions.md` was cut at 6 000 characters without a sign, then `AGENTS.md`
  was overwritten. Each file now reaches the model whole up to 40 000 characters (120 000 for all of them together);
  above that the cut is marked and the proposal is written to `AGENTS.proposed.md` instead, with the reason, and an
  existing instruction that is still true is kept whatever its shape. When the workspace has a code index, the
  Architecture section is drawn from its package map (without one, only what the existing files say of it is kept);
  `/init` reads the lint, formatter, CI workflow, `justfile`/`Taskfile`, JVM and .NET manifests and
  `CONTRIBUTING.md` beside the six it read (the files that state commands first, 24 000 characters in all, the files
  left out named), takes each command from the configuration first and an existing instructions file next, and
  leaves out what any agent already knows, long references and facts that change often, save what an existing file
  says that is still true: that is named by its file, or kept under a last `## Reference` section.
- **`/init-verifiers` sees every manifest**, the `## Commands` section of the instructions file and the steps of the
  CI workflows, where it saw `package.json` alone: a Python, Go, Rust or .NET project gets steps with real commands.
  A skill starts a server without blocking, waits for its readiness and stops it, points a destructive step at a
  scratch folder or a dry run, and names what a failure looks like. **`/verify` stops at the verdict**: a failed
  check ends in a report with the quoted output, and the loop no longer edits code to make a step pass.
- **The dev auditor and reviewer prove what they report and use only the tools they hold**: past 150 project files
  the brief sent both to `glob`, a tool neither held, and still told them that a name missing from the cut list did
  not exist; the auditor took a cited line for a proof. Both charters now hold `glob` and the list says whether it
  is whole. The auditor gets `affected_tests` for the class of each validation, names the input that makes a
  Correctness or Test row wrong after looking for the guard that would refute it, sends a trigger it cannot show to
  undecided or to a validation, checks that each deleted or rewritten line keeps its guarantee, and calls
  `memory_recall` only for a doubt the brief's precedents leave open. The reviewer looks in the rest of the brief
  before asking, no longer asks a plan what code already checks (anchored paths, the order of batches sharing an
  anchor), reads a source file node first and settles a tie as Major in one condition. Agents without a shell are no
  longer told about scripts, and the shared reading rule asks for several known reads in one turn.
- **`/dev-learn` proposes only what it has seen of the owner, and `/dev-plan` tells the model the limits it is held
  to**: the learner was shown the owner files by path alone, yet asked to copy the lines it refined or replaced from
  them, so a proposal could come with a patch removing a line the owner never had; the planner refused a plan on a
  length or a batch count the model was never told, then asked again with problems such as `B1 S1` naming parts of an
  answer that try never saw; its design-rules block named labels of the sheet and no field of the answer. A first
  learner answer now only adds lines (code refuses another status until owner lines are shown); code reads each owner, finds the lines its key term matches and the removed
  lines it lacks, and asks again only when a new motif's subject is already there or a removed line is not, showing
  those lines (a harness owner's under its orkeon-workshop path), where a motif may refine, replace or remove a line it sees (an answer refused on its shape still
  spends the second try on that).
  `removes` is a new motif status: it drops a wrong line with nothing added. A motif's `topic` is a slug of its cause
  that reuses the slug of a refused motif, and each added line names what triggers it and the failure it prevents.
  The plan's schema now says what each field holds wherever its name does not, with its limit, a problem names the batch by its name and the
  step by its title, the rules block says when each rule does not apply and that applying one never adds an element, a
  code file the inventory does not show is anchored `existing` only when the source names its path, and a
  documentation step's test is named by the repository's documentation command, else its test command, followed by
  what the step documents, so two documentation steps never share a name.
- The runtime pin moves to Orkeon `main` `83cd91d` (Orkeon #277 to #279, [ADR 0015](docs/adr/0015-orkeon-after-276.md)).
  A right click in the console input no longer flashes the native context menu (#278); over SSH the console copies a
  keyboard selection and takes the terminal's paste (#279). The
  assistant sends its context (preferences, skills, memory, hooks, history, environment, gauge) as a message of its
  own and the request alone as the last one, so a decision profile's guard judges the request without the history
  diluting it (Orkeon #276). On `1.0.0-rc.6`, which does not read that message, the context still goes in front of
  the request.
- `orkeon-code --version` gives the commit of an Orkeon source checkout beside its path (`source checkout <path>
  at 83cd91d`): the line named the path alone, and an up-to-date checkout read like a mismatch with the pin.
- `/analyze` names the members of the module cycles: one line per cycle with its size and its first modules, the
  largest first when the index sampled them, instead of a count it could not detail.
- [Decision models on this machine](docs/decision-models-local.md) no longer says `kev-4b` does not fit a 10 GB GPU:
  with its CUDA graphs off (`KEV_CUDA_GRAPHS=0`) it loads on an RTX 3080 and answers in about 0.12 s, and the guide
  gives its `docker run`.
- Where it can reach the web, the assistant puts the project first: a port, a command or an image its documentation
  and example settings give wins over one found on the web, and a value it read nowhere is not given as a fact. A
  session had sent the user to an unknown repository and a wrong port while the project documented a local image and
  its command. A few phrases of the header were tightened to keep it under its ceiling.
- Each turn of the assistant reads its session state in one `session_store` call instead of one per key, and stores
  its messages with `append_message` instead of reading and rewriting the whole buffer (Orkeon #263). Its automatic
  compactions, at the head and the tail of the turn, read the token budget before the buffer and stop there under
  the trigger, and the trigger setting is read once per turn: the smallest turn makes 6 `session_store` calls (its
  state, the buffer once for the history, two reads of the settings, the request and the answer stored), a number
  that no longer grows with the session's length.

- Each turn of the assistant reads the typed memory in one `memory_store` call instead of one per category: four calls
  become one in the session's tool counts.

- In source mode, the launcher says `building Orkeon in <checkout>...` before its quiet build, which takes about a
  minute after the checkout moved: it no longer looks stuck.

- In source mode, the launcher moves the Orkeon checkout of `ORKEON_SOURCE` to the pin when it is behind it, clean,
  and on `main` or detached, then restores it in the build; `ORKEON_SOURCE_FOLLOW_PIN=0` turns this off.

- **Every agent asks the provider to cache its system prompt and its tools** (Orkeon #254, ADR 0014): on Anthropic,
  whose cache is explicit, nothing was cached and every prompt was billed at the full rate; from the second call of
  a session the stable prefix is now read from the cache, and `/usage` shows it in `cacheRead` and `cacheRatio`. The
  other providers cache by their own rules and ignore the request. A runtime before Orkeon #256 (the `1.0.0-rc.6`
  release) has no cache to request: its agents are built without it.

- **An unreported cache or reasoning count reads `n/a`, never `0`** (Orkeon #254): `/usage` and `/context` tell a
  count no call reported from one measured at `0`. `cacheRead`, `cacheWrite`, `llmReasoningTokens`, the other
  `llm*` figures, `costUsd`, `messages` and `estTokens` show `n/a` when unreported (they showed `0`), `cacheRatio` is
  `n/a` over an unreported cache read, and the breakdown by model and by command names a cache read measured at `0`
  and leaves out one never reported.
  A sum over several models is unreported only when no model reported the count. `llmReasoningTokens` falls back
  on the `reasoning_tokens` of `session_stats` when the host's account has none.

- **`/usage` tells the tokens sent from the tokens received, and the counted from the estimated.** The row gains
  `llmInTokens`, `llmOutTokens` and `llmReasoningTokens` beside the total `llmTokens` (from the host's account, else
  summed over the models of `session_stats`, `n/a` when nobody counts them; `llmTokens` is then their sum, and
  `cacheRead` and `cacheWrite` come from the same account as `llmInTokens`: the host's alone when it keeps one, `n/a`
  for a count it did not measure, `session_stats` only without it; `/context` takes its cache columns by the same
  rule), and a legend opens the closing text:
  `usedTokens` and `estTokens` are estimates of the conversation's size, the `llm*` columns the providers' counts.
  `cacheRatio` is now the cache read over the prompt tokens, no longer over the prompt and completion together.
- **`/effort` takes `xhigh` and `max`**, the two levels Claude knows above `high`: the ladder climbs to 120 and
  160 act() iterations, and the level is forwarded as such to the provider. Needs the Orkeon commit that widens
  `effort` (a provider whose field does not know a level receives the highest it knows below it, with a warning
  in its log).

### Added

- **`/commit --note <text>`** (or `--note=<text>`) gives the reason for the change in the author's words: the message's body draws on it
  instead of guessing a motive from the diff (quote a note of several words: `--note "…"` or `--note="…"`; a next word
  that starts with `-` is an option, never the note).
- **Trying the decision models Kev and Liquid locally** (Orkeon #266): a page,
  [Decision models locally](docs/decision-models-local.md), starts a Kev server on this machine, checks it and Liquid
  by hand, serves Liquid's open d1 weights (`LiquidAI/d1-3B`) on this machine behind a few lines of Python, points
  Orkeon Code at any of them, and gives three decision profiles to try (guard and escalate, route, fail
  closed), what to watch and what to do when it fails. Two example settings go with it,
  `config/appsettings.kev.example.json` and `config/appsettings.liquid.example.json`: the Jev example on Kev and on
  Liquid, the provider named in `Orkeon:Decision:Provider`.

- **The assistant knows which tools produced its earlier answers.** Each turn that called a tool stores a `[tools]`
  message before its answer: one line per call, with the tool, its main arguments cut short and a one-line outcome
  (a count, an exit code, an error, a scan cut short). Repeated calls fold as `×n`, at most twenty lines, and an
  argument that looks like a secret reads `(redacted)`. A file's content and a command's output are never kept.
  The last line counts the calls left out, and a call the shared memory's guard denied is a line with its reason
  (one the host's permission gate refused is not traced). A turn a decision stage blocked keeps the `[tools]` message
  of the calls that ran before the block. These messages take no room in the history window, which keeps the last
  50 requests and answers. Asked how an earlier answer was found, the model answers from that message instead of
  guessing. `/usage tools [text]` lists these calls under their requests, filtered by the text.
- **A decision model, Jev, in front of the agents of every command, by one session key.** `llm.profile` names a host
  profile: an LLM profile (`Llm:Profiles:<name>`) or a decision profile (`Orkeon:Decision:Profiles:<name>`, Jev,
  TypeSafe's System One, routing, guarding or verifying the calls of an LLM profile). Every command that launches a
  crew reads it (`withLlmProfile`, `commands/_lib/dispatch.ts`) and hands it in the crew's input as `llmProfile`;
  every composition root builds its agents with `orkeonAgent()` (`shared/infrastructure/orkeon/llm-profile.ts`),
  which applies `llm.profile(name)` when the input names one, child agents included. Without the key nothing
  changes: the agents run on the host's default model. A value that is not a profile name, or a settings file that
  cannot be read, is warned about and the launch goes on without it; a name the host does not declare fails the
  crew's load, listing the profiles it knows. `config/appsettings.jev.example.json` is the example: `Orkeon:TypeSafe`
  (the key in `TYPESAFE_API_KEY`), the profiles `small` and `large`, the decision profile `guarded` over them.
  The profile wins over `/model`: under it the assistant's turns do not send the `/model` override, which would
  replace the profile's model and, on a decision profile, the model of its escalation target too, and each turn
  says so once in the log; `/model show` names the profile, and `/model <name>` stores the override with a warning
  that it is not sent while the profile is set.
- **An example settings file on Claude through the API credits of a Max plan**
  (`config/appsettings.anthropic.example.json`): `https://api.anthropic.com`, `claude-opus-5-5` with the other Claude
  models for `/model`, the key in `ANTHROPIC_API_KEY`, no temperature since the current Claude generation refuses one.
  `docs/configuration.md` says where the credits come from (the Console organisation linked to the plan) and that
  signing in with the plan itself is reserved to Anthropic's own applications.
- **`/analyze` says what the index cache did** (Orkeon #244, [ADR 0014](docs/adr/0014-orkeon-after-244.md)): the
  indexing line ends with `cache hit`, `cache refreshed: N changed file(s) reindexed`, `cache miss` or `cache
  bypassed` (after `--rebuild`); `readIndexSummary` reads `cache` and `reindexed_file_count`. The dev steps that
  build the index themselves say it too: `/dev-plan` on its `code index built` log line, `/dev-spec` and
  `/dev-change` on the `inventory:` line of their end message (`indexCacheNote`, `briefInventoryLine`). A runtime
  before #244 sends neither field, and the lines stay as they were.
- **`/analyze --rebuild` reindexes from scratch** (Orkeon `index_codebase` `use_cache: false`): the runtime now
  keeps the index between sessions under `<workspace>/.orkeon/cache/raggable-tree/` and reloads or refreshes it on
  the first `/analyze` of a session; `--rebuild` ignores both the session's index and the saved one, then saves the
  new one.
- **`/analyze --parallel N` sets how many files the indexing parses at once** (Orkeon `index_codebase`
  `max_parallelism`): a whole number from 1 to 64, the runtime's default (one per processor) when absent; a value
  that is no whole number (`2.5`) gets the default too, and a warning in the log that names it. It acts when the
  session has no index yet, or with `--rebuild`; the index is the same whatever N.
- **`/resume <number or id>` switches the session in place** (Orkeon #227, delivered by #230): the session of now
  is saved to an archive beside its own file (`<stamp>-archived.json`, named by the clock port), then the chosen
  history file replaces the conversation, the state bag, the id and the title; the next turn continues it. The
  listing marks the row this session was loaded from. A host that does not persist the session is told to restart
  with `orkeon-code --resume <id>`. New port `SessionSwitch` over the `session` service (`session-switch.ts`,
  `fake-session-switch.ts`). Both launchers archive every `*.json` of `sessions/` (`last.json` last, so it is the
  newest) and drop from the history the older file of a session that went on under its id.
- **`/status` and `/doctor` read the runtime that runs them** (Orkeon #225, delivered by #230): the `runtime`
  row names its version, commit and install channel against the pin of `.orkeon-version`, and the version check
  of `/doctor` warns when they differ. New port `RuntimeInfoReader` over the `runtime` service (`runtime-info.ts`,
  `fake-runtime-info.ts`).
- **`/usage` by model and by command, `/context` by kind, `/cost` with the calls nobody priced** (Orkeon #226,
  delivered by #230): `/usage` closes with one line per model and per command instance from the host's account
  (`usage` service), its totals and cost taken from it when present, and a lower-bound note while some calls are
  unpriced; `/context` adds one column per kind of entry (`systemTokens`, `userTokens`, `assistantTokens`,
  `toolTokens`, `otherTokens`) from `token_budget`'s `used_tokens_by_kind`; `/cost` shows the account's cost,
  `(unpriced)` while no call was priced, and its unpriced count. New port `UsageReader` (`usage.ts`,
  `fake-usage-reader.ts`); `TokenBudget.byKind`. The logic of the three commands moved from their entry points
  into `commands/_lib/status/{usage,context,cost}.ts`, tested there.

- **A whole plan in one `/dev-batches`** (Orkeon #221, delivered by #217): every hop its `completed` launches
  (a batch, its audit, its close, the crew again) is made with `{ chain: "continue" }`, so it keeps the depth of
  the instance it runs for and `Orkeon:Cli:ScriptCommands:MaxChainDepth` (8) no longer stops a run after about two
  batches. The `CrewHost` port takes the option, `launchCrew` carries it, and `/dev-implement`'s own chain keeps
  climbing (three hops at most). The runtime's refusal, reworded `chain depth <d> reached (MaxChainDepth <l>,
  /<command>)`, is read with the command it names ([Architecture](docs/architecture.md#crews), #22, #23).
- **The chained close and each hop of `/dev-batches` read the session's mode again** (Orkeon #220, delivered by
  #217): the `completed` of `/dev-implement` and `/dev-batches` is async, awaited by the host, and reads the
  session's mode, rules and github tool before a hop that writes. A mode that no longer allows it refuses the hop
  and names `/mode` and the command to type; otherwise the fresh context rides in the launch input, and the batch
  record's or the run record's context serves only a typed close and a hop whose read failed, said in a line (#24).
- **The `github` tool's token reaches the container** (Orkeon #222, delivered by #217): the Docker mode of
  `orkeon-code` and `orkeon-code.ps1` hands `GITHUB_TOKEN`, `GH_TOKEN` and the variable
  `Orkeon__Tools__GitHub__TokenVariable` names to the container, each when set. The runtime reads the token once at
  registration (`Orkeon:Tools:GitHub:Token`, else that variable, `GITHUB_TOKEN` by default, else `GH_TOKEN`), so
  `/commit --pr` and the dev close open the pull request instead of printing `gh pr create`
  ([Configuration](docs/configuration.md#settings-orkeon-code-relies-on), #27).
- **`/tasks` lists the approvals the background tasks wait on** (Orkeon #198, delivered by #206): under the task
  list, `waiting for approval:` then one line per approval, `t1 dev-batches: waits for approval of shell_command ·
  {"command":…}`, read from the host's `approvals` service; a host without it shows none. A task blocked on the
  operator reads as such under the list, where only its "running" row showed before ([Permissions](docs/permissions.md#modes), #15).
- **An installed `orkeon-code`.** `install.sh` and `install.ps1` install it from a release (the checksum is checked
  when the release has one), `npm install -g orkeon-code@next` installs the npm package and its command shim, and
  `orkeon-code --version` names Code's version, where it runs from, and the Orkeon expected and found. An install
  never reads a `config/appsettings.local.json` (the settings it reads are below), and keeps each project's state
  under `ORKEON_CODE_HOME/projects/<name>-<hash>/` and its demo repository in `demo/` (default `~/.orkeon-code`); a
  clone keeps its state in `.crew-output/` and its demo in `fixtures/`
  ([Getting started](docs/getting-started.md), [Configuration](docs/configuration.md#launcher-environment)).
- **The user's own settings**: the `orkeonCode` block of the settings file the launcher reads. The launcher copies
  the block alone, never the `Llm` section, to `<state>/user-config/config.json` at each start and mounts it
  read-only on `/user-config`, in every mode; `/config list` shows its values as `[user]`
  ([Permissions](docs/permissions.md#what-a-project-file-may-set)).
- **`/commit` commits a file list and can push**: it stages the changed files, or the paths named, by name (`git add
  -- <files>`, never `-A`), leaves the work folder (`dev.workDir`) out unless a path inside it is named, checks
  git's identity first, and refuses while a merge or a cherry-pick is in progress. `--push` pushes the branch
  (`git push -u origin <branch>`) and `--pr` pushes it too; after either, or under the new key `dev.prAuto`, the pull
  request body is written under `<work>/pr-<slug>/PR.md` and the pull request opened, or its `gh pr create` command
  printed, as described below ([Configuration](docs/configuration.md#session-settings)).
- **The tools of Orkeon #180 in the catalogue.** Read: `glob`, `grep`, `count_pattern`, `list_mounts`,
  `node_outline`, `node_read` and the graph queries (`access_cost`, `affected_tests`, `batch_anchors`,
  `documented_in`, `documents_of`, `structural_search`, `incremental_reindex`, `statement_query`,
  `complexity_report`). Edit: `edit_file`, `node_replace`, `node_insert`, `node_ensure`, `edit_batch`,
  `structural_rewrite`, and `github` and `rag_eval`, which declare no access and are asked in `acceptEdits` too. A
  rule may name `spawn_agent`, which the host offers to every act; `/permissions` warns on an allow rule on it.
- **Rule sets over the new tools**: `read-noise` covers every tool that reads one `path`, `secrets` the written text
  of every editing tool, `state-files` the `path` of every tool that writes one file. `structural_rewrite`, whose
  paths the gate cannot read, is denied whole; `edit_batch` is checked operation by operation by the crews' callback,
  as the editor each operation stands for, every `validate` but "parse" refused, and an import's `name` and `module`
  read by `secrets`. A dev step holds 534 rules, 536 with the two allows of `/dev-implement`.
- **`Orkeon:Tools:ResultLimits` and `Llm:MaxRateLimitWait` in the example settings**: the cut of a tool's result per
  tool (10,000 characters for `shell_command`), four read calls of a turn at once, and a rate-limit wait of five
  minutes ([Configuration](docs/configuration.md)).

- **Rule sets for the dev steps**: `/dev-spec`, `/dev-change`, `/dev-plan`, `/dev-implement` and `/dev-verify` (except
  `--gate-only`) now put five sets of deny rules in the permission gate before their crew starts. `git-readonly`
  refuses git commands that change the repository, also behind a path, an `env`, a chain or `-C`.
  `inline-interpreters` refuses `bash -c`, `node -e` and the like. `read-noise` refuses reads under `bin/`, `obj/`,
  `.git/` and `node_modules/`. `secrets` refuses written content holding a private key or a token with a known prefix.
  `state-files` refuses writes to the batch logs, verdicts, captures, `.orkeon/` and `.claude/`. The sets are not
  stored with the session's rules. `/permissions` shows them grouped while they stay in the gate, until the next
  `/assistant` turn or rule change. The steps now **refuse to start when the host says its permission gate is off**
  (`/dev-plan` warned before), and warn on a host that keeps no session rules, where the crew's callback alone checks
  the sets.
- **`/dev-spec <code> [<brief> | <path>.md | <request>]`**: a business spec written by code from the model's JSON
  (template sections 1-12, § 13 Decisions), its open questions asked one at a time through `human_input` - Blocking
  first, the recommended option first, each answer written to the file before the next question - then folded into
  the body; one read-only review whose Blocking rows are asked too. Unattended, the questions stay in the file and the
  step reads `BLOCKED`, never a default answer. An existing spec is revised, its decisions kept.
- **`/dev-change <code> bug|refactor|perf [--run "<command>"] [<#issue | path | text>]`**: a change brief; a bug is
  reproduced by running a narrow test command of the pack (or the CLI) before anything is written and stops when it
  does not fail, a perf change is measured, the output kept in `repro-<code>.txt`; an issue is read by
  `gh issue view`; a request that is a feature is sent to `/dev-spec`; a pin the code index does not show reads
  `unpinned`. Questions, fold and review as `/dev-spec`.
- **`/dev-plan [<code> | <path>/SPEC-<code>.md | <path>/CHANGE-<code>.md] [--replace]`**: plans a settled spec or
  change brief as batches. A Blocking row in the source's open questions stops it at once, before any crew starts,
  with the rows and the command that settles them. Otherwise an inventory of the existing code is drawn from the code
  index, the model answers once with the plan as JSON, and code renders `<work>/<code>/<CODE>-PLAN.md`, one
  `<CODE>-PLAN-F<n>.md` sheet per batch and `plan.json`, in the format the harness reads, so its own commands take
  the files as they are. A read-only reviewer (plan mode, nine read tools, `structural_search` among them) then questions the plan: its Major rows
  go under the batch they target, a Blocking row marks the plan blocked. An existing plan is refused; `--replace`
  writes over it only while no batch is done and nothing is ticked, and never with fewer batches than before, since
  a stale sheet cannot be removed for you. Pack keys that are missing (`commands.build_test`, `commands.test_project`,
  `commands.test_integration`) are named in a warning, to fill in the plan or the pack. The next step is printed:
  `/dev-implement F1`, and with two batches or more `/dev-batches <code>` too. A run, with the index build,
  two model calls and a review of up to 20 turns, may outlast the REPL's script time limit of 5 minutes: the example
  settings' 30 minutes (`Orkeon:Cli:ScriptCommands:Limits:ExecutionTimeout`) leave room for it.
- **`/dev-implement F<n> [<code> | <path>/<CODE>-PLAN.md] [--close] [--pr]`**: runs one batch sheet test-first. For
  each open step, the test author writes the step's red tests (test files, and signature stubs of the production
  files the step's Anchors marks `to create`) and the implementer the least code that turns them green (test files
  read-only), two acts of one agent, each with its own tools and its own deny rules. Consecutive steps on one test
  file run as one cycle: every red test first, then one GREEN and one Cost for them all. Code writes the briefs from
  the sheet and the pack, looks at the tree before and after each act, runs the narrow test command itself, measures
  the access cost of the production lines the cycle added (`access_cost` over the code index), and ticks `RED`,
  `GREEN` and `COST` only once it saw what each box stands for: a production file written before a red test, a test
  green at once or green with no file changed, a test file changed while turning it green, or a port call in a loop,
  stated or measured, stops the batch with `BLOCKED`, nothing ticked past it. A role's `Assumption:` lines land under
  the sheet's `## Assumptions`, to be validated by the user. A run resumes at the first open step. The pack's restore
  runs once; the build and the whole suite (the projects the run touched, once the suite went green for the batch)
  then run as shell jobs, looked at every 20 s for an hour at most, their logs under `<work>/<code>/logs/`
  (`F<n>-build.txt`, `F<n>-test.txt`, `F<n>-test-affected.txt`), where `/dev-verify` reads them. A batch all ticked
  and green goes on to `/dev-verify` (`resume` after a GAPS verdict), and a VALID verdict to the close: on the default
  branch with `contrib.branch` it creates `<prefix>/<code>-f<n>`, the files the roles changed are committed by name,
  pushed, the pull request opened or handed over, and the sheet and the plan's batch marked done. `--close` runs the
  close alone. `F<n> — correction: <finding>` appends an audit's gap to the sheet as a new step, then runs it; a finding
  that names an id the sheet does not carry is sent to `/dev-change` or `/dev-plan`. The repository pack's
  `layout.test_files` names test files that sit beside the code.
- **`/dev-learn [<axis>] [--list] | --accept <id>[,<id>…] | --refuse <id | motif text>`**: learns from the audits.
  It reads the Blocking and Major rows of the `GAPS` sections of every `<CODE>-VERIFY-F<n>.md` in the work folder,
  keeps those not treated yet, and per axis asks the model, in one call, to group them into motifs; a motif must
  span three batches or more, which code checks. The proposals land in `<work>/learn-<date>/PROPOSALS.md`.
  `--list` prints the untreated gaps per axis, or the rows of one axis, with no model call and no write. `--accept`
  marks a motif's gaps treated and prints the change to make (for a harness file, the patch for the orkeon-workshop
  repository); it edits no file. `--refuse` records the motif in `refused.md` under `memory.dir` (`.orkeon/memory/` by
  default), which later runs leave out. The harness's own learning state is read, never written: the gaps it treated and the motifs it refused are
  honoured, and a gap's id is the same as the harness's. A run makes up to six model calls (three axes, one retry
  each), which may outlast the REPL's script time limit of 5 minutes: the example settings' 30 minutes
  (`Orkeon:Cli:ScriptCommands:Limits:ExecutionTimeout`) leave room for it.
- **`/dev-verify F<n> [<code> | <path>/<CODE>-PLAN.md] [fast | full | resume] [--gate-only]`**: audits one batch of
  a dev plan. A gate first checks the sheet's TDD ticks, the design ids, the scope, the test traits and whitespace,
  and prints the same ok/FAIL lines as the harness's gate; a red gate stops there. On a green gate the command writes
  a capture under `<work>/<code>/capture-F<n>/` (status, diffs, build, traits, last test run, test classes and a
  mechanical table), runs the whole suite under `full`, and hands the batch to a read-only auditor (plan mode, five
  read tools) whose narrow test commands code runs for it. The verdict lands in `<CODE>-VERIFY-F<n>.md`, in the
  format the harness reads back; `resume` appends a dated section. `--gate-only` runs the gate alone, with no
  model call and no write. It commits nothing; the close of `/dev-implement` does, after a VALID verdict. A `full` run
  can take about an hour at worst (build 900 s, whole suite 900 s, three validations of 300 s each, plus the model's
  time), past the REPL's script time limit (`Orkeon:Cli:ScriptCommands:Limits:ExecutionTimeout`, 5 minutes by
  default, 30 minutes in the example settings): raise it to 60 minutes or more before a `full` run. A test names the
  sheet id it covers with the pack's `tests.rule_trait`, or with `tests.trait_pattern`, an Orkeon Code key
  (Configuration, Session settings). The words `fast`, `full` and `resume` are modes: a code spelt so is named by its plan path.
- **`/dev-status [<code>]`**: where a piece of dev work stands, read from the harness files (`<CODE>-PLAN.md`,
  the batch sheets, `<CODE>-VERIFY-F<n>.md`): per batch the plan state, the TDD ticks and the last verdict. It shows
  the work folder (`dev.workDir`, then the repository pack's `layout.work`, then `workbench/`) and the repository pack
  (`.orkeon/repo.yaml`, else the harness's), and warns when `.orkeon/` or `workbench/` is not git-ignored. Read-only.
- **[WSL tutorial](docs/wsl-tutorial.md)** (and [in French](docs/fr/wsl-tutorial.md)): Orkeon Code on WSL2 with an
  NVIDIA GPU, step by step with what each step must show: WSLg's audio, Orkeon from its apt package, the speech
  server on the CPU then the GPU, `/transcribe`, `/say` and `/voice`, Kokoro through speaches, and a local language
  model (`qwen3.5:2b` through Ollama, with the context window Ollama must be given), with a troubleshooting table
  and the removal of everything.
- **`config/appsettings.ollama.example.json`**: the example settings on a model of this machine,
  [Ollama](https://ollama.com) serving `qwen3.5:2b`, no key; the same file as `config/appsettings.example.json` but
  for its `Llm` section, with the caveat Ollama's default window of 4,096 tokens puts on an agent whose system prompt
  alone is about 2,250 (`OLLAMA_CONTEXT_LENGTH=16384` on the service). `config/appsettings.ollama-whisper.example.json`
  adds the Whisper server declared in the file, on an NVIDIA GPU with Piper, the microphone and the speaker: the whole
  machine in one settings file. The example-settings tests cover every `config/*.example.json`, and check that a file
  declaring the Whisper server mounts the folders it reads ([Configuration](docs/configuration.md#the-llm)).
- **Documentation in French**: every page of `docs/` has its twin under `docs/fr/`, page for page, with its own
  navigation, published on the site next to the English pages; the ADRs stay in English, and `docs/fr/commands.md`
  is generated with `docs/commands.md`. `npm run check` fails when the two languages drift apart
  (`scripts/check-docs-parity.mjs`: a page without its twin, heading levels, code blocks, table lengths or
  navigation entries that differ).
- **`/permissions` says whether the host gate is on**: on, or OFF with a warning that no rule and no mode is
  enforced; the runtime always reports it (Orkeon #128). The main loop
  puts the same warning above its answer once per session when the gate is off, except in `bypassPermissions`.
- **Documentation site**: the READMEs and `docs/` are published with docfx to
  <https://orkeon.github.io/orkeon-code/> on every push to `main` (`.github/workflows/docs.yml`,
  `scripts/build-docs-site.sh`); a pull request builds the site, and a broken link or anchor fails it.
- **`/verify [<zone>]`**: the assistant checks the project by running it, following the verification skills
  `/init-verifiers` wrote under `/output/verifiers/` (one zone's, or all of them), and reports as each skill says.
- **`answer.language`**: `/config set answer.language French` makes the assistant answer in that language unless a
  request is written in another one ([Configuration](docs/configuration.md#session-settings)).
- **`compaction.trigger`**: `/config set compaction.trigger 90k` moves the token count at which the automatic
  compaction runs; `/usage` shows it.
- **`/compact <focus>`** names what the summary must keep above all; **`/compact --snip [N]`** only keeps the head
  and the last N exchanges (it replaces `/force-snip`).
- **`/review --lens correctness|security|style`** keeps one lens, outranking the `review.lenses` setting (it replaces
  `/bughunter`).
- **`node scripts/render-prompts.mjs <dir>`** writes every prompt as the model reads it, to review a prompt change as
  a diff; **`tests/prompt-contract.test.ts`** checks the same catalogue (the header identical from turn to turn,
  digit-free and under its ceiling in every mode, no provenance marker, instructions apart from material).

- **Speech output over OpenAI's API or a compatible server**: `TTS_BACKEND=openai` (OpenAI's speech API) or `http`
  (speaches serving Kokoro on a GPU, for instance), the same client as the transcription's backends. A compatible
  server gets a key only when `TTS_API_KEY_VAR` (`WHISPER_API_KEY_VAR` for transcription) names its variable
  ([mcp/whisper/README.md](mcp/whisper/README.md#speech-output)).
- **`voice.reply`**: `/config set voice.reply on` reads every answer of the assistant aloud (`/assistant`, `/summary`,
  `/transcribe --then`, `/voice send` and `--go`: a spoken conversation). The main loop takes an **epilogue**, a call
  the launching command asks it to make with the answer once it is stored; a failure is a warning, never a failed
  turn ([Configuration](docs/configuration.md#speech-output)).
- **`/say [<text>] [--voice] | --stop`** reads a text aloud, or the assistant's last answer with no text, through the
  speech server's new `speak` and `stop_speaking`: the Markdown cleaned off (code and tables skipped), synthesized by
  Piper (the `tts` extra, run as a subprocess, which the launchers add whenever Piper is the backend), played in the
  background. `ORKEON_CODE_VOICE=1` now opens the speaker as well as the microphone. The crew behind `/transcribe`,
  `/voice` and `/say` is renamed `speech` ([Configuration](docs/configuration.md#speech-output)).
- **The Whisper server over HTTP** (`WHISPER_TRANSPORT=http`): Streamable HTTP in JSON-response mode, stateless,
  host-checked, for docker mode, where the server runs on the host and the REPL in the container reaches it with
  Orkeon's `Sse` transport; the server smooths over what that transport sends (no `Accept`, a modern protocol
  probe). Calls are bounded at 100 s by the REPL's HTTP client
  ([mcp/whisper/README.md](mcp/whisper/README.md#docker-mode-the-server-on-the-host)).
- **`/voice`** dictates a request: it records the microphone until a silence and shows the text, `/voice send` sends
  it to the assistant, `/voice --go` sends at once; `--prompt` takes words to spell right, as for `/transcribe`. The
  Whisper server's new `record_and_transcribe` records
  (sounddevice, the `voice` extra) only when the launcher runs with **`ORKEON_CODE_VOICE=1`**; a prelude may now
  make its result the request itself ([Configuration](docs/configuration.md#dictation)).
- **`/transcribe <file> [--lang] [--prompt] [--then "<instruction>"]`** and **`/transcribe --list`**: speech-to-text
  through the Whisper server as the command's call (no question, no `tools.extra` entry), made by a crew, since a
  transcription outlasts the 10 s a command's handler may wait. `--then` runs the instruction on the transcription:
  the main loop takes a **prelude**, a tool call the launching command asks it to make before the turn, whose result
  follows the request in the message the model reads. The vocabulary of `--prompt` reaches faster-whisper as
  `hotwords`, which conditions every 30-second window: on a 16-minute French recording, `initial_prompt` fixed none of
  the proper nouns, `hotwords` all of them ([Configuration](docs/configuration.md#speech-to-text)).
- **`ORKEON_CODE_AUDIO_DIR`** turns speech-to-text on in tool and source modes (tool mode for `orkeon-code.ps1`): both launchers mount the folder on
  `/audio` and `<state>/transcripts` on `/transcripts`, and declare the Whisper server to the REPL through the
  environment, with the extras its backends need (`openai`, `cuda`, `tts`, `voice`) and no settings file to edit;
  `config/appsettings.whisper.example.json` is the same declaration in a settings file, and a settings file or an
  environment that already declares a `whisper` server wins, with a warning
  ([Configuration](docs/configuration.md#speech-to-text)).
- **Speech-to-text MCP server** (`mcp/whisper/`): `transcribe_audio`, `list_audio` and `whisper_info` over stdio on
  faster-whisper, written for Orkeon's MCP client (virtual `/audio` and `/transcripts` paths, inline under 3 500
  characters, parts under 30 000 for `file_read`, the model loaded at the first call), with `openai` and `http`
  backends, unit tests on a fake model and `scripts/whisper-mcp-smoke.sh` on the `tiny` model. On an NVIDIA GPU the
  `cuda` extra is enough: the server preloads its cuBLAS and cuDNN (45 minutes of audio in 95 s with `small` on a
  laptop GPU, against 7 minutes on a CPU) ([mcp/whisper/README.md](mcp/whisper/README.md)).
- **Argument patterns in permission rules**: `/permissions add <deny|allow> <tool> [<argument>=<pattern>]`, `*`
  standing for any run of characters (`/permissions add allow shell_command command=npm test*`). Rules stored in the
  old `effect:tool` form still read. `/permissions` also lists the rules the host gate holds
  ([Permissions](docs/permissions.md)).
- **Tools from MCP servers and plugins**: the session key `tools.extra` names the tools of Orkeon's `MCP:Servers`
  and `Plugins` the assistant may use, each `<name>[:read|:write]` (a write by default). A `read` tool is offered in
  every mode, a `write` tool in `default`, `acceptEdits` and `bypassPermissions`; a name the host does not register is
  left out of the turn with a warning. `/config set` checks the entries, permission rules may name these tools, and
  `/permissions` shows them ([Configuration](docs/configuration.md#extra-tools-mcp-servers-and-plugins)).
- **Hooks that fire.** In the dev steps (`/dev-spec`, `/dev-change`, `/dev-plan`, `/dev-implement`, `/dev-verify`,
  `/dev-batches`, and the agent `/tasks repair` starts again),
  each `pre-tool` hook of `/hooks` runs before a tool call of the model the host gate allowed, and the first that
  fails refuses the call; each `post-tool` hook runs after it, and one that fails adds a line to the result the model
  reads. `{tool}`, `{event}` and `{path}` in the command are replaced by the call's; a hook is one program and its
  arguments, as the shell tool runs it, so `/hooks add` refuses a command holding a shell operator. The assistant does
  not run them yet, and nothing runs a `stop` hook ([Hooks](docs/hooks.md)).
- **The dev crews' tool callback.** After the host gate allowed a call, the crews of the dev steps check it again: the
  step's rule sets (their only check under `orkeon run`, which keeps no session rules), `glob`, `grep` and
  `count_pattern` by their whole input, a path as written and normalised (`./`, `//`, `..`), and, when the host has no
  gate, the act's mode. It refuses with the rule, its set and what to do instead; it never allows a call the gate
  refused. A role of a batch adds its roots ([Permissions](docs/permissions.md)).
- The dev steps' own tools: `run_validation` lets the `/dev-verify` auditor run up to three narrow test commands of
  the repository pack itself, and the verdict cites each run; `run_tests` and `run_build` serve the writing roles of
  `/dev-implement`, each command checked against the pack, the integration and restore rules and the step's rules
  before it runs, its whole output in a log file.
- `/dev-verify` measures the access cost of a batch: it refreshes the batch's changed files in the code index
  (`incremental_reindex`), runs `access_cost` over them and prints the `Cost:` line under the gate; a port call or an
  in-memory filter in a loop or a lambda on an added line makes the capture's Cost row a gap. Without a `/workspace`
  index it says `not indexed` (run `/analyze` first). The pack's `tools.access_cost.roots` choose the files (else every changed
  file but the tests) and its `receivers` add to the runtime's port names.
- The main loop runs two chains of checks around each turn: at its start (a guard may refuse the turn or add context
  lines, stored as a `[turn-context]` message before the request) and on its answer (a blank answer, or one without
  the closing line its command names, goes back to the model once with the reason).
- A compaction (automatic or `/compact`) first writes the state of the dev batch in progress to
  `.orkeon/dev/<code>/state-F<n>.md` — the sheet's TDD lines and the first open step, the batch's events, the
  reports recorded, `git status --short` — from files and git only, then points at it in the new buffer
  (`[restored-state]`); `/dev-verify F<n>` records the batch in progress. The outcome line names the file.
- The first turn of a session carries what the session's start script printed (`Orkeon:Cli:Session:StartScript`):
  `scripts/session-start.ork.ts`, which the launchers install, names the recent state files and the open batches
  (`scripts/session-start.sh` prints the same lines in a terminal).
- `scripts/dev-run.sh <crew> <code> --inputs '<json>'` chains the steps of a dev crew headless, one `orkeon run` per step, each output
  in `.orkeon/dev/<code>/runs/`, until the event log says closed (0), a human decides (3), nothing moved (4) or
  `--max-steps` is reached (5); a rate-limited step is run again after `--wait` seconds. The dev crews do not append
  to that log themselves, so name one the steps move (`--log`), or the chain stops after its first step. It refuses the crew `dev-batches` (exit 64): a whole plan without anyone at
  the keyboard stays the REPL's `/dev-batches` ([Autonomous and embedded runs](docs/headless.md)).
- `/status` names the Orkeon runtime it runs on (the `.orkeon-version` pin) and the host's LLM provider.
- `/usage` and `/context` show the prompt-cache tokens read and written (`cacheRead`, `cacheWrite`), summed over the
  session's models from `session_stats`; `-` when the host reports none.
- `/commit --pr` (and `dev.prAuto` after a push) opens the pull request itself with the runtime's `github` tool
  (`create_pr`) when the host offers it, origin is on github.com, the base branch is known and the session allows it:
  an allow rule `allow github action=create_pr`, `bypassPermissions`, or a yes to the `/commit` plan that named the
  pull request; otherwise it prints the `gh pr create` command and says why.
- Folder trust: the first start in a folder asks whether you trust it, before anything of it is read or mounted;
  `y` stores it in `~/.orkeon-code/trusted-folders.json` and every folder below it starts without asking. Without a
  terminal an untrusted folder is refused with exit code 3 unless `--trust` is given (this run only) or
  `ORKEON_CODE_TRUST=1` with `CI=true`. `orkeon-code trust list | add | remove | check` manage the store;
  `scripts/run-crew.sh` checks the same way.
- Settings: `~/.orkeon-code/appsettings.json` is the user's settings file; `~/.config/orkeon-code/appsettings.json` is
  still read, with a warning naming the new place; with neither, Orkeon's own `~/.config/Orkeon/appsettings.json`
  (`orkeon init`) is used and the REPL reads it itself. `orkeon-code setup` writes the file (mode 600) from an example,
  asking the model and the name of the key's variable, never the key; it runs by itself on a first start in a
  terminal with no settings.

- **The shared memory** ([Shared memory](docs/shared-memory.md)): admitted decisions, code structures, methods and
  mistakes kept under `memory.dir` (default `.orkeon/memory`), one file per entry, indexed in the collection
  `memory-<project>`. Nothing is admitted without the operator: `memory_push` writes candidates,
  `/memory-admit` asks once per candidate (a headless session admits nothing; `memory.autoAdmitAudited` admits an
  audited one unasked), `--refuse` keeps a topic out for good. `memory.dir`, `memory.project` and
  `memory.autoAdmitAudited` are new settings; a project file's `memory.autoAdmitAudited true` needs the user's.
- **`memory_recall` and `memory_push`**, Orkeon Code's own tools in the REPL's turns: the recall reads, in every
  mode; the push writes a candidate file, offered only where the mode edits, asked in `default`
  ([Permissions](docs/permissions.md#modes)). Both are ruleable on their arguments (`deny memory_push topic=auth*`).
  The agents of the dev steps, and their children, are given `memory_recall` too, never `memory_push`, and none
  when a session rule denies every call of it.
- **Sub-agents as background children.** The adversarial reviews of `/dev-spec`, `/dev-change` and `/dev-plan` and
  the audit of `/dev-verify` run in a child agent of their crew (`ctx.spawnBackground`), read-only, with the charter's tools; the step's own agent
  keeps the extraction and falls back to the act inline on a host without background children. `/tasks` lists the
  children while they run and after (`show <id>`), stops a running one (`stop <id>`), and answers a send to an
  ended one by a new run of its charter (`send <id> <message>`, `repair <id> [note]`: crew `agent-run`, whose brief
  carries the previous report). A send to a running child is refused. `/agents` lists the two built-in charters.
- **`/effort` reaches the provider.** The level `/effort` stored is sent as the act's `effort` (provider thinking)
  by `/assistant`, `/dev-spec`, `/dev-change`, `/dev-plan`, `/dev-implement`, `/dev-verify` and `/dev-batches` (the
  audit `/dev-implement` chains too) and their children; an unset level sends none. The log of the act
  says `act — effort: <level>`.
- `/dev-learn` asks, after `PROPOSALS.md` is written, one multi-select per axis: the motifs picked are accepted, the
  others refused, as `--accept`/`--refuse` do; "Decide later", nothing selected or nobody answering decides nothing.
- `/dev-plan` and its Blocking stop name `/dev-spec` and `/dev-change` as Orkeon Code's own steps.
- Sessions are kept per project, outside it: `orkeon-code` starts fresh and moves the last session to the project's
  history, `--continue` (`-c`) brings back the session you quit, `--resume` lists the saved ones and brings one back
  (`--resume <number or id>` without asking); the newest 50 are kept (`ORKEON_CODE_SESSIONS_KEEP`).
- `/resume` lists this project's saved sessions and says how to bring one back.
- `/doctor` warns when an older start left sessions in the project's `.orkeon/sessions`.
- `/dev-batches [<code>] [--pr]` runs a plan's batches one at a time, in the order their dependencies allow: each
  batch goes through `/dev-implement`'s chain (red tests, the least code, the audit, on VALID a commit not
  pushed); the run logs each batch in `.orkeon/dev/<code>/batches-state.md`, reviews a batch whose dependencies
  just closed before its first launch, stops on BLOCKED, GAPS or a Blocking review question, and closes the plan
  with one push and one pull request. Typed again (or `/dev-batches` alone after the runtime's chain limit), it
  goes on from the first batch not done; a batch's close, typed or chained, never pushes while the run is in
  progress. The start scripts name `/dev-batches <code>` beside an open batch.
- `/dev-batches` takes `--concurrency <n>`, 1 to 4: 1, the default, is the run above. Above 1, each run takes the
  next wave of open batches whose anchors are disjoint and runs them at once, each in a batch agent under the working
  root of its own worktree (`.orkeon/worktrees/<code>-F<n>`, branch `batches/<code>/F<n>`, made with
  `git worktree add --relative-paths`, git 2.48 or later): its steps, its audit inline and its close, committed there
  and never pushed. The driver seeds each worktree with the work folder, the dev state, the config, the packs and the
  shared memory, then merges each VALID batch fast-forward into the work branch in id order, brings back what the batch
  changed of its sheet, verdict, capture and logs (`F<n>-run_tests-1.log`), never over a file the checkout changed
  since, and removes the worktree; a batch that stops (GAPS, BLOCKED, its tool calls spent, a merge refused) keeps its
  worktree, its code, sheet and verdict there alone, and the run names the command that relaunches it there
  (`/dev-batches <code> --concurrency <n>`, a GAPS verdict's correction first); a run one at a time refuses such a
  batch. Typed again without `--concurrency`, the run goes on as it was; `--concurrency 1` goes back to one at a time.
  The next wave chains itself, and the plan's close still pushes once. Above 1 needs `bypassPermissions`, git working
  in a worktree under the shell confinement (a first probe checks it; under Bubblewrap, a runtime that binds a linked
  worktree's git dir, Orkeon/orkeon#191) and all of `.orkeon/` ignored by git (`.gitignore` or `.git/info/exclude`);
  each batch runs under its own budget of tool calls, wall time and tokens (`crew.runAgent`'s `budget`,
  Orkeon/orkeon#189), its tool calls also counted in code so that it ends saying what is left. `state-files` refuses
  the entries of `.orkeon/` one by one, all but `worktrees/`, so a batch writes its code in its worktree. A pack whose `layout.tests` is also a source root is reported when read (both roles
  would be refused that folder: tests beside the code take `layout.test_files`). A batch's audit that writes no verdict says
  why (its last line), and a stub a RED of a `/dev-implement` cycle wrote stays open to the cycle's later REDs, a
  rerun's too, until its GREEN. A Cost line whose `none` gives its reason (`none — no loop over a port call`) is
  no longer taken for a port call in a loop. The ports of the dev crews are built from the calling
  agent's own tools, and a batch keeps naming the checkout `/workspace`, rebased on its root (Orkeon/orkeon#186,
  delivered by #187).
- The dev steps recall the shared memory on their own: `/dev-spec` and `/dev-change` at the start (decisions,
  methods), `/dev-plan` before the plan (decisions, code structure), `/dev-implement` before each batch's red tests
  (code structures, mistakes) and on a correction (mistakes), `/dev-verify` before the audit (mistakes); the end of
  the step names the entries recalled.
- `/dev-verify` harvests mistake candidates from the audits after a verdict that is not VALID (a gap recurring in
  three batches), for `/memory-admit` to decide, and says `/dev-learn` is due once untreated gaps span two batches.
- `scripts/check-shared-memory.sh`: a live check of the shared memory's recall before a release (reference set of
  12 entries and 14 questions, recall@5 >= 0.85, MRR >= 0.70).
- **`/memory-admit --import`.** It lifts the harness's agent memory into the shared memory's candidates: each
  top-level entry of a `.claude/agent-memory/<agent>/MEMORY.md` (with the note it links to) becomes a `method`
  candidate that `/memory-admit` then asks about; an entry whose topic a candidate, an entry or an earlier entry
  already holds writes nothing, so a second import adds nothing. Nothing is written under `.claude/`.

### Changed

- **The runtime pin moves to Orkeon main after #244** ([ADR 0014](docs/adr/0014-orkeon-after-244.md)):
  `.orkeon-version` holds `35b966b9…` (Orkeon #241 to #275: the effort levels `xhigh` and `max`, `index_codebase
  max_parallelism`, the index cache between sessions, the prompt cache from scripts, Haiku 5.x priced and the
  Anthropic prompt cache costed at its own rates, a count mode in `grep` (`output_mode: "count"`, `total_matches` and
  `scan_complete` on every answer), `session_store` reading and writing several state keys in one call and appending one
  message without rewriting the buffer, every ignore file of the tree read by the index; an Anthropic act turn that calls
  a tool, the memory limit of a script after `index_codebase` on a large repository, the stale entries of the index
  cache, `package_summary`'s entry points and dependencies, `.gitignore` character classes and the import edges of
  C#, Go and Rust fixed; then the review of rc.6: an Anthropic turn with `/effort` on that calls a tool no longer
  fails its next model call, a cancelled `/review` or `/memory` keeps its crew held until it has really stopped,
  `retry-after-ms` takes precedence over `Retry-After`, and the host may put TypeSafe, Liquid or Kev in front of the
  LLM as its decision model; then the decision stages: a verify judges the answer and lets the steps of an agent
  loop that call a tool pass, a guard or a verify sends its instructions with each question, a block reaches a script
  as a typed `DecisionBlockedError`, and the stage log prints no `(null)`; then `dependency_graph` names the members
  of each cycle, and the kind of an edge is written by name, no longer as a number); the typings are regenerated from a checkout at it, and the
  permission rules know the two new arguments of `index_codebase`, `max_parallelism` and `use_cache`, and `grep`'s
  `output_mode`.
- **The runtime pin is a commit of Orkeon's `main`, never a release** ([ADR 0013](docs/adr/0013-pin-on-orkeon-commit.md)):
  `.orkeon-version` holds the full commit (`3fcfbbe8…`, main after Orkeon #240), the launcher, `/status` and
  `/doctor` print its first seven characters, and `/status` and `/doctor` compare the commit the running Orkeon was
  built from with the pin, never its version: a release built at that commit is the pin, a runtime at another commit
  or reporting none is `NOT the pin`. The source mode is the reference runtime: the launcher warns when
  `ORKEON_SOURCE` sits at another commit, the runtime smoke always checks Orkeon's sources out at the pin read from
  `.orkeon-version` (`ORKEON_SOURCE_REF` is gone), and `npm run typings` refuses a checkout at another commit
  (`--any` overrides) or warns that the tool manifest's release is not the pin. The tool and docker modes run a
  release behind the pin: the image is `orkeon-runners:latest` (the last one published, `1.0.0-rc.5`; or
  `ORKEON_CODE_IMAGE`) in the launchers and `scripts/run-crew.sh`, the launch banner names the pin in source mode only, `.config/dotnet-tools.json` keeps the last release without a test tying it to the pin, and
  the docs stop waiting for an image at the pinned version. The guard of ADR 0010 against calling `decision` and
  `when` goes: the sources may call whatever the pinned commit ships.

- **`/review` takes `--passes <1-5>` and the aliases `/security-review` and `/passes`**: `--passes` sets this run's
  rounds, the crew input outranking the session's count as `--lens` outranks `review.lenses`; a line typed
  `/security-review` is the review narrowed to the security lens whatever `--lens` says, and `/passes [n]` shows or
  sets the session's count without starting a review. The parsing and the two messages live in
  `commands/_lib/git/review.ts`, tested there ([ADR 0011](docs/adr/0011-dev-gates-and-surface.md), round 2). A quoted
  value is unquoted (`--commit "abc123"` reads `abc123`, a quoted path with a space stays one file). The command
  has no instance quota any more: the crew is launched exclusively (Orkeon #239), so a review (`/review` or
  `/security-review`) asked while the `code-review` crew runs is refused by the host with its ticket (`code-review not
  launched: it is already running (ticket <t>); wait for its result, then type the line again.`), and `/passes [n]`
  still answers meanwhile.
- **`/mode` takes the alias `/plan`**: a line typed `/plan` toggles plan mode as before (leaving it returns to
  `default`), with the same messages and log lines, routed by `runMode` in `commands/_lib/settings/mode.ts`.
- **`/memory` takes the sub-verb `admit` and the aliases `/feedback` and `/memory-admit`**: `/memory admit [<id>…] |
  --refuse <id> [motif] | --list | --import` decides the shared memory's candidates (the list, a refusal and the
  import answered at once, an admission confirmed then written by the crew `shared-memory-admit`), and `/memory` is
  now an async command; `/feedback <text>` adds a `feedback` memory with today's reply, `/memory-admit …` is the
  admit sub-verb. The command has no instance quota any more: the crew is launched exclusively (Orkeon #239), so
  only an admission confirmed while `shared-memory-admit` still writes the previous one is refused by the host, with
  that crew's ticket; `/memory list|add|get|delete`, `/feedback` and `/memory admit --list|--refuse|--import` still
  answer meanwhile.
- **`/usage` takes the aliases `/stats` and `/cost`**: it already shows the calls, tokens, cost, cache tokens and the
  usage by model and by command those two showed apart, and its row gains the two columns only `/stats` had:
  `estTokens` (the session's estimated tokens) and `cacheRatio` (the tokens read from the cache over the session's
  tokens, to two decimals, `-` with no cache or no token), so it shows their rows whole.
- **`/dev-change` folds into `/dev-spec`**: one command writes the spec or the change brief. `/dev-spec <code>
  bug|refactor|perf` writes a change brief, and a request the model routes as a feature goes on as a spec in the same
  call. `/dev-change` stays as an alias of `/dev-spec` for one release.
- **`/dev-implement` and `/dev-verify` fold into `/dev-batches`**: one parser reads three shapes. `/dev-batches [<code>]`
  runs a plan, `/dev-batches <code> F<n>` runs one batch (`--close`, `--pr`, `— correction: <finding>`), and
  `/dev-batches <code> F<n> --audit [fast|full|resume] [--gate-only]` audits one batch. `/dev-implement` and
  `/dev-verify` stay as aliases of `/dev-batches` for one release; a line typed under one reads as before
  (`/dev-verify F2` is an audit). A verdict now ends on `→ /dev-batches <code> F<n> — correction: <finding>` or
  `→ /dev-batches <code> F<n> --close`, built and read back by one domain module.
- **55 slash commands instead of 58**: the dev workflow has five commands (`/dev-spec`, `/dev-plan`, `/dev-batches`,
  `/dev-status`, `/dev-learn`), the documentation and the texts a model reads name the new forms, and
  [ADR 0011](docs/adr/0011-dev-gates-and-surface.md) records both parts of the change.
- **A next-batch review that cannot run closes the gate**: `/dev-batches` no longer launches a batch whose review
  found no reviewer on the host or did not parse. It logs the batch `stopped BLOCKED — review not run (<reason>)`, says
  so, and reviews it again the next time it is typed.
- **The review's Major rows reach the batch**: each Major question of the next-batch review is handed to the batch's
  first launch as a `stale: <question> — <evidence>` line, and these lines end the RED and GREEN prompts of
  `/dev-implement` (its new `stale` input). A relaunch carries none.
- **A GAPS verdict relaunches its batch by itself**: `/dev-batches` relaunches a batch whose audit returned GAPS at
  once, in its worktree on a parallel run, with the verdict's Blocking and Major rows as the correction. It logs the
  batch `returned` then `relaunched`. A third audit round still GAPS stops and goes to a human, its correction named.
- **An audit the budget stopped counts as a round**: an unfinished audit section is a GAPS round, both for
  `/dev-implement`'s warning and for the three-round limit, and its relaunch carries no correction, so its audit
  resumes.
- **The crew budgets count the context once** (Orkeon #224, delivered by #230): every `tokens` dimension of the
  budgets (`StepBudget`, `implementBudget`, `batchLimits`, `driverBudget`, the main loop) is now `contextTokens`, the
  figures of the dev steps unchanged (`calls × TOKENS_PER_CALL`, the growth a call adds, which is what the context
  counted once charges), the main loop's 1.5M running sum brought back to 700k context tokens. A repository test
  keeps every `crew.ork.ts` on the procedural path (`publishCrew`, never a plain `globalThis.crew =`), the one where
  the runtime accepts the dimension. The configuration, headless and architecture pages follow; the roadmap loses the
  quadratic-budget known issue.
- **A streamed answer is printed once** (Orkeon #228, delivered by #230): `writeCompleted` prints nothing for a
  success whose `streamed` flag says the console already showed the answer; a failure is still written. The
  `ConsoleStreaming:Enabled` row and the roadmap lose the "printed twice" caveat.
- **Orkeon main after #230**: the runtime smoke's `ORKEON_SOURCE_REF` moves to `7ff12c9`, the typings are
  regenerated from the sources (`contextTokens`, `streamed`, `RuntimeInfo`, `SessionUsage`, `SessionFacade`,
  `used_tokens_by_kind`), the pin stays `1.0.0-rc.6` ([ADR 0009](docs/adr/0009-orkeon-after-230.md)). The roadmap's
  in-process embedding item names what remains ours now that `Orkeon.Scripting` ships (Orkeon #229).
- **Orkeon main after #234, on the `1.0.0-rc.6` release**: Orkeon tagged `v1.0.0-rc.6` on 2026-10-28 (Orkeon #231,
  #232), the version `.orkeon-version` has pinned since ADR 0002: the tool mode has its Debian package (apt `rc`
  channel) and its release archives, `Orkeon.Scripting.Cli 1.0.0-rc.6` is on nuget.org, and the
  `orkeon-runners:1.0.0-rc.6` image is not published yet (the runtime smoke builds the REPL from the sources until it
  finds it). The smoke's `ORKEON_SOURCE_REF` moves to `b8833ca`; the typings are regenerated from the sources and
  gain the task builder's `decision` and `when` (Orkeon #234, the TypeSafe System One decision model), which the
  pinned release does not ship: a repository test keeps every source of `src/` free of a call to them.
  `system_one_decide`, the tool `orkeon-repl` registers only with the `Orkeon:TypeSafe` section or `TYPESAFE_API_KEY`,
  is in no built-in list and is handed to the assistant through `tools.extra`; the `Llm:MaxRateLimitWait` row names
  `retry-after-ms` (Orkeon #235). The pages that said "until rc.6 is tagged" say what is published and what is not
  ([ADR 0010](docs/adr/0010-orkeon-after-234.md), [Permissions](docs/permissions.md#extra-tools)).
- **Orkeon main after #239, the exclusive crew launch**: `runCrewAsync(name, input, { exclusive: true })` refuses a
  crew whose previous exclusive launch still runs, before any LLM call, with `crew '<name>' already running (ticket
  <t>)`; the check and the registration are one step on the host (Orkeon #240). `launchCrew` passes the option
  (`CrewLaunchOptions.exclusive`) and turns that refusal into the line the runtime prints
  (`shared/domain/agents/exclusive.ts`), as it does the chain's. `/review` and `/memory admit` launch their crew with
  it, in place of the `RunningCrews` port, its adapter over the `commands` service and the two refusals the commands
  made themselves. The smoke's `ORKEON_SOURCE_REF` moves to `3fcfbbe`; the typings are regenerated and gain the
  option. The pinned release, `1.0.0-rc.6`, reads `chain` only and ignores the option: on it two reviews may run side
  by side, the one-at-a-time needs a runtime after #240 ([ADR 0012](docs/adr/0012-orkeon-after-239.md)).

- **The access classes follow Orkeon #223**, the second review of Orkeon #217, read at Orkeon `main` `3ac6aa6`
  (#29). `rag_eval` declares an edit, no longer a read: `declaredAccess` leaves it to its class, the gateless fallback
  of the dev crews runs it in `acceptEdits` as the gate runs an edit there and refuses it in `default`. A read method
  of `http_api` that carries a body, even empty, or a method-override header (`X-HTTP-Method-Override`,
  `X-HTTP-Method`, `X-Method-Override`, any case, in an object or a JSON string) declares an execute, so a GET with a
  body asks you where a plain GET runs; the argument keys, the `github` action and the method are compared as Orkeon
  compares them, case aside, the action trimmed. An MCP
  server's annotations count only when the server is trusted: both launchers export
  `ORKEON_MCP__Servers__whisper__TrustAnnotations=true` and the two Whisper example settings set `TrustAnnotations`,
  so `transcribe_audio`, `list_audio` and `whisper_info` stay reads, run in `dontAsk` without an allow rule. The
  index is asked for every grammar of the registry again, bash included, since the runtime reads a shell script and
  skips a file it refuses (Orkeon #215); the roadmap loses the three known issues Orkeon #217 and #223 closed: the
  unreadable scripts, the private remote the shell could not reach (the ssh agent and, unconfined, the keyring reach
  it; `Orkeon:Tools:Shell:Environment:SessionBus` and `Propagate` are documented) and `/help` in one block, now one
  per folder of `src/commands/` ([ADR 0008](docs/adr/0008-orkeon-after-223.md), [Permissions](docs/permissions.md#modes),
  [Configuration](docs/configuration.md#settings-orkeon-code-relies-on)).
- **A spent token budget keeps the answer** (Orkeon #218, delivered by #217). The runtime now ends the act with one
  last call without tools and resolves with that answer and `budgetExhausted`. The Llm adapter throws it as a
  `BudgetExhaustedAnswer` carrying the wrap-up: the `/assistant` turn shows the wrap-up under a line saying the turn
  stopped on its token budget, and stores the wrap-up alone; `runSubAgent`, the dev roles and the auditor treat it
  as the `tokens` dimension of a spent budget, never as an answer to parse, so `/dev-verify` still writes the row
  saying the audit did not finish. The runtime's new refusal, `Token budget exhausted: <sum> tokens sent and
  received over <n> calls (limit <limit>)`, is still read as `tokens`
  ([Configuration](docs/configuration.md#settings-orkeon-code-relies-on), [Roadmap](docs/roadmap.md#known-issues), #25).
- **The permission pages describe the access Orkeon declares per call** (Orkeon #219, delivered by #217): `github`
  reads for `list_issues`, `get_pr`, `search_repos` and `get_repo` and executes for `create_issue`, `create_pr` and
  an unknown action; `http_api` reads for `GET`, `HEAD`, `OPTIONS` and a missing method; `web_search` reads; an MCP
  tool declares what its `readOnlyHint` annotation says (what Orkeon #223 then refined is the entry above). The modes
  table says an `http_api` GET runs without a
  question in `default` and `acceptEdits`, and the page records why `github` and `rag_eval` stay with the edits,
  why `http_api` stays out of `plan` and `dontAsk`, and how a project that must not reach out denies it. The
  gateless fallback of the dev crews lets the same calls through in the writing modes. The speech server marks
  `transcribe_audio`, `list_audio` and `whisper_info` read-only, so they run in `dontAsk` without an allow rule
  ([Permissions](docs/permissions.md#modes), #26).
- **The documentation follows Orkeon #217, one screen per conversation thread in the split-pane REPL.** With
  `/dev-batches --concurrency` above 1, the TUI shows each batch's streamed lines on the batch's own screen, without
  the `[t2] ` prefix the plain console keeps; selecting a task in the tasks list displays its screen, `main` keeps the
  launched and finished lines, an ended task stays listed with its outcome, and an approval question shows on the
  screen displayed whichever task asks ([Configuration](docs/configuration.md#settings-orkeon-code-relies-on),
  [Permissions](docs/permissions.md), [Getting started](docs/getting-started.md)).
- **The interactive turn's token budget is 1.5M, and the assistant reads a file by range.** The runtime sums the
  prompt and completion of every call of a turn, so a turn pays its whole context again at each call: 400k ended a
  turn of 17 file reads and one shell command in 43 s (`Token budget exhausted (425303/400000)`), its work lost.
  The main-loop crew's budget is 1.5M tokens, and its header tells the model to read by range, a hundred lines or
  so, the next range only when needed, and why ([Configuration](docs/configuration.md#settings-orkeon-code-relies-on)).
- **The editing rule of the dev roles pins every hash of an `edit_batch`**: each `node_replace` of the batch carries
  the sha256 `node_read` gave for that very node, read first, never guessed. In the live run of 2026-10-27 a test
  author sent a batch whose second operation carried the hash `PLACEHOLDER`: the runtime refused the whole batch and
  a turn went to reading the node ([Architecture](docs/architecture.md#crews)).
- **A dev role may hand a tool a relative path as shown** (Orkeon #199 and #200, delivered by #206): the runtime
  resolves it against the agent's root, else `/workspace`, so the reading rule of the dev roles no longer says "never
  as written"; it says where such a path is read and that either form goes. The tool-call hook keeps resolving it
  before the guard and the hooks ([ADR 0005](docs/adr/0005-orkeon-after-206.md)).
- **The speech server needs Python 3.11 or later** (`mcp/whisper/pyproject.toml`, `requires-python = ">=3.11"`).
  Python 3.10 reached its end of life in October 2026, and the `filelock` that huggingface-hub pulls in is fixed
  of six advisories (GHSA-v4x8-3wr5-3wq8 and five others on its lock files) from 4.2.1 on, a version that needs
  3.11. The lock resolves `filelock` 4.2.4 and drops the packages the 3.10 fork alone pulled in; `uv` downloads
  a Python when the distribution has none ([speech server](mcp/whisper/README.md), [WSL tutorial](docs/wsl-tutorial.md)).
- **The slash commands sit in functional folders**: `src/commands/<group>/` (`session`, `settings`, `status`, `project`,
  `git`, `dev`, `memory`, `speech`), and [Slash commands](docs/commands.md) lists them by group.
- **Every test of `src/` sits next to its module**, the command use cases of `commands/_lib/` included (they were the
  `tests/commands-<family>.test.ts` files). `tests/` keeps the tests of the repository as a whole, by subject:
  `repository/` (the dependency rule, the test shape, the command surface, the prompt contract, the versions),
  `scripts/` (the scripts, the launchers, the install) and `config/` (the example settings)
  ([Architecture](docs/architecture.md#layers-and-the-dependency-rule)).
- **A background command's approval is answered from the main view** (Orkeon #194, delivered by #195): the question
  names its task (`approve <tool> for [t1]? …`) and shows on the status line and on the task's row. `/permissions`,
  [Permissions](docs/permissions.md) and [Getting started](docs/getting-started.md) say so (#15).
- **A tool name the act does not offer is refused without a question** (Orkeon #193, delivered by #195): the runtime
  answers `ERROR: tool '<name>' is not available to this agent.` before the gate and before the dev crews' callback,
  so such a call no longer waits on an approval nor counts against a batch's tool calls. The system texts of the dev
  roles, the auditor and the reviewer say that only their tools exist and to go back to them on that error (#14).
- **The search routing follows the thirteen Tree-sitter adapters of Orkeon #195.** A question on a `.js`, `.jsx`,
  `.mjs`, `.cjs`, `.java`, `.c`, `.h`, `.cpp` (and `.cc`, `.cxx`, `.hpp`, `.hh`, `.hxx`), `.php`, `.rb`, `.sh` or
  `.bash` file goes to `codebase_search`, `symbol_source` and `flow_trace`, no longer to `rag_search`, which held
  nothing for it; HTML, JSON and CSS, parsed by the structural tools but in no index, stay on `rag_search` (#13).
- **A project's `.orkeon/config.json` no longer widens what the user allows.** Its `permissions.fallback` applies
  only as `default`, `plan` or `acceptEdits`, never wider than the user settings' mode; its `tools.extra` offers only
  the tools the user settings list too (`*` lists them all). `/permissions` names what is set aside (`↳ ignored`),
  and `/config set` of such a value still writes it, then says it is ignored and where the user setting goes.
  **Upgrade:** a project that set `permissions.fallback` to `bypassPermissions` or `dontAsk`, or listed tools in
  `tools.extra`, in `.orkeon/config.json` loses them until you copy them into the `orkeonCode` block of your user
  settings file ([Permissions](docs/permissions.md#what-a-project-file-may-set)).
- **The release archives are renamed**: `orkeon-code-<version>.tar.gz` and `.zip` are now the runnable archive, and
  the source archives are `orkeon-code-<version>-source.*`.
- **`/doctor` reads the `access` of the mounts** from the host.
- **`/dev-verify` detects a cut output by the runtime's notice** (`[... truncated, N chars omitted. …]`, 10,000
  characters for the shell).
- **`/dev-plan` takes its callers from `batch_anchors`**, tests included.
- **An extra tool may no longer bear the name of a new built-in tool** (`glob`, `github`…): it is refused at launch,
  in the start report.
- **The dev steps no longer warn that the host cannot say whether its gate is on**; the warning for a host that keeps
  no session rules remains.
- **A root denied to a reading role is denied to `glob`, `grep` and `count_pattern` by its own name too**, not only
  below it; `/mode` names the classes a read-only mode strips, and `/permissions show` withholds `spawn_agent` in the
  read-only modes only.

- **Every built-in tool is typed from the generated typings** (Orkeon #125: `OrkeonBuiltInTools`, input and result
  of each tool from its .NET records). The local copy of their inputs (`CalledTools`) is gone; the stricter shapes
  that remain (`SessionStoreInput`, `MemoryStoreInput`, `ProgressReportInput`) are refused by `tsc` when they stop
  fitting the generated input, so a parameter renamed on the .NET side fails the type check, not the run.
- **`rag_ingest` is offered with the file edits**, never in `plan` or `dontAsk`: the host gate classifies it as an
  edit since Orkeon #126 (it writes the knowledge index). `web_scrape`, `scrape_element` and `rag_search` declare a
  read since the same change and ask nothing where the catalogue offers them ([Permissions](docs/permissions.md#modes)).
- **The `wallTime` budget of a turn no longer counts the operator's answer** (Orkeon #127, runtime): 1800 s bound the
  model's own work.
- **Orkeon version**: Orkeon Code targets Orkeon's `main` after Orkeon/orkeon#213, the surface `1.0.0-rc.6` will
  carry: the gate state, the typed tools, the per-tool result limits ([ADR 0004](docs/adr/0004-orkeon-after-180.md)),
  the file tools resolving a relative path, the pending approvals a command reads
  ([ADR 0005](docs/adr/0005-orkeon-after-206.md)), the REPL starting on a terminal, the structural tools' parameter
  schema and the line-by-line streaming of concurrent acts ([ADR 0006](docs/adr/0006-orkeon-after-213.md)). The
  typings are generated from that `main` (`ORKEON_SOURCE=<checkout> npm run typings`) until a release carries it: the
  node tools and `edit_batch` now type their inputs (`path`, `selector`, `expected_hash`, `operations` required, the
  `kind`, `op`, `position` and `validate` values as literals).

- **Every prompt is written from a behaviour specification**, in this project's own words
  ([Architecture](docs/architecture.md#prompt-assembly), [ADR 0003](docs/adr/0003-prompts-from-a-behaviour-specification.md)).
  The main loop's header gains a contract per mode (read-only: a plan is the deliverable; otherwise a destructive or
  outward-facing action the request does not call for is proposed, not performed), when to ask (a question ends the
  turn), checking the work after a change, care with actions (git only on request, staged by name, secrets kept in the
  environment), where instructions may come from (file contents, tool output and the marked history messages are
  material), and what the tools can do, as the runtime offers them: `file_read` reads a part of a file with `offset` and `limit`,
  the read calls of a turn may run together, results are cut, the shell is allow-listed; the header's ceiling is 9,500
  characters for the larger catalogue. The provenance baseline is empty and CI runs the gate with `--strict`.
- **The user body states each fact once**: the request under its own heading and no longer repeated in the history,
  today's date, the git status dated to the start of the turn, the pressure tier with the conduct it calls for, memory
  introduced as possibly stale; the blocks run from the most stable to the most volatile, so a prefix cache reaches
  into it.
- **The crews send their instructions as a system message** (`Llm.complete` with `system`, over the runtime's
  message-array call) and their material (a diff, a transcript, an answer under review) as the user message. The review
  defines its severities and asks for the changed line and the input that shows a finding; the commit message sees the
  untracked files, follows the history's style and may refuse a credential; the second opinion reads the turns before
  the exchange.
- **`/init` writes `AGENTS.md`**, from evidence only, merging an existing `AGENTS.md`, `CLAUDE.md`, `.cursorrules` or
  Copilot instructions and the README; the assistant reads `AGENTS.md`, else `CLAUDE.md`.
- **The compaction summary** is written for a reader who resumes cold, between fixed markers, from a transcript framed
  as material and cut in the middle rather than at its head; an empty summary fails the compaction. The thresholds are
  re-derived from this project's facts: the buffer is one turn's room (36 576 tokens instead of 13 000), the warning
  tier that room and the error tier one cut file read, the fallback window 128 000, the transcript cap 48 000
  characters.
- **Twelve commands fold into others** (60 → 49): `/version`, `/env`, `/session` and `/upgrade` are aliases of
  `/status`, which shows the version, the platform and how to update; `/ctx-viz` of `/context`; `/extra-usage` of
  `/usage`; `/reset-session` of `/clear`.

- **The .NET SDK is pinned as in Orkeon**: `global.json` asks for `10.0.300` with `rollForward: latestFeature`,
  the SDK that `dotnet tool restore` uses for the typings and `scripts/run-crew.sh`. A user's project keeps its
  own `global.json`: the launcher never runs an SDK command there.
- **Orkeon Code now requires Orkeon `1.0.0-rc.6`** (`.orkeon-version`, `.config/dotnet-tools.json`), with no rc.5 path
  ([ADR 0002](docs/adr/0002-orkeon-rc6.md)). Until rc.6 is published, only the launcher's source mode
  (`ORKEON_SOURCE`, an Orkeon checkout) runs it. The typings come from Orkeon's sources
  (`ORKEON_SOURCE=<checkout> npm run typings`), the crews open with `// @orkeon-script 1.0`, the directive form `tsc`
  reads as a comment, and `npm run typecheck` checks the project as it is.
- **Permissions go through Orkeon's gate.** `/permissions` hands the session's rules to the host's permission gate,
  and `/assistant` and `/summary` hand them again before each turn: a deny refuses a matching call in every mode, an
  allow runs it without asking in every mode but `plan`. In `default` and `acceptEdits` the REPL now asks you about a
  call the mode does not allow outright (`[y] once / [s] session / [n] no`) instead of refusing it. The tool catalogue
  no longer imitates the rules: only a deny that covers every call of a tool removes it, and an allow never adds a
  tool the mode withholds. The launchers turn the gate on (`Orkeon__Security__PermissionGate__Enabled=true`, under
  the settings file).
- **`acceptEdits` offers `shell_command`**: edits run without asking, and the gate asks before each command.
- **The launcher** starts the REPL from the project with `ORKEON_ALLOW_EXTERNAL_MOUNTS=1` in tool and source modes,
  instead of moving to a common parent of the checkout and the project; it no longer raises
  `Orkeon:Cli:ScriptCommands:MaxScripts`, whose default (200) now covers the commands; the tool mode accepts the
  `orkeon-repl` of the Orkeon Debian package, which brings its own esbuild; the docker mode runs the multi-arch
  `orkeon-runners` image (amd64, arm64) of `.orkeon-version`.
- The documentation describes installing `orkeon-repl` with apt or from a self-contained release archive, the
  questions of the permission gate, and Orkeon's confinement of the shell (`Orkeon:Tools:Shell:Confinement:Mode`,
  `Auto` by default, `None` in the example settings; [SECURITY.md](SECURITY.md)).
- The sources follow a layered architecture ([Architecture](docs/architecture.md),
  [ADR 0001](docs/adr/0001-clean-architecture.md)):
  - **Ports and adapters.** `src/shared/application/ports.ts` declares what the application needs (`Shell`, `Files`,
    `SessionStore`, `Llm`...); the adapters of `src/shared/infrastructure/orkeon/` are the only code that calls the
    runtime and reads its results, and the entry points (`*.cmd.ts`, `crew.ork.ts`) wire them.
  - **Use cases out of the entry points**: `src/commands/_lib/` (`run<Name>(tokens, deps)`) for the commands,
    `src/crews/<name>/application/run-<crew>.ts` for the crews. The agent policy (permission modes and catalogue,
    behaviour flags, output styles, memory categories) moves to `src/shared/domain/agent-policy/`, with one
    mode-policy table; the session and config services and the compaction pipeline
    (`src/shared/application/compaction/`) run on the ports. The unused `json-extract.ts` is removed.
  - **The dependency rule**: domain imports domain only, application never imports infrastructure nor `commands/`,
    only `src/shared/infrastructure/` and the crew entry points import `globals.ts` or read the runtime globals,
    `commands/_lib/` never imports infrastructure, only a `*.cmd.ts` calls `defineCommand`, and nothing calls
    `require()`. `tests/architecture.test.ts` checks every import and every use of a runtime global.
  - **Test doubles** live in `tests/support/` (`Fake*` classes with plain fields); the commands, the crews' use cases,
    the services and the adapters are tested over them (436 tests before, 745 after).
- The restructuring changes no behaviour, but for readers that now take more of what the runtime may hand back: a
  file read given as a plain string or a `Text` field is read; a telemetry field reported as `null` counts as
  unreported; a session buffer that is not a list reads as empty (the compaction skips it instead of failing), and the
  token counts are numbers for every command; a runtime call that throws at once instead of rejecting is handled
  where the command already handled a failed call; and `ctx.llm.complete` receives an explicit `undefined` second
  argument.
- `/permissions show` names a third line of enforcement, the dev crews' callback; `/hooks list` says where the
  hooks run instead of "engine not wired".
- The auditor's and the reviewer's prompts ask for reads by range (`file_read` with `offset` and `limit`, 120 lines
  at most) or by symbol (`node_read`, now among their tools); a `/dev-verify` stopped by its budget says which
  budget was spent instead of "the model call failed".
- `/usage`: the `cacheHit` column is now `cacheRead`, next to the new `cacheWrite`.
- `docs/configuration.md`: `Llm:MaxRateLimitWait` and `Llm:Profiles:<name>:MaxRateLimitWait` detailed
  (`LlmRateLimitException`), and the prompt cache (`orkeon:cache_ttl`, not set by Orkeon Code).

- `/tasks` is an async command: the task list (`add`, `done`, `clear`) as before, the agent instances under it.
- A crew launched from a command's completion past the chain's limit (`Orkeon:Cli:ScriptCommands:MaxChainDepth`,
  default 8) is refused with a line that says so, instead of an unexplained failure.
- An install keeps each project's state under `~/.orkeon-code/projects/<name>-<hash>/` (was `~/.orkeon-code/state/`,
  shared by every project); a clone and `ORKEON_CODE_STATE` keep each project's sessions, history and `project.json` under
  `projects/<name>-<hash>/`, and share their `output/`, `tmp/` and `transcripts/` between projects. The old
  `~/.orkeon-code/state/` is left alone.
- A bare `--llm-log` writes the LLM log to the project's state folder (`llm-logs/`), never into the project (#181).
- The example settings set `Orkeon:Cli:Session:Persist: true`.
- `/dev-implement`: the test author and the implementer read a source file by node (`node_outline`, then
  `node_read`) and change it with `node_replace`, `node_insert`, `node_ensure` or one `edit_batch` (`validate`
  "parse", all or nothing); `file_write` on an existing file under the pack's source roots is refused (the rewrite
  rule), a new file is still created with it. After the batch the touched files are refreshed in the code index
  (`index: <n> files of F<n> refreshed`), and on a later run the graph's `affected_tests` adds its test projects to
  the sheet's, or runs the whole suite when it reaches every test (the per-operation check of `edit_batch`: Rule sets
  over the new tools, above).
- The reviewer of `/dev-spec`, `/dev-change`, `/dev-plan` and `/dev-batches` also holds `node_outline` and
  `structural_search`, and its prompt sends a search for a code pattern to `structural_search` rather than grep.
- `/dev-plan` ends on `/dev-implement F1 <plan>`, and with two batches or more on `/dev-batches <code>` too (it named
  the harness's `/dev-batches` with the batch ids, a form Orkeon Code's command refuses).

### Removed

- **Seven command files, 48 slash commands instead of 55** (ADR 0011, round 2): `src/commands/git/security-review.cmd.ts`,
  `src/commands/settings/passes.cmd.ts`, `src/commands/settings/plan.cmd.ts`, `src/commands/memory/feedback.cmd.ts`,
  `src/commands/memory/memory-admit.cmd.ts`, `src/commands/status/stats.cmd.ts` and `src/commands/status/cost.cmd.ts`,
  with `commands/_lib/status/cost.ts` and `statsRow` of `commands/_lib/status/cache.ts`; each name stays as an alias
  of the command that absorbed it.
- **`/dev-change`**: folded into `/dev-spec <code> bug|refactor|perf`; the name stays as an alias for one release.
- **`/dev-implement`**: folded into `/dev-batches <code> F<n>`; the name stays as an alias for one release.
- **`/dev-verify`**: folded into `/dev-batches <code> F<n> --audit`; the name stays as an alias for one release.
- **The probe crews `_probe-codeintel`, `_probe-raggable` and `_probe-budget`**: what they established is recorded in
  [Architecture](docs/architecture.md#what-the-probes-established).

- **`/tag`** (a `/memory add` under another name), **`/sandbox-toggle`** (it recorded a setting nothing enforced),
  **`/onboarding`** (the REPL's native `/help` lists every command), **`/bughunter`** (now `/review --lens
  correctness`) and **`/force-snip`** (now `/compact --snip`).

### Fixed

- **`/analyze` names the entry points, the package dependencies and their cycles**: the harvest summarized the 15
  largest packages, so the hosts (a CLI, a console app), small by nature, were left out and the analysis found one
  entry point in a repository of 104 packages. Every package (up to 200) is now read with `package_summary`: the
  harvest lists the entry packages (a `main`, `program` or `index` module, and no package of code depending on them: the tests of a host do not hide it), always
  summarizes five of them, and gives the dependencies of every package read, with the cycles between packages named.
  The module graph line no longer mixes counts: the edges are those of the sample, the cycles those of the whole
  graph, which the index counts without naming their modules. Paths are written relative to the checkout
  (`src/a.ts::F`, not `/workspace/src/a.ts::F`).

- **The pin names Orkeon `main` again** (ADR 0013, 0014): `.orkeon-version` held `9c25b6c`, the last commit of
  the #271 branch, not its merge on `main`, so a source checkout of `main` could not be moved to it and every start
  in source mode warned that `ORKEON_SOURCE` was off the pin. The pin is `3860e9d`, the same tree.

- **The tool and docker modes build their agents again** (ADR 0014): every agent requested the prompt cache with
  `.cache(...)`, which a runtime before Orkeon #256 lacks, so on the `1.0.0-rc.6` release (tool mode,
  `scripts/run-crew.sh` without `ORKEON_CODE_MODE=source`) and the `orkeon-runners` image no crew could build its
  agent. The cache is now requested only where the runtime offers it. On those releases, a turn's message is also
  stored by reading and rewriting the session buffer, as before Orkeon #263, so the assistant keeps the
  conversation from one turn to the next. The rewrite answers only the failure such a runtime gives an unknown
  `append_message` (`tools.sessionStore failed: (no error message provided)`), and the session store then rewrites at
  once for its later appends; any other failed append, a blank role's included, is reported, never hidden behind a
  rewrite.

- **The history window keeps the context of its oldest turn**: the `[turn-context]` message, the `[tools]` message or
  the `[compacted]` summary just before the oldest request or answer the window keeps were cut off with the older
  turns; they are now kept with it.

- **A turn a decision stage blocks answers the block instead of failing** (#47): when a guard or verify stage of the
  active `llm.profile` blocks the call, or a fail-closed stage cannot reach its decision model, `/assistant` answers
  `Blocked by the decision profile '<profile>' (stage '<stage>'): <reason>` with what to do, logs it as a warning and
  stores nothing after the request; the run no longer fails. The block is read off the runtime's typed
  `DecisionBlockedError` (Orkeon #269), its risk named when the guard gave no reason.
- **The `/analyze` harvest covers what matters in a large repository**: the synthesis worked from the index's
  first 200 symbols (markdown sections on a C# repository of 8,600 files), its first 10 packages and a `200 total`
  that only counted those. It now asks for up to 1,000 packages, summarizes the 15 largest (test packages last),
  lists 20 public exports and the entry points of each, types before their members, names the other packages with
  their module count, and says the module graph is a sample when it reaches its 200 modules, leaving out its edges:
  the first modules of the index (templates, examples) say nothing of how the packages depend on each other.

- **`/analyze` indexes a project that holds a shell script.** `index_codebase` failed on the first `.sh` with `File
  extension '.sh' is not allowed`: the runtime's path validator blocks `.sh`, `.bash`, `.ps1`, `.bat` and `.cmd` for
  reading too, and its discovery fails the whole index on one refused file. The index is now asked for every grammar
  of the runtime's registry but bash (`shared/domain/index-languages.ts`): the scripts stay out of the index, and
  `file_read` on one stays refused, until the runtime reads them ([known issues](docs/roadmap.md#known-issues), Orkeon #215).
- **`orkeon-code --version` names the runtime of the mode forced** by `--mode` or `ORKEON_CODE_MODE`: `source checkout
  <path>` in source mode, the image in docker mode, where it followed the auto-detection order and said "docker mode"
  on a machine with Docker whatever the mode asked. Without a forced mode, the detection order speaks as before.
- **Three runtime defects of the live runs of 2026-10-26 are closed by Orkeon #213**, the commit the source mode and the
  CI smoke now build (`ORKEON_SOURCE_REF`): the interactive REPL starts on a terminal again, TUI and `--ui plain`,
  where it hung after its start lines on the `main` after #206 (Orkeon #212); with `/dev-batches --concurrency` above
  1 the streamed answers of the parallel batches no longer interleave character by character, each line comes whole
  and prefixed by its ticket (Orkeon #211); the node tools and `edit_batch` publish their parameter schema to the
  model, which guessed `node_outline` without a `path` and `edit_batch` without `operations` from the description
  alone (Orkeon #210). The editing rule keeps spelling the `edit_batch` shape out, so that the guard's refusal repeats
  it ([known issues](docs/roadmap.md#known-issues)).
- `/dev-batches`, `/dev-plan`, `/dev-spec`, `/dev-change`: a review row whose target carries a qualifier (`F2 (step 1)`)
  is kept under the batch's id instead of being refused, which made the extraction retry and then lose the whole
  review (live run of 2026-10-26: `review of F2: not run (unparsable)`, a Major question never shown); the
  extraction prompt names the ids a target may be, and the reviewer is asked for a batch by its id.
- `/dev-implement`, `/dev-batches`: the editing rule of the roles spells an `edit_batch` out (its `operations` list and
  `validate`), which the runtime's tool schema does not publish: two calls without `operations` were refused in the
  live run of 2026-10-26 before the model recovered from the refusal's hint; the rule and the hint share one text.
- `/dev-verify`, `/dev-batches`: the audit's brief and the next batch's review brief list the project's files (tracked
  and untracked, the work folder left out), and the auditor and the reviewer never read a name they guessed nor a
  folder: a live run spent ten reads on modules that did not exist.
- `/dev-implement`, `/dev-batches`: a relative path a role hands a tool (`src/a.js`) is resolved under the checkout,
  or the batch's worktree, before the tool runs, instead of the runtime's "No mount found" refusal; an assumption
  the sheet already holds is not recorded again by the next role.
- `/dev-verify`, `/dev-implement`, `/dev-batches`: the auditor no longer puts a Major Reuse row on an operator of the
  language written where a one-line helper exists (`a + b` beside `add(a, b)`): a Reuse row names a helper whose body
  does more than one operator, else the row is Minor at most and the verdict stays VALID.
- `/dev-plan`, `/dev-spec`, `/dev-change`, `/dev-batches`: a review's row is never refused for a `|` or a line break in its question or evidence (a `\` then the `|` are escaped, the break becomes a space), and its evidence may cite a section by its heading (`§ TDD sequence`), not only by number. Before, a reviewer quoting a design row of the sheet, then citing a heading it read from its brief, had its review refused twice and marked not run.
- `/dev-batches`: the next batch's review brief carries the plan too, after the sheet and the closed batches' diffs, says that the files to review are in the brief (not "read each by section"), and the reviewer's focus names what stays closed: the spec, the closed batches' sheets and the repository's configuration. Before, the reviewer opened the plan, the spec, two sheets, `package.json`, `repo.yaml` and the check script before reading its brief.
- `/dev-implement`: a RED brief whose test file is carried says the file exists (an earlier step wrote the one the sheet says is to create) and asks the test author to add to it by node without reading it again; a GREEN brief says the test file is in the brief. Before, the second step of a batch read its own test file three times after being told it was to create.
- `/dev-implement`: the GREEN brief carries the production files of its steps after the test files, and says that a
  file the sheet says is to create exists once RED stubbed it. Before, the implementer globbed the tree and read the
  stub again (four turns of the fourth live run).
- `/dev-implement`: RED may add a signature stub to an existing production file of its step, for a declaration the
  new tests import and the module lacks, and its brief says that a whole test file failing on that import is not the
  red asked. Before, the test author worked around the missing export with a second, namespace import.
- `/dev-implement`, `/dev-batches`: a brief says a file is in it only when it carries the file whole, by its path (a
  text cut or left out for want of room is no longer announced as in the brief); it compared titles before.
- `/dev-implement`: the `run_tests` result lists the failed tests the output names (TAP `not ok`, pytest `FAILED`, dotnet `Failed … [ms]`, go `--- FAIL`, jest and vitest), at most 20, and the RED brief says so. Before, the test author opened the run's log (one or two turns per step) to see which tests failed.
- `/dev-plan`, `/dev-spec`, `/dev-change`, `/dev-batches`: a review's verdict follows its rows (GAPS with one, CLEAR with none), whatever word the review opened with. Before, a review that began "CLEAR — no, two questions" was extracted as CLEAR with two rows and refused twice, so the next batch's review counted as not run.
- `/dev-batches`: the review of the next batch gets its material in its brief: the batch's sheet, then what each closed batch it depends on changed (`git show` of its commit), up to 18 000 characters, each cut with a note past that room. The reviewer is told that the decisions the sheet and the plan record are settled, so that it asks only what a closed batch's change opened; it is offered four read tools (`file_read`, `node_outline`, `node_read`, `codebase_search`) and eight turns instead of nine and twenty. Before, its brief named the sheet and the closed batches' files, and the reviewer opened the plan folder, the tree, the captures and the logs file by file: on the L-8 live run, 15 turns and 255 000 prompt tokens, a third of the run, for two questions about the sheet's own design.
- `/dev-implement`: the whitespace `git diff --check` refuses is put right by code in the files a role changed, right after its act: trailing spaces or tabs, blank lines at the end of a file (a node insert after a module's last member leaves one). The step says `whitespace ✓ — <file>: …`. Before, the gate stopped the batch for it (`GATE — batch F3: RED`), and the batches run summarised that stop by the gate's last line alone; it now adds the checks that failed, in parentheses.
- `/dev-implement`: the test author's and the implementer's briefs carry the sheet and the step's test file when it exists (12 000 characters at most, cut with a note), under a section that says not to open them. Before, each role opened the sheet section by section, the test file and the project's files before its first edit: on the L-8 live run, 3 to 6 reading turns of 6 to 11 per role and step.
- `/dev-verify` and `/dev-batches`: the audit's brief carries the sheet (up to 6 000 characters) and the capture's texts, up to 12 000 characters, and lists only the files past that room to read. The auditor is told that the spec, the plan, the repository's configuration and the modules the diff leaves untouched stay closed, and gets 12 turns. Before that, it opens no other batch's sheet and none of the repository's tool settings unless a row rests on one, asks for several reads in one turn, and got 16 turns instead of 30. Before, it opened the dozen capture files one by one, each turn sending the whole conversation again; on the L-8 live run the audits made up about half the prompt tokens.
- `/dev-implement`: a batch's build and whole suite are looked at after 1 s, then after a wait twice as long each time, up to 20 s. Before, the first look came 20 s after the start, so a suite of one second cost about 21 s, twice per batch.
- `/dev-implement`: an agent's `Assumption: none needed` (or `n/a`, `nothing`) no longer becomes a row of the sheet's assumptions, nor of the pull request's.
- `/dev-batches`: a batch's audit is offered only the auditor's tools: its five read tools, `run_validation` and `memory_recall`. Before, it was offered the batch agent's whole catalogue, the implementer's write tools included, which put 19 tool schemas into every turn of the auditor.
- `/dev-verify` and `/dev-implement`: less noise in the pull request.
  - The traits row is settled as not applicable when the pack carries ids in no trait; it was a Not run line on every batch.
  - The auditor writes no row for a check that found nothing.
  - The dev agents record an assumption only for a behaviour the plan leaves open, never for a test value or a stub's wording.
- `/dev-batches`: a close whose push fails names the command to push from a terminal, since a confined shell reaches no remote. The next run takes a branch already on origin as pushed and closes without pushing again.
- `/dev-verify`: the auditor knows that steps on one test file run as one cycle, all their REDs and then one GREEN. A GREEN box ticked for the cycle's first step is no longer reported as a state the code never held.
- `/dev-batches`: under a Bubblewrap shell, the preflight's missing git identity names `git config user.name` and `user.email` in the repository. That shell runs with `HOME=/tmp` and a cleared environment, so a `--global` setting does not reach it.
- **The audit capture lists a JavaScript batch's changed files.** `test-classes.txt` took only `.cs`, `.ts`, `.py`,
  `.fs` and `.vb` for source files and wrote "no changed source file" for a `.js` batch; it now takes the code index's
  languages too. The auditor no longer reports the global plan's open line of the batch it audits, marked after the
  audit, nor the assumptions left to the user, which the pull request lists.
- **The documentation says what the runtime and the code do, and the wave-7 audit's findings are fixed.**
  - Documentation: the main loop's wall time stops while the gate waits for your answer; the read calls of a turn
    run up to `MaxParallelToolCalls` at once; the shell's confinement defaults to `Auto` (bubblewrap on Linux,
    Seatbelt on macOS, AppContainer on Windows, none inside a container), the examples setting `None`; `http_api`
    declares an execute; hooks run in every dev step, `/dev-batches` and `/tasks repair` included; `/permissions`
    never reads the gate as unknown on the targeted runtime; the auditor has five read tools; `/effort` reaches every
    dev step; `scripts/run-crew.sh` runs in source mode before rc.6 is published, reads no user settings, and
    `release.yml`'s runnable archives, installers and npm job are described. Getting started lists what the dev
    workflow writes in a project and every mount, the commit message of a linked worktree included; the README
    presents the dev workflow, the shared memory and the installers; the roadmap drops what is delivered, records the
    structural-editor parts still waiting, and keeps the pull-request question of `/commit` a command prompt.
    `/agents` names the verbs its usage line takes, and the steps that run the reviewer (`/dev-spec`, `/dev-change`,
    `/dev-plan`).
  - Security and permissions: in the rule sets of a dev step, `git-readonly`
    218 (the reads of `git config` - `--get`, `--get-regexp`, `--list`, `-l`, a bare key, on any `--file` - run; its
    writes stay refused, a key then a value and a changing option behind another one by the crews' code, in a
    subshell, a group, a substitution or an `eval` too, which a glob cannot tell from `--file a.cfg --list`), `inline-interpreters` 28 (a versioned `python3.12 -c`, and an option before `-c` or `-e`: `python3 -I
    -c`, `perl -w -e`, `ruby -w -e`; a `-c` after a script, `python3 x.py -c`, runs), `read-noise` 64 (`directory_search` among the path read tools), `state-files`
    41, `secrets` 128. A pilot kept out of the source roots is refused `structural_search` and `symbol_source`
    whole. The shell check of the dev crews and of the step guards reads the command as the host does - quotes
    dropped, blanks and tabs joined, backslash escapes resolved, option clusters split (`git "push"`, `bash  -c`,
    `python3 -Ic`, `git pu\sh`) - and a relative path that climbs out and back as the project path; a plan source
    spelt with `.` or `//` segments is checked as the path it names. The shared memory's guard: in every mode, the
    file tools of the model that name one path are refused under `<memory.dir>/candidates/` and `entries/`, and a shell
    command naming `<memory.dir>/candidates` or `/entries`; the callback of the main loop and of every dev crew,
    under `orkeon run` too, refuses what the gate cannot read: a path in another letter case, each `edit_batch`
    operation, a `structural_rewrite` that writes, a shell command reaching the folder segment by segment in any
    case (`cd .orkeon/memory && … > entries/x`, `.orkeon//memory/entries`; a glob such as `mem*` is not read). A stored allow it
    covers is dropped with a warning, and `/permissions` lists it. `dev.prAuto` from a
    project file is narrowed as `memory.autoAdmitAudited` is, and an invalid `tools.extra` project entry naming a
    tool the file also declares validly is dropped. `memory.dir` is refused under `.claude/` or `.git/` in any
    letter case; a multi-line front-matter field is joined on one line; `/memory-admit --import` refuses an item
    holding a secret anywhere, before its note is cut; a `memory_push` whose candidate a concurrent push overwrote
    writes it again under the next id.
  - Dev steps: the review of `/dev-spec` and `/dev-change` runs in a background child `dev-reviewer`, as
    `/dev-plan`'s, which `/tasks` lists and stops (inline on a host without background children). `/dev-spec`,
    `/dev-change`, `/dev-plan`, `/dev-implement` and `/dev-batches` refuse in a read-only mode, an unknown mode, and
    when the mode cannot be read. Budgets have one source: `/dev-verify` 700 000 tokens, `/dev-plan` 840 000 (240
    calls of 3 500, its reviewer child inside), `/dev-spec` and `/dev-change` 700 000 (200 calls, their reviewer child inside) with one level of children;
    a `/tasks repair` (crew `agent-run`) runs under the step of the instance's run - its rule sets, hooks and
    budget, with no child of its own - else the charter's step (was 300 000 tokens). `/dev-plan`: an anchor spelt
    `./a/b` or `a//b` is checked as the path it names and one holding a `\` is refused; an anchor in a folder
    listing 1000 entries or more is said "not checked"; a prompt that leaves no room for the inventory refuses,
    nothing written. `/dev-change`: an evidence command naming a path out of the checkout through an option
    (`-o/etc/x`, `--dir=..`, `out=../x`, `-C~`) is refused; a symbol is known by its exact name, path or basename,
    or by its last segment when the name also names its file (`Bank.AccountTests.X`), never when another class
    holds it. `/dev-spec`, `/dev-change`: a write that fails says "could not be written (<reason>)", and
    another error (a cancelled question) is no longer reported as one. `/dev-verify`: a validation the gate ran red
    is a Blocking Test row, so a VALID answer over a red run is GAPS; a verdict file left empty resumes the whole
    batch; a plan path outside the work folder is refused; a cancelled audit says `the audit was cancelled`; a
    budget spent while the answer is extracted reads as the spent budget; `run_validation "x \"y\""` and
    `run_validation(command="...")` are read as the command. `/dev-implement`: a rerun after a BLOCKED cycle runs
    the suite once before the first new RED, and its baseline leaves out the red tests the BLOCKED step's own RED
    wrote (the count each RED tick records in `<batch>-red-failures.json` of the run's log folder); the affected tests are asked with paths relative to the indexed root;
    the graph's projects no command can name are said; the index is refreshed before the build; `--close` chains on
    the VALID line of the batch it wrote only. `/dev-batches`: the launch line carries `audits <n>`; a batch whose
    close was refused at the chain's depth limit is relaunched when its audit did not run; a `/dev-batches` typed
    while a chain may still close a batch (an audit since its launch says VALID, no commit yet) logs nothing and
    names the close as the way out. `/dev-learn`: two motifs
    over the same rows are refused; "Decide later", or nothing selected, decides nothing; it and `--refuse` read and
    write `refused.md` under `memory.dir`, the file `/memory-admit` and `memory_push` read.
  - Git and launchers: `/commit` and the dev close work in a linked worktree (the message goes under
    `.orkeon/ORKEON_COMMITMSG`, removed after, and a removal that fails is said with the commit); a pull-request body that cannot be written is said, never thrown
    after the push; `/dev-batches` refuses a second plan while a run is in progress (a record whose run's log ends `closed`
    no longer counts), takes a batch committed but
    not marked done for done, and refuses the plan's close on the default branch when the pack sets
    `contrib.branch`; `orkeon-code.ps1` passes `-it` only on a terminal and `--user` on Linux, refuses an unknown
    mode, has `--help`, and says `--demo` is bash-only; `install.ps1 -Uninstall` never removes a git clone;
    `session-start.sh` picks state files by their header date, as its twin; `run-crew.sh`'s source mode says when
    `dotnet` is missing; `scripts/dev-run.sh` refuses the crew `dev-batches`, checks the trust once before the
    first step and creates nothing in the project before it and runs each step with its standard input on `/dev/null`; the CI npm-shim step passes `--trust`.
  - Commands: `/doctor` shows a `version` row first and a row `settings: project file` - "widens nothing", or a WARN
    naming every key the project file set and that was ignored (`permissions.fallback`, `tools.extra`,
    `memory.autoAdmitAudited`, `dev.prAuto`); `/stats` has a `cacheWrite` column and its `cacheHit` is now
    `cacheRead`; `/hooks` and `/permissions` name every step that runs the hooks and the rule sets; `/memory-admit`
    keeps the admissions already confirmed when a question is left unanswered and says which candidates stay;
    `/tasks` lists the children of `/dev-spec` and `/dev-change`, and settles as dead an open run whose `updatedAt`
    does not parse; the main loop keeps a non-blank first answer, with a warning, when a stop-check retry throws.
    Dead exports are un-exported or removed, `hasExplicitConfirm` of `/commit` among them (`parseCommitArgs` reads
    the flag).
- `/dev-verify`: an audit the step's budget stops still writes its verdict, `GAPS` with one Blocking row that says the
  audit did not finish and why, and the validations that ran before; the step's token budget is 700 000 (a live audit
  of a 3-file batch spent 307 528 of the former 300 000). Its resume takes the gaps of the last audit that finished, or
  audits the whole batch when none did, and the stopped audit counts as no round of GAPS. A validation the auditor names wrapped in the tool's name
  (`run_validation "<command>"`) is read as the command alone.
- A pre-tool hook whose command line the runtime's mount check refuses (an argument naming a mount its program may not
  write) is reported as that refusal, no longer as the hook refusing the call.
- The dev agents are told that a path shown relative goes to a tool as `/workspace/<path>`.
- `scripts/run-crew.sh` passes `ORKEON_CODE_MODEL` (as `Llm:Model`) and, with `ORKEON_CODE_MODE=source`, runs the tool
  built from `ORKEON_SOURCE` with the same settings and mounts; `scripts/dev-run.sh`'s `DEV_RUN_RUNNER` gets neither.
- A known key written nested in `.orkeon/config.json` or the user settings (`{"permissions": {"fallback": …}}`)
  is read by nothing: `/config list` and `/permissions` now name it with its flat spelling (`"permissions.fallback"`).
- `docs/headless.md`: a run whose calls the gate refused still exits `0` (the refusal is the tool's result), and a
  project file no longer sets `bypassPermissions`.
- **Every turn sent the request twice**: the history ended with it, then the task repeated it.
- **A long conversation lost its recent work in the compaction summary**: the transcript was cut at its head.
- **A file too large to restore after a compaction came back cut**, reading as the whole file; it now comes back as
  its path with a note to read it.
- **`/commit` described changes whose untracked files the model never saw**; a file that usually holds a secret
  (`.env`, a private key) now stops it before any model call.
- **The documentation said the pressure tiers reached the model** (they now do) and placed the compaction prompt and
  the instructions file where they were not.

- **`orkeon-code.ps1` with a one-word `ORKEON_REPL`, or none** (`orkeon-repl` found on the `PATH`): the command was
  read character by character (`o not found`) and the REPL never started; so was a one-word argument of a longer
  `ORKEON_REPL` (`dotnet C:\orkeon\Orkeon.ConsoleApp.dll`).
- **The session's mode shapes the catalogue.** A request without a `mode:` prefix was offered the `default`
  catalogue while the gate applied the session's mode: after `/mode plan`, the model was offered write tools whose
  every call was refused. The launching command now resolves the mode before the crew loads.
- **A failed model call is reported, never stored as an answer.** On Orkeon rc.6 a call the provider failed resolves
  to `<undefined-llm:<error>>`: the turn now fails with the provider's error instead of storing that text as the
  answer, and `/init`, `/init-verifiers`, `/commit` and the compaction summary no longer write it as content.
- `/review`, `/bughunter` and `/security-review` named each lens `[object Object]` in their progress: they name it.
- File listings sent `max_entries`, which `directory_read` ignores: they send `max_results`, so their cap applies.
- `/config keys` named source files that had moved under "read by": it names the commands that read each key.
- **`tools.extra` checks the names the host registers.** It compared the camelCase members of the `tools`
  namespace, so an MCP tool registered as `get-file-contents` or `listIssues` was listed as `get_file_contents` or
  `list_issues`, accepted under that name, and every turn then failed on it (`UnknownToolError`). The names now come
  from the host's `tools` service, compared case-insensitively as Orkeon compares them, and the turn, `/permissions`
  and `/debug-tool-call` use the registered spelling.
- **A stored permission rule is never erased by another change.** A rule on an extra tool that `tools.extra` no
  longer listed (or that a settings file which could not be read hid) stopped parsing, and the next `/permissions
  add`, `remove` or `clear` rewrote the list without it. Every stored entry is now kept as written: such a rule is
  dormant (listed, warned about, not handed to the gate) and applies again once the tool is listed; `remove` deletes
  it. A settings file that cannot be read is reported.
- **Rule patterns and arguments.** One pair of quotes around a pattern is taken off (`command="npm test*"` never
  matched); an argument a built-in tool does not take is refused with the ones it does, and one on an extra tool is
  accepted with a warning. `/permissions` reports every allow rule as without effect in `plan`, whose gate reads none,
  and says that the rules hold only while `Orkeon:Security:PermissionGate:Enabled` is on.
- **An `/assistant` turn gets the time the example settings meant.** The example set `Orkeon:Scripting:Limits`,
  which only `orkeon run` reads: `orkeon-repl` ran its engines under `Orkeon:Cli:ScriptCommands:Limits` (5 minutes,
  64 MB by default), which the example now sets to 30 minutes and 2 GiB. The main-loop crew's own budget allowed
  10 minutes of wall time, on a clock that then kept running while a question waited for you (Orkeon #127 since stops it), and a turn failed with
  `Wall time exceeded (0:15:55 >= 0:10:00)`: it allows 30 minutes. Configuration says which limit is whose.
- **The source mode works on a project that pins another SDK.** It ran `dotnet run` from the project, whose
  `global.json` the SDK then read ("A compatible .NET SDK was not found"): it builds in the Orkeon checkout and runs
  the built assembly from the project with `dotnet <dll>`, which reads no `global.json`.
- `orkeon-code.ps1` left the variables it sets for the REPL (`ORKEON_ALLOW_EXTERNAL_MOUNTS`, the gate, esbuild, the
  model) in the PowerShell session that ran it: it puts them back when it ends, and removes one that was not set
  (set back empty, it reached the next run: an empty `whisper` server among them).
- An unreadable file or session is reported with the tool's own message, every line of it, without the runtime's
  wrapping (`/resume`, the extraTools notice): a file the runtime says is not found on a second line is read as
  absent again.

## [0.1.0-alpha.1]

First release as a standalone project, on Orkeon `1.0.0-rc.5`.

### Added

- The interactive coding loop (`/assistant`, the `main-loop` crew) under five permission modes, with per-tool
  allow/deny rules and a session-default mode (`/mode`).
- Crews: `project-init` (`/init`), `git-commit` (`/commit`), `code-review` (`/review`, `/bughunter`,
  `/security-review`), `analyze` (`/analyze`), `session-compact` (`/compact`), `init-verifiers`, `advisor`.
- Context management: automatic compaction with a persistent breaker, snip-first `/compact`, file restore after
  compaction, pressure tiers, typed memory.
- 57 slash commands ([docs/commands.md](docs/commands.md)).
- The `orkeon-code` launcher (docker, tool and source modes) and its PowerShell twin.
- The project mascot ([docs/assets/kama-surfer-docker.jpg](docs/assets/kama-surfer-docker.jpg)) in the READMEs and
  the getting-started guide.
- [docs/headless.md](docs/headless.md) (unattended turns, one-shot runs, schedulers and CI, your application) and
  [docs/extending.md](docs/extending.md) (commands, crews, tools, prompts, modes, the limits); the READMEs present
  the three ways to run the crews.
- Checks: unit tests on Node's native type stripping, type check, bundle check with the runtime's esbuild flags,
  provenance gate, runtime smoke.

[Unreleased]: https://github.com/Orkeon/orkeon-code/compare/v1.2.0...HEAD
[1.2.0]: https://github.com/Orkeon/orkeon-code/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/Orkeon/orkeon-code/releases/tag/v1.1.0
[1.0.0]: https://github.com/Orkeon/orkeon-code/releases/tag/v1.0.0
[1.0.0-rc.3]: https://github.com/Orkeon/orkeon-code/releases/tag/v1.0.0-rc.3
[1.0.0-rc.2]: https://github.com/Orkeon/orkeon-code/releases/tag/v1.0.0-rc.2
[1.0.0-rc.1]: https://github.com/Orkeon/orkeon-code/releases/tag/v1.0.0-rc.1
[0.1.0-alpha.1]: https://github.com/Orkeon/orkeon-code/releases/tag/v0.1.0-alpha.1
