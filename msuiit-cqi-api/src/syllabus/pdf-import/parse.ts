import type { Piece } from './extract';

// What a syllabus PDF is read into. Everything is optional or empty when the
// PDF does not have it; `warnings` says what could not be read.
export interface ParsedSyllabus {
  info: {
    code?: string;
    title?: string;
    description?: string;
    credits?: number;
    modality?: string;
    prerequisites?: string;
    academicYear?: string; // "2026 - 2027"
    semester?: number; // 1, 2 (3 = summer)
  };
  clos: { code: string; description: string }[];
  blueprint: {
    cloCode: string;
    taxonomy?: string;
    evidence?: string;
    weight?: number;
    tasks: { name: string; weight: number; evidence?: string }[];
  }[];
  plan: {
    weeks: number;
    topics: string;
    lessonOutcomes: string[];
    cloCodes: string[];
    methodology: string[];
    resources: string[];
    assessment: string[];
  }[];
  gradeScale: { min: number; max: string; grade: string }[];
  references: string[];
  signatories: { preparedBy?: string; reviewedBy?: string; approvedBy?: string };
  warnings: string[];
}

interface Line {
  page: number;
  y: number;
  pieces: Piece[];
  text: string;
}

const BULLET = /^[●•▪◦·\-–]$/;
const BULLET_START = /^[●•▪◦·]\s*/;
const MARK = /^[✓✔✅☑√]$/;

const clean = (s: string) =>
  s
    .replace(/\s+/g, ' ')
    .replace(/([A-Za-z])- ([a-z])/g, '$1-$2')
    .trim();

// ---------------------------------------------------------------- lines ----

function toLines(pieces: Piece[], tol = 3): Line[] {
  const sorted = [...pieces].sort((a, b) => a.page - b.page || a.y - b.y || a.x - b.x);
  const lines: Line[] = [];
  for (const p of sorted) {
    const last = lines[lines.length - 1];
    if (last && last.page === p.page && Math.abs(last.y - p.y) <= tol) {
      last.pieces.push(p);
    } else {
      lines.push({ page: p.page, y: p.y, pieces: [p], text: '' });
    }
  }
  for (const l of lines) {
    l.pieces.sort((a, b) => a.x - b.x);
    l.text = l.pieces.map((p) => p.text).join(' ');
  }
  return lines;
}

// Page headers and footers repeat at the same height on most pages; drop them.
function dropRepeated(pieces: Piece[]): Piece[] {
  const pages = new Set(pieces.map((p) => p.page)).size;
  if (pages < 3) return pieces;
  const rows = new Map<number, Set<number>>();
  for (const p of pieces) {
    if (p.y > 110 && p.y < p.pageHeight - 70) continue;
    const key = Math.round(p.y / 4);
    (rows.get(key) ?? rows.set(key, new Set()).get(key)!).add(p.page);
  }
  const repeated = new Set(
    [...rows].filter(([, set]) => set.size >= pages * 0.6).map(([y]) => y),
  );
  return pieces.filter((p) => {
    const margin = p.y <= 110 || p.y >= p.pageHeight - 70;
    if (!margin) return true;
    if (repeated.has(Math.round(p.y / 4))) return false;
    // A lone page number in the bottom margin.
    return !(p.y >= p.pageHeight - 70 && /^\d{1,3}$/.test(p.text));
  });
}

// ------------------------------------------------------------- sections ----

type SectionName =
  | 'info'
  | 'clos'
  | 'align'
  | 'blueprint'
  | 'plan'
  | 'grading'
  | 'references'
  | 'policies'
  | 'changes'
  | 'approval';

const HEADINGS: [SectionName, RegExp][] = [
  ['info', /course information/i],
  ['align', /alignment/i],
  ['clos', /learning outcomes/i],
  ['blueprint', /assessment blueprint/i],
  ['plan', /learning plan/i],
  ['grading', /grading system/i],
  ['references', /references/i],
  ['policies', /policies/i],
  ['changes', /changes from|revision history/i],
  ['approval', /approval/i],
];

interface Section {
  name: SectionName;
  from: { page: number; y: number };
  to: { page: number; y: number };
}

