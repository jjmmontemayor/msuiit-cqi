import * as XLSX from 'xlsx';
import type { SyllabusData } from './syllabus.types';

export interface SheetStudent {
  studentNumber: string;
  name: string;
}

const BLANK_ROWS = 40;

// Excel rows (1-based) of the weight and max-score lines in the header block.
const R_WEIGHT = 6;
const R_MAX = 7;

function colName(index: number): string {
  return XLSX.utils.encode_col(index);
}

type Task = SyllabusData['tasks'][number];
type Clo = SyllabusData['clos'][number];

// A column of scores entered by the instructor, or a figure worked out from one.
//  - score: the task's score. A task that counts toward several CLOs is scored
//    once; `shared` lists those CLOs with their weight within each.
//  - part: that single score's points for one of those CLOs (score x points / max).
type Column =
  | { kind: 'score'; task: Task; clo: Clo; shared: { clo: Clo; weight: number }[] }
  | { kind: 'part'; task: Task; clo: Clo; points: number; weight: number; score: number };

// Left to right: each CLO's tasks in order. A task shared by several CLOs sits
// once, under its first CLO, followed by one breakdown column per CLO.
function columns(d: SyllabusData): Column[] {
  const out: Column[] = [];
  for (const clo of d.clos) {
    for (const task of d.tasks) {
      if (!task.included || task.cloId !== clo.id) continue;
      const links = (task.clos ?? [])
        .map((l) => ({ ...l, clo: d.clos.find((c) => c.id === l.cloId) }))
        .filter((l): l is typeof l & { clo: Clo } => !!l.clo);
      if (links.length < 2) {
        out.push({ kind: 'score', task, clo, shared: [] });
        continue;
      }
      const score = out.length;
      out.push({
        kind: 'score',
        task,
        clo,
        shared: links.map((l) => ({ clo: l.clo, weight: l.weight })),
      });
      for (const l of links) {
        out.push({
          kind: 'part',
          task,
          clo: l.clo,
          points: l.points,
          weight: l.weight,
          score,
        });
      }
    }
  }
  return out;
}

// The header cells above one column: [CLO, task, weight, max].
function heading(c: Column): [string, string, string | number, string | number] {
  if (c.kind === 'part') {
    return [`${c.clo.code} points`, `${c.task.name} → ${c.clo.code}`, c.weight, c.points];
  }
  if (c.shared.length > 0) {
    return [
      c.shared.map((s) => s.clo.code).join(' + '),
      c.task.name,
      c.shared.map((s) => s.weight).join(' + '),
      c.task.maxScore,
    ];
  }
  return [c.clo.code, c.task.name, c.task.weight, c.task.maxScore];
}

// Recorded but not counted toward any CLO: shown as plain columns at the end.
function uncountedTasks(d: SyllabusData) {
  return d.tasks.filter((t) => !t.included || !t.cloId);
}

function termLine(d: SyllabusData): string {
  const sem =
    d.term.semester === 'FIRST'
      ? '1st Semester'
      : d.term.semester === 'SECOND'
        ? '2nd Semester'
        : 'Summer';
  return (
    `A.Y. ${d.term.schoolYearStart}-${d.term.schoolYearEnd}, ${sem}` +
    (d.offering.section ? `   Section: ${d.offering.section}` : '') +
    (d.offering.instructorName
      ? `   Instructor: ${d.offering.instructorName}`
      : '')
  );
}

function studentRows(students: SheetStudent[]): SheetStudent[] {
  return students.length > 0
    ? students
    : Array.from({ length: BLANK_ROWS }, () => ({
        studentNumber: '',
        name: '',
      }));
}

