import { esc } from '../syllabus/typst.util';
import { CYCLE_LABELS, cell, multiline, reportHeader } from './typst-report';

// The program-level CQI report as Typst markup, following bscs/Program CQI.pdf.

export interface IndicatorCourseRow {
  courseCode: string;
  courseTitle: string;
  methods: string[];
  benchmarkScore: number;
  targetPercentage: number;
  assessed: number;
  reached: number;
  percentage: number | null;
  targetMet: boolean | null;
  meanScore: number | null;
}

export interface ProgramOutcome {
  ploId: string;
  code: string;
  description: string;
  indicators: {
    code: string;
    description: string;
    // Empty when no CLO is mapped to the indicator.
    courses: IndicatorCourseRow[];
  }[];
  analysis: string | null;
  recommendation: string | null;
}

export interface ProgramCqiDocument {
  programName: string;
  department: string | null;
  college: string | null;
  startYear: number;
  endYear: number;
  population: number;
  cycle: string;
  previousChanges: string | null;
  assessmentRevisions: string | null;
  outcomes: ProgramOutcome[];
  approval: { name: string | null; date: string | null }[];
}

export const resultText = (r: IndicatorCourseRow) =>
  r.percentage === null
    ? 'No scores in this period.'
    : `${r.percentage}% of students (${r.reached} of ${r.assessed}) achieved the standard. ${r.targetMet ? 'The target was met.' : 'The target was not met.'}`;

const isAssessed = (o: ProgramOutcome) =>
  o.indicators.some((i) => i.courses.length > 0);

function formatDate(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(date.getTime())
    ? esc(iso)
    : date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        timeZone: 'UTC',
      });
}

function outcomeSection(o: ProgramOutcome): string {
  const rows = o.indicators.flatMap((pi) => {
    const label = `[*${esc(pi.code)}:* ${multiline(pi.description)}]`;
    if (pi.courses.length === 0) {
      return [`${label}, [—], [—], [—], [Not assessed.]`];
    }
    return pi.courses.map((c, i) => {
      const target = `${c.targetPercentage}% of students get a score of at least ${c.benchmarkScore}.`;
      const cells = `${cell(`${c.courseCode} ${c.courseTitle}`)}, ${cell(c.methods.join('\n'), '—')}, ${cell(target)}, ${cell(resultText(c))}`;
      return i === 0
        ? `table.cell(rowspan: ${pi.courses.length})${label}, ${cells}`
        : cells;
    });
  });

  return `== Program Learning Outcome ${esc(o.code.replace(/^PLO\s*/i, ''))}

${multiline(o.description)}

#table(
  columns: (1.4fr, 1fr, 1fr, 1fr, 1.2fr),
  table.header([*Performance Indicators*], [*Key Courses*], [*Assessment Methods*], [*Benchmark and Target*], [*Results*]),
  ${rows.join(',\n  ') || '[—], [—], [—], [—], [No performance indicators defined.]'}
)
#text(size: 8pt)[(The supporting data and computations are in the appendix.)]

*Analysis:*

${multiline(o.analysis) || '#v(1.5em)'}

*Recommendation for Improvements:*

${multiline(o.recommendation) || '#v(1.5em)'}
`;
}

function appendix(outcomes: ProgramOutcome[]): string {
  const rows = outcomes.flatMap((o) =>
    o.indicators.flatMap((pi) =>
      pi.courses
        .filter((c) => c.percentage !== null)
        .map(
          (c) =>
            `[${esc(o.code)}], [${esc(pi.code)}], [${esc(c.courseCode)}], [${c.assessed}], [${c.reached}], [${c.percentage}%], [${c.meanScore}]`,
        ),
    ),
  );
  return `#pagebreak()
#heading(numbering: none)[Appendix: Supporting Data and Computations]

A student's result for an indicator is the average of their scores in the CLOs of the course that are mapped to it. The student achieves the standard when that average reaches the benchmark. The percentage is the number who achieved it over the number assessed. Students counted are those in a batch with scores in the assessment period.

${
  rows.length === 0
    ? '_No scores are linked to any performance indicator in this period._'
    : `#table(
  columns: (1fr, 1fr, 1.5fr, 1fr, 1fr, 1fr, 1fr),
  table.header([*Outcome*], [*Indicator*], [*Course*], [*Assessed*], [*Achieved*], [*Percentage*], [*Mean score*]),
  ${rows.join(',\n  ')}
)`
}
`;
}

export function buildProgramCqiTyp(d: ProgramCqiDocument): string {
  const info: [string, string | null][] = [
    ['Program Name', d.programName],
    ['Department', d.department],
    ['College', d.college],
    ['Assessment Period', `From ${d.startYear} to ${d.endYear}`],
    [
      'Population',
      `${d.population} student${d.population === 1 ? '' : 's'} assessed`,
    ],
    ['CQI Session', CYCLE_LABELS[d.cycle] ?? d.cycle],
  ];
  const assessed = d.outcomes.filter(
    (o) => isAssessed(o) || o.analysis || o.recommendation,
  );
  const others = d.outcomes.filter((o) => !assessed.includes(o));

  return `${reportHeader('Program Level', d.college, d.department)}
= Program Information

#table(
  columns: (6cm, 1fr),
  ${info.map(([label, value]) => `[${label}:], ${cell(value, '—')}`).join(',\n  ')}
)

= Previous Changes Made To The Program

${multiline(d.previousChanges) || '_None recorded._'}

= Revisions Made To The Assessment Process

${multiline(d.assessmentRevisions) || '_None recorded._'}

= Assessment of Outcomes

${assessed.map(outcomeSection).join('\n') || '_No outcome was assessed in this period._'}

${
  others.length && assessed.length
    ? `Outcomes not assessed in this period: ${others.map((o) => esc(o.code)).join(', ')}.`
    : ''
}

= Approval

#block(breakable: false)[
  #table(
    columns: (1fr, 1fr, 1fr),
    [*Submitted by:*], [*Reviewed by:*], [*Approved by:*],
    ${d.approval.map((a) => `[#v(1.2cm) #align(center)[*${esc(a.name)}*]]`).join(', ')},
    ${['Department Curriculum Committee', 'College Curriculum Committee', 'Dean'].map((r) => `[#align(center)[${r}]]`).join(', ')},
    ${d.approval.map((a) => `[Date: ${formatDate(a.date)}]`).join(', ')},
  )
]

${appendix(assessed)}`;
}
