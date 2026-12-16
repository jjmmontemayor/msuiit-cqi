import { achievement, type Achievement } from './achievement';

// Results of one performance indicator in one key course, computed from the
// scores of the CLOs mapped to that indicator.

export interface IndicatorScore {
  studentId: string;
  score: number;
  // The benchmark and target of the CLO in the syllabus the score came from.
  benchmarkScore: number;
  targetPercentage: number;
}

export interface IndicatorResult extends Achievement {
  benchmarkScore: number;
  targetPercentage: number;
  meanScore: number | null;
}

const mean = (values: number[]) =>
  values.reduce((sum, v) => sum + v, 0) / values.length;

// A student's result is the average of their scores across the mapped CLOs,
// compared with the average benchmark of those same scores. Without scores the
// given defaults are reported.
export function indicatorResult(
  scores: IndicatorScore[],
  defaults: { benchmarkScore: number; targetPercentage: number },
): IndicatorResult {
  if (scores.length === 0) {
    return { ...defaults, meanScore: null, ...achievement([], 0, 0) };
  }
  const byStudent = new Map<string, IndicatorScore[]>();
  for (const s of scores) {
    byStudent.set(s.studentId, [...(byStudent.get(s.studentId) ?? []), s]);
  }
  const students = [...byStudent.values()].map((own) => ({
    score: mean(own.map((s) => s.score)),
    benchmark: mean(own.map((s) => s.benchmarkScore)),
  }));
  const benchmarkScore = Math.round(mean(scores.map((s) => s.benchmarkScore)));
  const targetPercentage = Math.round(
    mean(scores.map((s) => s.targetPercentage)),
  );
  // Each student is judged against their own benchmark: 1 if reached.
  const reached = students.map((s) => (s.score >= s.benchmark - 1e-9 ? 1 : 0));
  return {
    benchmarkScore,
    targetPercentage,
    meanScore: Math.round(mean(students.map((s) => s.score)) * 100) / 100,
    ...achievement(reached, 1, targetPercentage),
  };
}
