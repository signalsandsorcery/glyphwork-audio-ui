/** Where a value lies between the two ends of a control. Without one, equal ways are equal differences. */
export interface Scale {
  /** From 0, the low end, to 1. */
  place(value: number): number;
  /** The value at a place: the other way round. */
  value(place: number): number;
}

/** Equal ways are equal ratios, as the ear hears frequency: from 20 to 20000 the middle is 632. Both ends are above 0. */
export function ratioScale(low: number, high: number): Scale {
  const all = Math.log(high / low);
  return { place: (value) => Math.log(value / low) / all, value: (place) => low * Math.exp(place * all) };
}
