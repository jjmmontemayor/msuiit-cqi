import { parseSyllabus } from './parse';
import type { Piece } from './extract';

let y = 100;
const piece = (text: string, x: number, page = 1): Piece => ({
  page,
  x,
  y: (y += 14),
  w: text.length * 5,
  h: 10,
  pageHeight: 842,
  text,
});

// A label and its value share a row.
const row = (label: string, value: string): Piece[] => {
  const a = piece(label, 60);
  return [a, { ...piece(value, 200), y: a.y }];
};

const heading = (n: string, text: string): Piece[] => {
  const a = piece(n, 40);
  return [a, { ...piece(text, 60), y: a.y }];
};

describe('parseSyllabus', () => {
  it('reads course information and CLOs from numbered sections', () => {
    y = 100;
    const pieces = [
      ...heading('1.', 'Course Information'),
      ...row('Course Code', 'CCC101'),
      ...row('Course Title', 'Computer Programming 1'),
      ...row('Credits', '3.0 units'),
      ...heading('2.', 'Course Learning Outcomes'),
      piece('CLO1. Explain programming concepts.', 60),
      piece('CLO2: Analyze program behavior.', 60),
    ];
    const r = parseSyllabus(pieces);
    expect(r.info.code).toBe('CCC101');
    expect(r.info.title).toBe('Computer Programming 1');
    expect(r.info.credits).toBe(3);
    expect(r.clos.map((c) => c.code)).toEqual(['CLO1', 'CLO2']);
    expect(r.clos[1].description).toBe('Analyze program behavior.');
  });

  it('warns when the file has no numbered sections', () => {
    y = 100;
    const r = parseSyllabus([piece('Just some text', 60)]);
    expect(r.warnings.length).toBeGreaterThan(0);
    expect(r.clos).toEqual([]);
  });

  it('reads Course Outcomes written as CO1:, a superscript semester, and grade ranges like "91.11 to < 95.56 = 1.25"', () => {
    y = 100;
    const top = [
      ...heading('1.', 'Course Information'),
      ...row('Course Code', 'CSC124'),
    ];
    const term = piece('A.Y. 2025-2026 2', 200);
    const pieces = [
      ...top,
      { ...piece('A.Y. and Semester:', 60), y: term.y },
      term,
      { ...piece('nd', 280), y: term.y - 4 },
      { ...piece('Semester', 292), y: term.y },
      ...heading('2.', 'Course Outcomes'),
      piece('CO1: Explain algorithms.', 60),
      piece('CO2: Analyze complexity.', 60),
      ...heading('5.', 'Grading System'),
      ...[
        ['95.56 to 100', '1.00'],
        ['91.11 to < 95.56', '1.25'],
        ['86.67 to < 91.11', '1.50'],
        ['82.22 to < 86.67', '1.75'],
        ['77.78 to < 82.22', '2.00'],
        ['0 to < 60.00', '5.00'],
      ].flatMap(([range, grade]) => {
        const a = piece(range, 100);
        return [a, { ...piece('= ' + grade, 200), y: a.y }];
      }),
    ];
    const r = parseSyllabus(pieces);
    expect(r.info.semester).toBe(2);
    expect(r.clos.map((c) => c.code)).toEqual(['CLO1', 'CLO2']);
    expect(r.gradeScale[0]).toEqual({ min: 95.56, max: '', grade: '1.00' });
    expect(r.gradeScale[r.gradeScale.length - 1].min).toBe(0);
  });
});