function findSections(lines: Line[]): Section[] {
  const found: Omit<Section, 'to'>[] = [];
  for (const l of lines) {
    const m = /^(\d+)\.\s*(.+)$/.exec(l.text);
    if (!m || l.pieces[0].x > 90) continue;
    const hit = HEADINGS.find(([, re]) => re.test(m[2]));
    if (hit) found.push({ name: hit[0], from: { page: l.page, y: l.y } });
  }
  return found.map((s, i) => ({
    ...s,
    to: found[i + 1]?.from ?? { page: 9999, y: 0 },
  }));
}

const before = (
  a: { page: number; y: number },
  b: { page: number; y: number },
) => a.page < b.page || (a.page === b.page && a.y < b.y);

const inSection = (s: Section, p: { page: number; y: number }) =>
  !before(p, s.from) && before(p, s.to);

// ----------------------------------------------------------------- info ----

const FIELDS: [string, RegExp][] = [
  ['code', /^Course Code\s*:?/i],
  ['title', /^Course Title\s*:?/i],
  ['description', /^Description\s*:?/i],
  ['credits', /^Credits\s*:?/i],
  ['modality', /^Modality\s*:?/i],
  ['contact', /^Contact Hours\s*:?/i],
  ['prereq', /^Pre-?requisite/i],
  ['term', /^A\.Y\./i],
];

// The course information table has labels on the left and values on the right.
// A label can sit in the middle of its (tall) value, so values are found by
// the rows around them rather than by reading line by line.
function parseInfo(pieces: Piece[]): ParsedSyllabus['info'] {
  const labels = new Map<string, Piece>();
  for (const [key, re] of FIELDS) {
    const hit = pieces.find((p) => re.test(p.text) && p.x < 200);
    if (hit) labels.set(key, hit);
  }
  const code = labels.get('code');
  if (!code) return {};
  const valueX = Math.min(
    ...pieces
      .filter((p) => Math.abs(p.y - code.y) <= 3 && p.x > code.x + code.w - 2)
      .map((p) => p.x),
  );
  if (!Number.isFinite(valueX)) return {};
  const labelPieces = new Set(labels.values());
  const right = toLines(
    pieces.filter((p) => p.x >= valueX - 6 && !labelPieces.has(p) && !/^(Pre-?requisite\s*\/?|Co-?requisite\s*:?)$/i.test(p.text)),
  );
  const rowKeys = ['code', 'title', 'credits', 'modality', 'contact', 'prereq', 'term'].filter(
    (k) => labels.has(k),
  );
  const ys = rowKeys.map((k) => ({ key: k, y: labels.get(k)!.y })).sort((a, b) => a.y - b.y);
  const out: Record<string, string[]> = {};
  const title = labels.get('title');
  const credits = labels.get('credits');
  for (const line of right) {
    let key: string | undefined;
    if (title && credits && line.y > title.y + 3 && line.y < credits.y - 3) {
      key = 'description';
    } else {
      key = [...ys].reverse().find((r) => line.y >= r.y - 3)?.key;
    }
    if (key) (out[key] ??= []).push(line.text);
  }
  const val = (k: string) => clean((out[k] ?? []).join(' '));
  const info: ParsedSyllabus['info'] = {};
  if (val('code')) info.code = val('code');
  if (val('title')) info.title = val('title');
  if (val('description')) info.description = val('description');
  const credit = /(\d+(?:\.\d+)?)/.exec(val('credits'));
  if (credit) info.credits = Math.round(Number(credit[1]));
  if (val('modality')) info.modality = val('modality');
  const pre = val('prereq');
  if (pre && !/^none\.?$/i.test(pre)) info.prerequisites = pre;
  const term = val('term');
  const ay = /(\d{4})\s*[-–]\s*(\d{4})/.exec(term);
  if (ay) info.academicYear = `${ay[1]} - ${ay[2]}`;
  const sem = /(?:semester|term|sem)\s*(\d)/i.exec(term);
  if (sem) info.semester = Number(sem[1]);
  else if (/summer|mid-?year/i.test(term)) info.semester = 3;
  return info;
}

// ----------------------------------------------------------------- CLOs ----

function parseClos(text: string): ParsedSyllabus['clos'] {
  const flat = text.replace(/\s+/g, ' ');
  const re = /(?:^|\s)CLO\s*(\d+)\s*[:.\-–]\s*/g;
  const marks = [...flat.matchAll(re)];
  return marks.map((m, i) => {
    const start = (m.index ?? 0) + m[0].length;
    const end = marks[i + 1]?.index ?? flat.length;
    return { code: `CLO${m[1]}`, description: flat.slice(start, end).trim() };
  });
}

