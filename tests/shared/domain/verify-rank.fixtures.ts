// The values of verify.rank and whether each turns the ranking on.
export const RANK_VALUES: readonly { readonly name: string; readonly value: string | null; readonly on: boolean }[] = [
  { name: "turns the ranking on with 'on', in any case and spacing", value: " On ", on: true },
  { name: "leaves the ranking off with 'off'", value: "off", on: false },
  { name: "leaves the ranking off when the setting is unset", value: null, on: false },
  { name: "leaves the ranking off with any other value", value: "yes", on: false },
];
