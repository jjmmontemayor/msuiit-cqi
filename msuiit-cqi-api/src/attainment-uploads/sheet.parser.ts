// Reads CLO scores out of the three sheet layouts the app accepts:
//  - the syllabus grading sheet (scores per assessment task),
//  - the simple attainment template (Student ID Number, Student Name, CLO1..),
//  - the old multi-course CLO_Attainments workbook sheet.

import * as XLSX from 'xlsx';

// The rows of the sheet to read from an uploaded file.
export function readSheetRows(file: Buffer): unknown[][] {
  // .xlsx is a zip ("PK") and .xls an OLE file; anything else is CSV or HTML
  // text, which has to be decoded as UTF-8 first or "ñ" comes out garbled.
  const binary =
    file.subarray(0, 2).toString('latin1') === 'PK' ||
    file.subarray(0, 4).toString('hex') === 'd0cf11e0';
  // raw: keep text such as ID numbers from being turned into dates.
  const wb = binary
    ? XLSX.read(file, { type: 'buffer', raw: true })
    : XLSX.read(file.toString('utf8').replace(/^\uFEFF/, ''), {
        type: 'string',
        raw: true,
      });
  const sheet =
    wb.Sheets['CLO_Attainments'] ??
    wb.Sheets['Grading Sheet'] ??
    wb.Sheets[wb.SheetNames[0]];
  if (!sheet) throw new SheetFormatError('The file has no sheets.');
  return XLSX.utils.sheet_to_json(sheet, { header: 1, defval: null });
}

export interface SheetScore {
  // null when the sheet doesn't name a course (it then belongs to the syllabus
  // chosen for the upload).
  courseCode: string | null;
  cloCode: string;
  score: number;
}

export interface SheetRow {
  studentNumber: string;
  name: string;
  scores: SheetScore[];
}

export interface ParsedSheet {
  layout: 'grading-sheet' | 'template' | 'workbook';
  // Course named in a grading sheet's title row, if any.
  titleCourseCode: string | null;
  courseCodes: string[];
  rows: SheetRow[];
}

export class SheetFormatError extends Error {}

type Row = unknown[];

const text = (v: unknown) =>
  typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '';

function cloCode(v: unknown): string | null {
  const m = text(v).match(/^CLO\s*(\d+)$/i);
  return m ? `CLO${m[1]}` : null;
}

// One CLO, or several for a task that counts toward each ("CLO1 + CLO2").
function cloCodes(v: unknown): string[] {
  const codes = text(v)
    .split('+')
    .map((part) => cloCode(part));
  return codes.length > 0 && codes.every(Boolean) ? (codes as string[]) : [];
}

function numberIn(v: unknown, max: number, where: string): number | null {
  if (text(v) === '') return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > max) {
    throw new SheetFormatError(
      `${where}: "${text(v)}" is not a score between 0 and ${max}.`,
    );
  }
  return n;
}

const isStudentHeader = (row: Row) =>
  /^(student id( number)?|id no\.?)$/i.test(text(row[0]));

// Student rows below a header, skipping blanks and stopping at a legend block.
function* studentRows(rows: Row[], start: number) {
  for (let i = start; i < rows.length; i++) {
    const row = rows[i] ?? [];
    const id = text(row[0]);
    if (/^legend$/i.test(id)) return;
    if (id) yield { row, id, line: i + 1 };
  }
}