// One workbook per offering: students down, the assessment tasks selected for
// each CLO across, then formulas for each CLO score, the weighted overall score
// and the equivalent grade (scale on the "Grade Scale" sheet).
export function buildGradingSheetXlsx(
  d: SyllabusData,
  students: SheetStudent[],
): Buffer {
  const ordered = columns(d);
  const extras = uncountedTasks(d);
  const taskStart = 2; // columns A, B = student number, name
  const cloCount = d.clos.length;
  const cloResultStart = taskStart + ordered.length;
  const overallCol = cloResultStart + cloCount;
  const gradeCol = overallCol + 1;
  const remarksCol = overallCol + 2;

  type Cell = string | number;
  const cloRow: Cell[] = ['', 'CLO'];
  const taskRow: Cell[] = ['', 'Assessment task'];
  const weightRow: Cell[] = ['', 'Weight within CLO (%)'];
  const maxRow: Cell[] = ['', 'Max score'];
  for (const col of ordered) {
    const [clo, task, weight, max] = heading(col);
    cloRow.push(clo);
    taskRow.push(task);
    weightRow.push(weight);
    maxRow.push(max);
  }
  // CLO result columns: the weight row carries each CLO's share of the overall score.
  for (const c of d.clos) {
    cloRow.push('');
    taskRow.push(`${c.code} score (%)`);
    weightRow.push(c.weight);
    maxRow.push('');
  }
  cloRow.push('', '', '');
  taskRow.push('Overall (%)', 'Equivalent grade', 'Remarks');
  weightRow.push('', '', '');
  maxRow.push('', '', '');
  for (const t of extras) {
    cloRow.push('Not counted');
    taskRow.push(t.name);
    weightRow.push('');
    maxRow.push(t.maxScore);
  }

  const aoa: Cell[][] = [
    [`${d.course.code} — ${d.course.title}`],
    [termLine(d)],
    [],
    cloRow,
    taskRow,
    weightRow,
    maxRow,
    ['Student ID Number', 'Student Name'],
  ];
  const rows = studentRows(students);
  const firstStudentRow = aoa.length; // 0-based
  for (const s of rows) aoa.push([s.studentNumber, s.name]);

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const cloWeightRange = `${colName(cloResultStart)}$${R_WEIGHT}:${colName(cloResultStart + Math.max(cloCount, 1) - 1)}$${R_WEIGHT}`;

  rows.forEach((_, i) => {
    const r = firstStudentRow + i + 1;
    // A breakdown column: the task's single score x this CLO's share of it.
    ordered.forEach((col, j) => {
      if (col.kind !== 'part') return;
      const own = colName(taskStart + j);
      const score = colName(taskStart + col.score);
      ws[`${own}${r}`] = {
        t: 's',
        v: '',
        f: `IF(COUNT(${score}${r})=0,"",${score}${r}/${score}$${R_MAX}*${own}$${R_MAX})`,
      };
    });
    d.clos.forEach((c, k) => {
      // Each task's share of the CLO: its score (or its points for this CLO)
      // over the max, times its weight within the CLO.
      const used = ordered
        .map((col, j) => ({ col, j }))
        .filter(({ col }) =>
          col.kind === 'part'
            ? col.clo.id === c.id && col.points > 0
            : col.clo.id === c.id && col.shared.length === 0,
        );
      if (used.length === 0) return;
      const sources = [
        ...new Set(
          used.map(({ col, j }) =>
            colName(taskStart + (col.kind === 'part' ? col.score : j)),
          ),
        ),
      ];
      const terms = used.map(({ j }) => {
        const x = colName(taskStart + j);
        return `N(${x}${r})/${x}$${R_MAX}*${x}$${R_WEIGHT}`;
      });
      ws[`${colName(cloResultStart + k)}${r}`] = {
        t: 's',
        v: '',
        f: `IF(COUNT(${sources.map((x) => x + r).join(',')})=0,"",${terms.join('+')})`,
      };
    });
    if (cloCount === 0) return;
    const first = colName(cloResultStart);
    const last = colName(cloResultStart + cloCount - 1);
    const overall = `${colName(overallCol)}${r}`;
    ws[overall] = {
      t: 's',
      v: '',
      f: `IF(COUNT(${first}${r}:${last}${r})=0,"",SUMPRODUCT(${first}${r}:${last}${r},${cloWeightRange})/SUM(${cloWeightRange}))`,
    };
    ws[`${colName(gradeCol)}${r}`] = {
      t: 's',
      v: '',
      f: `IF(${overall}="","",LOOKUP(${overall},'Grade Scale'!$A$2:$A${d.gradeScale.length + 1},'Grade Scale'!$C$2:$C${d.gradeScale.length + 1}))`,
    };
    ws[`${colName(remarksCol)}${r}`] = {
      t: 's',
      v: '',
      f: `IF(${overall}="","",IF(${overall}>=60,"Passed","Failed"))`,
    };
  });

  ws['!ref'] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: firstStudentRow + rows.length - 1, c: remarksCol + extras.length },
  });
  ws['!cols'] = [
    { wch: 18 },
    { wch: 30 },
    ...Array.from({ length: ordered.length + cloCount + 3 + extras.length }, () => ({
      wch: 14,
    })),
  ];

  // Ascending minimums so the sheet's LOOKUP can find the grade.
  const scale = XLSX.utils.aoa_to_sheet([
    ['Minimum rate (%)', 'Range', 'Equivalent grade'],
    ...[...d.gradeScale]
      .sort((a, b) => a.min - b.min)
      .map((r) => [
        r.min,
        r.min === 0 ? `below ${r.max}` : `${r.min} - ${r.max}`,
        Number(r.grade),
      ]),
  ]);
  scale['!cols'] = [{ wch: 18 }, { wch: 20 }, { wch: 18 }];

  const wb = XLSX.utils.book_new();
  // Formula cells carry empty cached values; have Excel recalculate on open.
  wb.Workbook = { CalcPr: { fullCalcOnLoad: true } } as XLSX.WorkBook['Workbook'];
  XLSX.utils.book_append_sheet(wb, ws, 'Grading Sheet');
  XLSX.utils.book_append_sheet(wb, scale, 'Grade Scale');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}

// Same layout as the workbook, values only (no formulas).
export function buildGradingSheetCsv(
  d: SyllabusData,
  students: SheetStudent[],
): string {
  const ordered = columns(d).map((col) => ({ col, head: heading(col) }));
  const extras = uncountedTasks(d);
  const csv = (s: string | number) => {
    const v = String(s);
    return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  };
  const line = (cells: (string | number)[]) => cells.map(csv).join(',');
  const lines = [
    line([`${d.course.code} — ${d.course.title}`]),
    line([termLine(d)]),
    line(['', 'CLO', ...ordered.map((o) => o.head[0]), ...extras.map(() => 'Not counted')]),
    line(['', 'Assessment task', ...ordered.map((o) => o.head[1]), ...extras.map((t) => t.name)]),
    line(['', 'Weight within CLO (%)', ...ordered.map((o) => o.head[2]), ...extras.map(() => '')]),
    line(['', 'Max score', ...ordered.map((o) => o.head[3]), ...extras.map((t) => t.maxScore)]),
    line([
      '',
      'CLO weight in overall (%)',
      ...d.clos.map((c) => `${c.code}=${c.weight}`),
    ]),
    line(['Student ID Number', 'Student Name', ...ordered.map((o) => o.head[1]), ...extras.map((t) => t.name)]),
  ];
  for (const s of studentRows(students)) {
    lines.push(line([s.studentNumber, s.name]));
  }
  return lines.join('\r\n');
}
