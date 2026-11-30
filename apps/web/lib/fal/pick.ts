/** A whole number from 1 to `count`, every one equally likely (a draw that would favour the low numbers is thrown away). Runs in the browser. */
export function pickGhazal(count: number, fill: (values: Uint32Array) => Uint32Array = (values) => crypto.getRandomValues(values)): number {
  const limit = Math.floor(0x1_0000_0000 / count) * count;
  const one = new Uint32Array(1);
  do fill(one);
  while (one[0]! >= limit);
  return (one[0]! % count) + 1;
}
