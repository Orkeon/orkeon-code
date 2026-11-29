/** The rules the refusal of too many briefs states (docs/turn.md, "Several at once"), one marker each: the questions
 *  are grouped into the briefs one call takes and the call made again, never the rest sent in a second call. */
export const TOO_MANY_BRIEFS_RULES: readonly { readonly name: string; readonly marker: RegExp }[] = [
  { name: "names the count and the most one call takes", marker: /^explore_parallel: 9 briefs, over 8;/ },
  { name: "groups the questions into that many briefs and calls again", marker: /group the questions into 8 briefs at most and call again$/ },
];

/** The words of the refusal that invited a second call, which the header forbids. */
export const SECOND_CALL_INVITATION = /send the rest/;
