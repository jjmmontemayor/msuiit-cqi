import {
  parseAttainmentSheet,
  readSheetRows as rowsOf,
  SheetFormatError,
} from './sheet.parser';
import {
  buildGradingSheetCsv,
  buildGradingSheetXlsx,
} from '../syllabus/grading-sheet';
import { GRADE_SCALE, type SyllabusData } from '../syllabus/syllabus.types';

const task = (id: string, cloId: string, name: string, weight: number) => ({
  id,
  cloId,
  learningPlanEntryId: null,
  included: true,
  name,
  weight,
  maxScore: 50,
  clos: [],
});

const data = {
  course: { code: 'CSC101', title: 'Programming' },
  term: { schoolYearStart: 2025, schoolYearEnd: 2026, semester: 'FIRST' },
  offering: { section: null, instructorName: null },
  clos: [
    { id: 'a', code: 'CLO1', weight: 50 },
    { id: 'b', code: 'CLO4', weight: 50 },
  ],
  tasks: [
    task('1', 'a', 'Quiz', 40),
    task('2', 'a', 'Exam', 60),
    task('3', 'b', 'Project', 100),
  ],
  gradeScale: GRADE_SCALE,
} as unknown as SyllabusData;

function fill(file: Buffer, marks: (number | string)[]): unknown[][] {
  const rows = rowsOf(file);
  const header = rows.findIndex((r) => r[0] === 'Student ID Number');
  marks.forEach((m, i) => (rows[header + 1][2 + i] = m));
  return rows;
}

describe('parseAttainmentSheet', () => {
  const student = [{ studentNumber: '2022-0001', name: 'Cruz, Ana' }];

  it.each([
    ['xlsx', buildGradingSheetXlsx(data, student)],
    ['csv', Buffer.from(buildGradingSheetCsv(data, student), 'utf8')],
  ])('computes CLO scores from a %s grading sheet', (_, file) => {
    const sheet = parseAttainmentSheet(fill(file, [25, 50, 45]));
    expect(sheet.layout).toBe('grading-sheet');
    expect(sheet.titleCourseCode).toBe('CSC101');
    expect(sheet.rows).toEqual([
      {
        studentNumber: '2022-0001',
        name: 'Cruz, Ana',
        scores: [
          { courseCode: null, cloCode: 'CLO1', score: 80 },
          { courseCode: null, cloCode: 'CLO4', score: 90 },
        ],
      },
    ]);
  });

  it('rejects a mark above the maximum', () => {
    const rows = fill(buildGradingSheetXlsx(data, student), [51]);
    expect(() => parseAttainmentSheet(rows)).toThrow(SheetFormatError);
  });

  it('reads the template, ignoring blank rows and the legend', () => {
    const csv = [
      'Student ID Number,Student Name,CLO1,CLO5',
      '2022-0001,Ana Peña,80,',
      ',,,',
      'Legend',
      'CLO1,Explain things',
    ].join('\r\n');
    const sheet = parseAttainmentSheet(rowsOf(Buffer.from(csv)));
    expect(sheet.layout).toBe('template');
    expect(sheet.rows).toEqual([
      {
        studentNumber: '2022-0001',
        name: 'Ana Peña',
        scores: [{ courseCode: null, cloCode: 'CLO1', score: 80 }],
      },
    ]);
  });

  it('reads the HTML .xls template the course page downloads', () => {
    const html =
      '<html><body><table><tr><th>Student ID Number</th><th>Student Name</th>' +
      '<th>CLO1</th></tr><tr><td>2022-0001</td><td>Ana Cruz</td><td>75</td></tr>' +
      '</table></body></html>';
    const sheet = parseAttainmentSheet(rowsOf(Buffer.from(html)));
    expect(sheet.rows[0].scores[0].score).toBe(75);
    expect(sheet.rows[0].studentNumber).toBe('2022-0001');
  });

  it('reads the multi-course workbook layout', () => {
    const sheet = parseAttainmentSheet([
      ['Title'],
      ['Batch'],
      ['ID No.', 'Student Name', 'CSC101', null, 'Elective 1 (CSC172)', null],
      [null, null, 'CLO 1', 'CLO 2', 'CLO 1', 'CLO 2'],
      [],
      ['2022-0001', 'Ana Cruz', 80, null, null, 70],
    ]);
    expect(sheet.courseCodes).toEqual(['CSC101', 'CSC172']);
    expect(sheet.rows[0].scores).toEqual([
      { courseCode: 'CSC101', cloCode: 'CLO1', score: 80 },
      { courseCode: 'CSC172', cloCode: 'CLO2', score: 70 },
    ]);
  });
});

describe('a task that counts toward two CLOs', () => {
  // One project scored out of 100: 60 points for CLO1 and 40 for CLO4.
  const shared = {
    ...data,
    tasks: [
      task('1', 'a', 'Quiz', 70),
      {
        ...task('2', 'a', 'Project', 30),
        maxScore: 100,
        clos: [
          { cloId: 'a', points: 60, weight: 30 },
          { cloId: 'b', points: 40, weight: 100 },
        ],
      },
    ],
  } as unknown as SyllabusData;
  const student = [{ studentNumber: '2022-0001', name: 'Cruz, Ana' }];

  it('has one score column and a breakdown column for each CLO', () => {
    const rows = rowsOf(buildGradingSheetXlsx(shared, student));
    expect(rows[3].slice(2, 6)).toEqual(['CLO1', 'CLO1 + CLO4', 'CLO1 points', 'CLO4 points']);
    expect(rows[5].slice(2, 6)).toEqual([70, '30 + 100', 30, 100]);
    expect(rows[6].slice(2, 6)).toEqual([50, 100, 60, 40]);
  });

  it.each([
    ['xlsx', buildGradingSheetXlsx(shared, student)],
    ['csv', Buffer.from(buildGradingSheetCsv(shared, student), 'utf8')],
  ])('scores both CLOs from the single score in a %s sheet', (_, file) => {
    // Quiz 25/50, Project 80/100; the breakdown columns are left alone.
    const sheet = parseAttainmentSheet(fill(file, [25, 80]));
    expect(sheet.rows[0].scores).toEqual([
      { courseCode: null, cloCode: 'CLO1', score: 59 },
      { courseCode: null, cloCode: 'CLO4', score: 80 },
    ]);
  });
});
