/**
 * Seeded randomness. Every draw is named, so one role's draw never depends on
 * another role's, or on whether anything was shared. That is what lets the
 * "nobody shared" replay differ from the real game only because of the sharing.
 */

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** One number in [0, 1) for a seed and a name. Same inputs, same number. */
export function draw(seed: number, name: string): number {
  let a = hash(`${seed}:${name}`);
  let t = 0;
  // mulberry32, run three times to mix nearby seeds.
  for (let i = 0; i < 3; i++) {
    a = (a + 0x6d2b79f5) >>> 0;
    t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  }
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Softmax probabilities for a list of utilities at a temperature. */
export function softmax(utilities: number[], temperature: number): number[] {
  const t = Math.max(temperature, 1e-6);
  const top = Math.max(...utilities);
  const weights = utilities.map(u => Math.exp((u - top) / t));
  const sum = weights.reduce((a, b) => a + b, 0);
  return weights.map(x => x / sum);
}

/** Index picked from probabilities by one uniform number (inverse CDF, fixed order). */
export function pick(probabilities: number[], u: number): number {
  let acc = 0;
  for (let i = 0; i < probabilities.length; i++) {
    acc += probabilities[i];
    if (u < acc) return i;
  }
  return probabilities.length - 1;
}