function parseGradingSheet(rows: Row[], taskAt: number): ParsedSheet {
  const cloRow = rows[taskAt - 1] ?? [];
  const weightRow = rows[taskAt + 1] ?? [];
  const maxRow = rows[taskAt + 2] ?? [];
  const header = rows.findIndex((r, i) => i > taskAt && isStudentHeader(r));
  if (header < 0) {
    throw new SheetFormatError(
      'The grading sheet has no "Student ID Number" header row.',
    );
  }

  const tasksByClo = new Map<
    string,
    { col: number; weight: number; max: number; name: string }[]
  >();
  for (let c = 2; c < cloRow.length; c++) {
    const codes = cloCodes(cloRow[c]);
    if (codes.length === 0) continue;
    const max = Number(maxRow[c]);
    if (!(max > 0)) continue;
    // A task shared by several CLOs has one score and one weight per CLO
    // ("30 + 50"). The breakdown columns beside it are worked out from it and
    // are not read.
    const weights = text(weightRow[c]).split('+');
    codes.forEach((code, i) => {
      const task = {
        col: c,
        weight: Number(weights[codes.length > 1 ? i : 0]) || 0,
        max,
        name: text(rows[taskAt][c]),
      };
      tasksByClo.set(code, [...(tasksByClo.get(code) ?? []), task]);
    });
  }
  if (tasksByClo.size === 0) {
    throw new SheetFormatError(
      'The grading sheet has no assessment tasks assigned to a CLO.',
    );
  }
  for (const [code, tasks] of tasksByClo) {
    const total = tasks.reduce((sum, t) => sum + t.weight, 0);
    if (total !== 100) {
      throw new SheetFormatError(
        `The task weights under ${code} total ${total}%, not 100%. Fix them in the syllabus and download the grading sheet again.`,
      );
    }
  }

  const out: SheetRow[] = [];
  for (const { row, id, line } of studentRows(rows, header + 1)) {
    const scores: SheetScore[] = [];
    for (const [code, tasks] of tasksByClo) {
      const values = tasks.map((t) =>
        numberIn(row[t.col], t.max, `Row ${line}, ${t.name}`),
      );
      // Same rule as the sheet's own formula: a CLO with no marks at all has
      // no score; otherwise a missing task counts as zero.
      if (values.every((v) => v === null)) continue;
      const score = tasks.reduce(
        (sum, t, i) => sum + ((values[i] ?? 0) / t.max) * t.weight,
        0,
      );
      scores.push({
        courseCode: null,
        cloCode: code,
        score: Math.round(score * 100) / 100,
      });
    }
    out.push({ studentNumber: id, name: text(row[1]), scores });
  }

  const title = text(rows[0]?.[0]).split(' — ');
  return {
    layout: 'grading-sheet',
    titleCourseCode: title.length > 1 ? title[0].trim() : null,
    courseCodes: [],
    rows: out,
  };
}

function parseTemplate(rows: Row[], header: number): ParsedSheet {
  const cols = (rows[header] ?? [])
    .map((v, col) => ({ col, code: cloCode(v) }))
    .filter((c): c is { col: number; code: string } => c.code !== null);

  const out: SheetRow[] = [];
  for (const { row, id, line } of studentRows(rows, header + 1)) {
    const scores: SheetScore[] = [];
    for (const { col, code } of cols) {
      const score = numberIn(row[col], 100, `Row ${line}, ${code}`);
      if (score !== null) {
        scores.push({ courseCode: null, cloCode: code, score });
      }
    }
    out.push({ studentNumber: id, name: text(row[1]), scores });
  }
  return {
    layout: 'template',
    titleCourseCode: null,
    courseCodes: [],
    rows: out,
  };
}

// "Elective N (CODE)" column headings carry the real course code in parens.
function courseLabel(label: string): string {
  const m = label.match(/^Elective \d+ \(([^)]+)\)$/);
  return m ? m[1] : label;
}

// Course codes in row 3 (from column C), a CLO number per column in row 4.
function parseWorkbook(rows: Row[]): ParsedSheet {
  const courseRow = rows[2] ?? [];
  const cloRow = rows[3] ?? [];
  const width = Math.max(courseRow.length, cloRow.length);

  const cols: { col: number; courseCode: string; cloCode: string }[] = [];
  const courseCodes: string[] = [];
  let course: string | null = null;
  let index = 0;
  for (let c = 2; c < width; c++) {
    const label = text(courseRow[c]);
    if (label) {
      course = courseLabel(label);
      courseCodes.push(course);
      index = 0;
    }
    index += 1;
    const code = cloCode(cloRow[c]) ?? (index <= 3 ? `CLO${index}` : null);
    if (course && code) {
      cols.push({ col: c, courseCode: course, cloCode: code });
    }
  }
  if (courseCodes.length === 0) {
    throw new SheetFormatError(
      'Unrecognised sheet. Upload the syllabus grading sheet, the attainment template, or a CLO_Attainments sheet.',
    );
  }

  const out: SheetRow[] = [];
  for (const { row, id, line } of studentRows(rows, 5)) {
    const scores: SheetScore[] = [];
    for (const { col, courseCode, cloCode } of cols) {
      const score = numberIn(
        row[col],
        100,
        `Row ${line}, ${courseCode} ${cloCode}`,
      );
      if (score !== null) scores.push({ courseCode, cloCode, score });
    }
    out.push({ studentNumber: id, name: text(row[1]), scores });
  }
  return { layout: 'workbook', titleCourseCode: null, courseCodes, rows: out };
}

export function parseAttainmentSheet(rows: Row[]): ParsedSheet {
  const taskAt = rows.findIndex((r) => text(r?.[1]) === 'Assessment task');
  if (taskAt > 0) return parseGradingSheet(rows, taskAt);

  const header = rows.findIndex(
    (r) => isStudentHeader(r ?? []) && (r ?? []).some((v) => cloCode(v)),
  );
  if (header >= 0) return parseTemplate(rows, header);

  return parseWorkbook(rows);
}
