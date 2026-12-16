export const DEFAULT_BENCHMARK_SCORE = 70;
export const DEFAULT_TARGET_PERCENTAGE = 75;

export interface Achievement {
  // Students with a score for the CLO, and how many reached the benchmark.
  assessed: number;
  reached: number;
  percentage: number | null;
  targetMet: boolean | null;
}

export function achievement(
  scores: number[],
  benchmarkScore: number,
  targetPercentage: number,
): Achievement {
  const assessed = scores.length;
  const reached = scores.filter((s) => s >= benchmarkScore).length;
  if (assessed === 0) {
    return { assessed, reached, percentage: null, targetMet: null };
  }
  const exact = (reached / assessed) * 100;
  return {
    assessed,
    reached,
    // Rounded down, so a missed target never prints as if it were reached.
    percentage: Math.floor(exact),
    targetMet: exact >= targetPercentage,
  };
}
