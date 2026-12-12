const TONES = ["a", "d", "b", "c"] as const;

export function courseTone(programId: number) {
  return TONES[(programId - 1) % TONES.length];
}
