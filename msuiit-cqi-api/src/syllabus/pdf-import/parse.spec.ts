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
});
