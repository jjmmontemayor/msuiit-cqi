export interface SurveyItem {
  // Set on course-specific surveys, where each statement is one CLO.
  cloCode: string | null;
  text: string;
}

// The same statements for every course, so results can be compared.
export const GENERIC_ITEMS: SurveyItem[] = [
  'The course learning outcomes were clearly explained to me.',
  'The learning activities helped me achieve the course learning outcomes.',
  'The assessments measured what the course learning outcomes describe.',
  'I can explain the key concepts and principles covered in this course.',
  'I can apply what I learned in this course to solve problems.',
  'I can analyze and evaluate solutions related to this course.',
  'I can produce the outputs expected in this course on my own.',
  'I understand the ethical and professional responsibilities related to this course.',
].map((text) => ({ cloCode: null, text }));

export interface ItemResult extends SurveyItem {
  responses: number;
  mean: number | null;
  // Share rating 4 (agree) or 5 (strongly agree).
  percentAgree: number | null;
}

export function itemResults(
  items: SurveyItem[],
  responses: { ratings: number[] }[],
): ItemResult[] {
  return items.map((item, i) => {
    const ratings = responses
      .map((r) => r.ratings[i])
      .filter((v) => v !== undefined);
    const n = ratings.length;
    if (n === 0) {
      return { ...item, responses: 0, mean: null, percentAgree: null };
    }
    return {
      ...item,
      responses: n,
      mean: Math.round((ratings.reduce((a, b) => a + b, 0) / n) * 100) / 100,
      percentAgree: Math.round(
        (ratings.filter((v) => v >= 4).length / n) * 100,
      ),
    };
  });
}
