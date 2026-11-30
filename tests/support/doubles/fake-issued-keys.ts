// FakeIssuedKeys: the keys the turn issued to a fan-out (`keys`, or those given to the constructor), recording every
// key a child's body tries to take. Hand its `issued` to the body under test.
export class FakeIssuedKeys {
  keys: string[];
  taken: string[] = [];

  constructor(...keys: string[]) {
    this.keys = keys;
  }

  readonly issued = (key: string): boolean => {
    this.taken.push(key);
    return this.keys.includes(key);
  };
}