// ---------------------------------------------------------- grade scale ----

function parseGradeScale(text: string): ParsedSyllabus['gradeScale'] {
  const bands: ParsedSyllabus['gradeScale'] = [];
  // "98 – 100   1.00   80 – 82   2.50" and "below 75   5.00".
  const pair = /(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s+([1-5]\.\d{2})/g;
  for (const m of text.matchAll(pair)) {
    bands.push({ min: Number(m[1]), max: m[2], grade: m[3] });
  }
  const below = /below\s+(\d+(?:\.\d+)?)\s*%?\s+(5\.00)/i.exec(text);
  if (bands.length > 0 && below) {
    bands.push({ min: 0, max: below[1], grade: below[2] });
  }
  if (bands.length >= 5) {
    return bands.sort((a, b) => b.min - a.min).map((b, i, all) => ({
      min: b.min,
      max: i === 0 ? '' : b.max,
      grade: b.grade,
      ...(all.length ? {} : {}),
    }));
  }
  return [];
}

// A scale written as one column of ranges next to one column of grades.
function parseColumnGradeScale(pieces: Piece[]): ParsedSyllabus['gradeScale'] {
  // Side-by-side blocks of the table read one after the other.
  const half = Math.max(...pieces.map((p) => p.x)) / 2;
  const ordered: { text: string }[] = [];
  let carry = '';
  for (const side of [(p: Piece) => p.x < half, (p: Piece) => p.x >= half]) {
    for (const p of pieces.filter(side).sort((x, y) => x.page - y.page || x.y - y.y || x.x - y.x)) {
      const text = (carry + ' ' + p.text).trim();
      carry = /[-–]$/.test(text) ? text : '';
      if (!carry) ordered.push({ text });
    }
  }
  const ranges: { min: number; max: string }[] = [];
  const grades: string[] = [];
  for (const p of ordered) {
    const t = p.text.trim();
    let m = /^(\d+(?:\.\d+)?)\s*%?\s*[-–]\s*<?\s*(\d+(?:\.\d+)?)\s*%?$/.exec(t);
    if (m) {
      ranges.push({ min: Number(m[1]), max: m[2] });
      continue;
    }
    m = /^(\d+(?:\.\d+)?)\s*%$/.exec(t);
    if (m) {
      ranges.push({ min: Number(m[1]), max: '' });
      continue;
    }
    if (/^below\s+\d+/i.test(t)) {
      ranges.push({ min: 0, max: /(\d+(?:\.\d+)?)/.exec(t)![1] });
      continue;
    }
    if (/^[1-5]\.\d{2}$/.test(t)) grades.push(t);
  }
  if (ranges.length < 5 || ranges.length !== grades.length) return [];
  return ranges.map((r, i) => ({
    min: r.min,
    max: i === 0 ? '' : r.max || String(ranges[i - 1].min),
    grade: grades[i],
  }));
}

// --------------------------------------------------- items and bullets ----

// Lines of one table cell into items: a bullet, or "Label :", starts a new one.
function cellItems(pieces: Piece[]): string[] {
  const items: string[] = [];
  for (const line of toLines(pieces)) {
    let text = line.text.trim();
    const bullet = BULLET.test(line.pieces[0].text) || BULLET_START.test(text);
    text = text.replace(BULLET_START, '').replace(/^[-–]\s+/, '');
    const labelled = /^[A-Z][A-Za-z ]{2,24}\s:\s/.test(text);
    if (bullet || labelled || items.length === 0) items.push(text);
    else items[items.length - 1] += ' ' + text;
  }
  return items.map((i) => clean(i).replace(/\s+([,;:)])/g, '$1')).filter(Boolean);
}

const cellText = (pieces: Piece[]) =>
  clean(toLines(pieces).map((l) => l.text).join(' '));

// ----------------------------------------------------------- bands/rows ----

