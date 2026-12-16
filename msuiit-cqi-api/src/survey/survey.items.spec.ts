import { itemResults } from './survey.items';

describe('itemResults', () => {
  const items = [{ cloCode: 'CLO1', text: 'I can do it.' }];

  it('averages ratings and counts those who agree', () => {
    const responses = [{ ratings: [5] }, { ratings: [4] }, { ratings: [2] }];
    expect(itemResults(items, responses)[0]).toMatchObject({
      responses: 3,
      mean: 3.67,
      percentAgree: 67,
    });
  });

  it('has no figures before anyone answers', () => {
    expect(itemResults(items, [])[0]).toMatchObject({
      responses: 0,
      mean: null,
      percentAgree: null,
    });
  });
});
