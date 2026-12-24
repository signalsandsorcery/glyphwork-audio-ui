/** The place as bar, beat and, when it is not on a beat, how much of one. All count from 1. */
export function placeName(tick: number, { beat, beats }: { beat: number; beats: number }): string {
  const whole = Math.floor(tick / beat);
  const rest = (tick - whole * beat) / beat;
  return `bar ${Math.floor(whole / beats) + 1}, beat ${(whole % beats) + 1}${rest ? ` and ${Number(rest.toFixed(2))}` : ""}`;
}