// Splits table content into rows. Rows are told apart by the white space
// between them when the table has any (week and percentage cells may then sit
// in the middle of their row); otherwise by where each row's anchor starts
// (cells are then top-aligned).
function rowBands(content: Piece[], anchors: Piece[]): Piece[][] {
  const sorted = [...content].sort((a, b) => a.y - b.y);
  const bands: Piece[][] = [];
  let end = -Infinity;
  for (const p of sorted) {
    if (bands.length === 0 || p.y - p.h - end > 5) bands.push([]);
    bands[bands.length - 1].push(p);
    end = Math.max(end, p.y);
  }
  const holding = bands.filter((b) => b.some((p) => anchors.includes(p)));
  const clean1 = holding.every(
    (b) => b.filter((p) => anchors.includes(p)).length === 1,
  );
  if (clean1 && holding.length === anchors.length) return bands;
  const tops = [...anchors].sort((a, b) => a.y - b.y).map((a) => a.y - 5);
  const rows: Piece[][] = [[]];
  for (const p of sorted) {
    const idx = tops.filter((t) => p.y >= t).length;
    while (rows.length <= idx) rows.push([]);
    rows[idx].push(p);
  }
  return rows;
}

// Leftmost frequent x at or around a header's x: where its cells really start.
function snap(hx: number, content: Piece[], lo = 40, hi = 14): number {
  const counts = new Map<number, number>();
  for (const p of content) {
    if (MARK.test(p.text)) continue;
    const x = Math.round(p.x);
    counts.set(x, (counts.get(x) ?? 0) + 1);
  }
  const hits = [...counts]
    .filter(([x, n]) => n >= 2 && x >= hx - lo && x <= hx + hi)
    .map(([x]) => x)
    .sort((a, b) => a - b);
  return hits[0] ?? hx;
}

// --------------------------------------------------------- learning plan ----

interface PlanGeometry {
  week: number;
  topics: number;
  llo: number;
  marksFrom: number;
  clo: { n: number; x: number }[];
  teaching: number;
  resources: number;
  assessment: number;
}

function planHeader(page: Piece[]): { geo: Omit<PlanGeometry, never>; bottom: number } | null {
  const week = page.find((p) => /^Week$/i.test(p.text) && p.x < 120);
  if (!week) return null;
  const band = page.filter((p) => p.y >= week.y - 40 && p.y <= week.y + 60);
  const first = (re: RegExp, min = -Infinity) =>
    band.filter((p) => re.test(p.text) && p.x > min).sort((a, b) => a.x - b.x)[0];
  const topics = first(/^Topics$/i);
  const llo = first(/^Lesson/i);
  const teaching = first(/^Teaching/i);
  const resources = first(/Resources$/i);
  const assessment = band
    .filter((p) => /^Assessment$/i.test(p.text) && p.x > (resources?.x ?? 0))
    .sort((a, b) => b.x - a.x)[0];
  if (!topics || !teaching || !resources || !assessment) return null;

  // CLO sub-headings: "CLO1" in one piece, or "CLO" with the number below it.
  const clo: { n: number; x: number }[] = [];
  let bottom = week.y + 20;
  for (const p of band) {
    if (p.x < (llo?.x ?? topics.x) || p.x >= teaching.x - 4) continue;
    const m = /^CLO\s?(\d+)$/i.exec(p.text);
    if (m) {
      clo.push({ n: Number(m[1]), x: p.x + p.w / 2 });
      bottom = Math.max(bottom, p.y);
    } else if (/^\d$/.test(p.text)) {
      const label = band.find(
        (q) => /^CLO$/i.test(q.text) && Math.abs(q.x - p.x) < 16 && q.y < p.y,
      );
      if (label) {
        clo.push({ n: Number(p.text), x: p.x + p.w / 2 });
        bottom = Math.max(bottom, p.y);
      }
    }
  }
  clo.sort((a, b) => a.x - b.x);
  return {
    geo: {
      week: week.x,
      topics: topics.x,
      llo: llo?.x ?? topics.x + 100,
      marksFrom: clo.length ? clo[0].x - 14 : teaching.x - 4,
      clo,
      teaching: teaching.x,
      resources: resources.x,
      assessment: assessment.x,
    },
    bottom,
  };
}

