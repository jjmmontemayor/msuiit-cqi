import { indicatorResult } from './indicator-results';

const defaults = { benchmarkScore: 70, targetPercentage: 75 };
const score = (studentId: string, value: number, benchmarkScore = 70) => ({
  studentId,
  score: value,
  benchmarkScore,
  targetPercentage: 75,
});

describe('indicatorResult', () => {
  it('counts each student once, on the average of their CLO scores', () => {
    const result = indicatorResult(
      [score('a', 60), score('a', 90), score('b', 50)],
      defaults,
    );
    expect(result).toMatchObject({
      assessed: 2,
      reached: 1,
      percentage: 50,
      targetMet: false,
      meanScore: 62.5,
    });
  });

  it('judges a student against the benchmarks of their own scores', () => {
    const result = indicatorResult(
      [score('a', 65, 60), score('b', 65, 80)],
      defaults,
    );
    expect(result).toMatchObject({ reached: 1, benchmarkScore: 70 });
  });

  it('reports the defaults when there are no scores', () => {
    expect(indicatorResult([], defaults)).toMatchObject({
      ...defaults,
      assessed: 0,
      percentage: null,
      targetMet: null,
    });
  });
});
