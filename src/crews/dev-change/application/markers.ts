// The markers of dev-change: the values a writer and a reader share (ADR 0026).

/** What follows a repository's name before a command of that repository (`app: npm test`, ADR 0054). */
export const REPOSITORY_MARK = ":";

/** A command of a folder of several repositories, after the repository it runs in. */
export const targetedCommand = (repository: string, command: string): string => `${repository}${REPOSITORY_MARK} ${command}`;

/** What follows a repository's name before an issue number (`app#12`, `owner/repo#12`). */
export const ISSUE_MARK = "#";