function parsePlan(pieces: Piece[], warnings: string[]): ParsedSyllabus['plan'] {
  const pages = [...new Set(pieces.map((p) => p.page))].sort((a, b) => a - b);
  type Row = Record<'week' | 'topics' | 'llo' | 'marks' | 'teach' | 'res' | 'ass', Piece[]>;
  const rows: Row[] = [];
  let geo: PlanGeometry | null = null;
  const newRow = (): Row => ({
    week: [], topics: [], llo: [], marks: [], teach: [], res: [], ass: [],
  });

  for (const pg of pages) {
    const page = pieces.filter((p) => p.page === pg);
    const header = planHeader(page);
    let top = 0;
    if (header) {
      top = header.bottom + 2;
    } else {
      top = Math.min(...page.map((p) => p.y)) - 1;
    }
    const content = page.filter((p) => p.y > top && !/^(Week|Topics)$/i.test(p.text));
    if (!content.length) continue;
    if (header) {
      // Cells start a little left of their (centred) headings.
      const g = header.geo;
      geo = {
        ...g,
        week: snap(g.week, content, 20, 28),
        topics: snap(g.topics, content),
        llo: snap(g.llo, content),
        teaching: snap(g.teaching, content),
        resources: snap(g.resources, content),
        assessment: snap(g.assessment, content),
      };
    }
    if (!geo) continue;
    const g = geo;
    const inWeekCol = (p: Piece) => p.x < g.topics - 4;
    const anchors = content.filter(
      (p) => inWeekCol(p) && /^\d+(\s*[-–]\s*\d+)?$/.test(p.text),
    );
    // Anything else in the week column is stray; keep only anchors there.
    const body = content.filter((p) => !inWeekCol(p) || anchors.includes(p));
    for (const band of rowBands(body, anchors)) {
      const hasWeek = band.some((p) => anchors.includes(p));
      if (!hasWeek && rows.length === 0) continue;
      const row = hasWeek ? newRow() : rows[rows.length - 1];
      if (hasWeek) rows.push(row);
      for (const p of band) {
        if (anchors.includes(p)) row.week.push(p);
        else if (MARK.test(p.text)) row.marks.push(p);
        else if (p.x < g.llo - 4) row.topics.push(p);
        else if (p.x < g.marksFrom) row.llo.push(p);
        else if (p.x < g.teaching - 4) row.marks.push(p);
        else if (p.x < g.resources - 4) row.teach.push(p);
        else if (p.x < g.assessment - 4) row.res.push(p);
        else row.ass.push(p);
      }
    }
  }
  if (rows.length === 0) {
    warnings.push('The weekly learning plan table could not be read.');
    return [];
  }

  const clo = geo!.clo;
  return rows.map((r) => {
    const range = /^(\d+)(?:\s*[-–]\s*(\d+))?$/.exec(cellText(r.week))!;
    const weeks = range[2] ? Math.max(1, Number(range[2]) - Number(range[1]) + 1) : 1;
    // Marks sit under a CLO heading; match the nearest heading by position.
    const cloCodes = [
      ...new Set(
        r.marks
          .filter((m) => MARK.test(m.text))
          .map((m) => {
            const nearest = [...clo].sort(
              (a, b) => Math.abs(a.x - (m.x + m.w / 2)) - Math.abs(b.x - (m.x + m.w / 2)),
            )[0];
            return nearest ? `CLO${nearest.n}` : '';
          })
          .filter(Boolean),
      ),
    ].sort();
    const lloText = cellText(r.llo);
    const outcomes = /LLO\s*\d+\s*[:.]/i.test(lloText)
      ? lloText.split(/LLO\s*\d+\s*[:.]\s*/i).map(clean).filter(Boolean)
      : lloText
        ? [lloText]
        : [];
    return {
      weeks,
      topics: subTopics(r.topics),
      lessonOutcomes: outcomes,
      cloCodes,
      methodology: cellItems(r.teach),
      resources: cellItems(r.res),
      assessment: cellItems(r.ass),
    };
  });
}

// Topic text with its "- sub topic" lines folded in after a colon.
function subTopics(pieces: Piece[]): string {
  const lines = toLines(pieces).map((l) => l.text.trim());
  const main: string[] = [];
  const subs: string[] = [];
  for (const l of lines) {
    if (/^[-–]\s+/.test(l)) subs.push(l.replace(/^[-–]\s+/, ''));
    else if (subs.length) subs[subs.length - 1] += ' ' + l;
    else main.push(l);
  }
  const head = clean(main.join(' '));
  const subText = subs.map(clean).filter(Boolean);
  return subText.length ? `${head}: ${subText.join('; ')}` : head;
}

// ------------------------------------------------------------- blueprint ----

