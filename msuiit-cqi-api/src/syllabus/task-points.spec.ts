import { spreadPoints } from './task-points';

describe('spreadPoints', () => {
  it('gives the only other CLO the remainder', () => {
    expect(spreadPoints([40], 30)).toEqual([30]);
  });

  it('keeps proportions and hands rounding to the first', () => {
    expect(spreadPoints([20, 20, 20], 100)).toEqual([34, 33, 33]);
    expect(spreadPoints([60, 40], 50)).toEqual([30, 20]);
  });

  it('splits evenly when nothing was assigned', () => {
    expect(spreadPoints([0, 0], 25)).toEqual([13, 12]);
  });
});
