// A small seeded random number generator (xorshift32): the same seed gives the
// same street, which is what makes the screenshot scenes repeatable.
export function createRandom(seed) {
  let a = (seed | 0) || 0x9e3779b9;
  return function random() {
    a ^= a << 13;
    a ^= a >>> 17;
    a ^= a << 5;
    a >>>= 0;
    return a / 4294967296;
  };
}

/** An integer in [0, n) from `random`. */
export function pickInt(random, n) {
  return Math.floor(random() * n);
}

/** One element of `list`, uniformly, from `random`. */
export function pickOne(random, list) {
  return list[Math.floor(random() * list.length)];
}