function parseBlueprint(pieces: Piece[], warnings: string[]): ParsedSyllabus['blueprint'] {
  const pages = [...new Set(pieces.map((p) => p.page))].sort((a, b) => a - b);
  type Row = { tax: Piece[]; task: Piece[]; evid: Piece[]; weight: Piece; cloWeight?: Piece };
  const rows: Row[] = [];
  const cloWeights: number[] = [];
  let geo: { tax: number; task: number; evid: number; w1: number; w2: number } | null = null;
  let done = false;

  for (const pg of pages) {
    if (done) break;
    let page = pieces.filter((p) => p.page === pg);
    const total = page.find((p) => /^TOTAL/i.test(p.text));
    if (total) {
      page = page.filter((p) => p.y < total.y - 2);
      done = true;
    }
    // The header block ends where the first row of data begins.
    const percents = page.filter((p) => /^\d+%$/.test(p.text));
    const firstPct = percents.length ? Math.min(...percents.map((p) => p.y)) : Infinity;
    const header = page.filter((p) =>
      /^(Weight|Taxonomy|Rubric\/Evidence|Tool\/Task)$/i.test(p.text),
    );
    const HEAD =
      /^(CLO|Learning|Outcome|Description|Taxonomy|Primary|Assessment|Tool\/Task|Rubric\/Evidence|Reference|Weight|Task|\(CLO\)|\(Assessm|ent Task\)|Learning Outcome)$/i;
    const headerPieces = page.filter((p) => HEAD.test(p.text) && p.y < firstPct);
    const top = headerPieces.length
      ? Math.max(...headerPieces.map((p) => p.y)) + 1
      : Math.min(...page.map((p) => p.y)) - 1;
    const content = page.filter((p) => p.y > top);
    if (!content.length) continue;
    const pct = content.filter((p) => /^\d+%$/.test(p.text));
    if (header.length && pct.length) {
      const xs = [...new Set(pct.map((p) => Math.round(p.x / 8)))].sort((a, b) => a - b);
      const colX = (k: number) => {
        const m = pct.filter((p) => Math.round(p.x / 8) === xs[k]);
        return Math.min(...m.map((p) => p.x));
      };
      const w1 = colX(0);
      const w2 = xs.length > 1 ? colX(xs.length - 1) : Infinity;
      const taxH = header.find((h) => /^Taxonomy$/i.test(h.text));
      const taskH = page
        .filter((p) => /^(Primary|Tool\/Task|Assessment)$/i.test(p.text) && p.x < w1 - 20 && p.y < top + 2 && p.y >= (taxH?.y ?? 0) - 25)
        .sort((a, b) => a.x - b.x)[0];
      const evidH = header.find((h) => /^Rubric\/Evidence$/i.test(h.text));
      if (taxH && taskH && evidH) {
        geo = {
          tax: snap(taxH.x, content, 40, 6),
          task: snap(taskH.x, content, 45, 6),
          evid: snap(evidH.x, content, 40, 6),
          w1,
          w2,
        };
      }
    }
    if (!geo) continue;
    const g = geo;
    const body = content.filter((p) => p.x >= g.tax - 4);
    const anchors = body.filter((p) => /^\d+%$/.test(p.text) && p.x >= g.w1 - 6 && p.x < g.w2 - 6);
    const cloW = body.filter((p) => /^\d+%$/.test(p.text) && p.x >= g.w2 - 6);
    for (const w of cloW) cloWeights.push(Number(w.text.replace('%', '')));
    const text = body.filter((p) => !/^\d+%$/.test(p.text));
    for (const band of rowBands([...text, ...anchors], anchors)) {
      const anchor = band.find((p) => anchors.includes(p));
      if (!anchor) {
        const last = rows[rows.length - 1];
        if (!last) continue;
        for (const p of band) {
          if (p.x < g.task - 4) last.tax.push(p);
          else if (p.x < g.evid - 4) last.task.push(p);
          else if (p.x < g.w1 - 6) last.evid.push(p);
        }
        continue;
      }
      const row: Row = { tax: [], task: [], evid: [], weight: anchor };
      for (const p of band) {
        if (p === anchor) continue;
        if (p.x < g.task - 4) row.tax.push(p);
        else if (p.x < g.evid - 4) row.task.push(p);
        else if (p.x < g.w1 - 6) row.evid.push(p);
      }
      rows.push(row);
    }
  }
  if (rows.length === 0) {
    warnings.push('The assessment blueprint table could not be read.');
    return [];
  }

  // Tasks follow their CLO in order; a CLO's tasks add up to 100 percent.
  const out: ParsedSyllabus['blueprint'] = [];
  let sum = 0;
  let current: ParsedSyllabus['blueprint'][number] | null = null;
  for (const r of rows) {
    if (!current || sum >= 100) {
      current = { cloCode: `CLO${out.length + 1}`, tasks: [] };
      out.push(current);
      sum = 0;
    }
    const weight = Number(r.weight.text.replace('%', ''));
    const tax = cellText(r.tax);
    const evidence = cellText(r.evid);
    if (tax && !current.taxonomy) current.taxonomy = tax;
    if (evidence && !current.evidence) current.evidence = evidence;
    current.tasks.push({ name: cellText(r.task), weight, evidence: evidence || undefined });
    sum += weight;
  }
  out.forEach((c, i) => {
    if (cloWeights[i] != null) c.weight = cloWeights[i];
  });
  return out;
}

