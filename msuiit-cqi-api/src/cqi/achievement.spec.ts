import { achievement } from './achievement';

describe('achievement', () => {
  it('counts students at or above the benchmark', () => {
    expect(achievement([70, 90, 69.99, 100], 70, 75)).toEqual({
      assessed: 4,
      reached: 3,
      percentage: 75,
      targetMet: true,
    });
  });

  it('does not round a missed target up to a met one', () => {
    const scores = [
      ...Array<number>(149).fill(80),
      ...Array<number>(51).fill(0),
    ];
    const result = achievement(scores, 70, 75);
    expect(result.percentage).toBe(74);
    expect(result.targetMet).toBe(false);
  });

  it('has no result without scores', () => {
    expect(achievement([], 70, 75).targetMet).toBeNull();
  });
});
