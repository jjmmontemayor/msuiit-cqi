// Semesters are stored as "1st Sem" / "2nd Sem" / "Summer" and shown as
// 1 / 2 / Summer.
export const TERM_LABELS: Record<string, string> = {
  '1st Sem': '1',
  '2nd Sem': '2',
  Summer: 'Summer',
};

export function termLabel(term: string | null | undefined): string {
  if (!term) return '—';
  return TERM_LABELS[term] ?? term;
}