// ------------------------------------------------- references / people ----

function parseReferences(lines: Line[]): string[] {
  const items: string[] = [];
  for (const l of lines) {
    const t = l.text.trim();
    const bullet = BULLET.test(l.pieces[0].text) || BULLET_START.test(t);
    const numbered = /^\d+\.\s+\S/.test(t);
    if (bullet) items.push(t.replace(BULLET_START, '').trim());
    else if (numbered) items.push(t.replace(/^\d+\.\s+/, ''));
    else if (items.length && !/^(Textbooks?|Online Resources?|Other .*|Journals?)$/i.test(t))
      items[items.length - 1] += ' ' + t;
  }
  return items.map(clean).filter(Boolean);
}

function parseSignatories(lines: Line[]): ParsedSyllabus['signatories'] {
  const at = lines.findIndex((l) => /Prepared by/i.test(l.text));
  if (at < 0) return {};
  const names = lines
    .slice(at + 1, at + 4)
    .find((l) => /[A-Za-z]{3}/.test(l.text.replace(/_/g, '')) && !/Member|Chair|Dean|Coordinator|Director/i.test(l.text));
  if (!names) return {};
  // Names sit in columns separated by wide gaps (and blank underscores).
  const found = names.pieces
    .map((p) => clean(p.text.replace(/_+/g, ' ')))
    .filter((s) => /[A-Za-z]{3}/.test(s));
  const out: ParsedSyllabus['signatories'] = {};
  if (found[0]) out.preparedBy = found[0];
  if (found.length === 3) out.reviewedBy = found[1];
  if (found.length >= 2) out.approvedBy = found[found.length - 1];
  return out;
}

// ------------------------------------------------------------------ main ----

export function parseSyllabus(allPieces: Piece[]): ParsedSyllabus {
  const warnings: string[] = [];
  const pieces = dropRepeated(allPieces);
  const lines = toLines(pieces);
  const sections = findSections(lines);
  const sec = (name: SectionName) => sections.filter((s) => s.name === name);
  const linesOf = (...names: SectionName[]) =>
    lines.filter((l) => sections.some((s) => names.includes(s.name) && inSection(s, l)) && !HEADINGS.some(([n, re]) => names.includes(n) && /^\d+\./.test(l.text) && re.test(l.text)));
  const piecesOf = (name: SectionName) =>
    pieces.filter((p) => sec(name).some((s) => inSection(s, p)));

  const result: ParsedSyllabus = {
    info: {},
    clos: [],
    blueprint: [],
    plan: [],
    gradeScale: [],
    references: [],
    signatories: {},
    warnings,
  };
  if (sections.length === 0) {
    warnings.push('This does not look like a syllabus: no numbered sections were found.');
    return result;
  }

  result.info = parseInfo(piecesOf('info').filter((p) => !/^\d+\.$/.test(p.text) && !/course information/i.test(p.text)));
  if (!result.info.code) warnings.push('The course code was not found.');
  result.clos = parseClos(linesOf('clos').map((l) => l.text).join(' '));
  if (result.clos.length === 0) warnings.push('No course learning outcomes were found.');

  const gradeLines = linesOf('blueprint', 'grading');
  const pairs = parseGradeScale(gradeLines.map((l) => l.text).join('\n'));
  result.gradeScale =
    pairs.length > 0
      ? pairs
      : parseColumnGradeScale(piecesOf('grading'));

  result.references = parseReferences(linesOf('references'));
  result.signatories = parseSignatories(linesOf('approval'));
  result.blueprint = parseBlueprint(piecesOf('blueprint'), warnings);
  result.plan = parsePlan(piecesOf('plan'), warnings);
  return result;
}
