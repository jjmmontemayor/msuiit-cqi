import { esc, semesterName } from '../syllabus/typst.util';
import { CYCLE_LABELS, cell, multiline, reportHeader } from './typst-report';

// The course-level CQI report as Typst markup, following bscs/Course CQI.pdf.

export interface CourseCqiDocument {
  college: string | null;
  department: string | null;
  course: {
    code: string;
    title: string;
    description: string | null;
    credits: number | null;
    lectureHours: number | null;
    labHours: number | null;
    prerequisites: string | null;
  };
  modality: string | null;
  term: {
    schoolYearStart: number;
    schoolYearEnd: number;
    semester: 'FIRST' | 'SECOND' | 'SUMMER';
  };
  population: number;
  cycle: string;
  culminatingOutcome: string | null;
  clos: {
    code: string;
    description: string;
    methods: string[];
    benchmarkScore: number;
    targetPercentage: number;
    assessed: number;
    reached: number;
    percentage: number | null;
    targetMet: boolean | null;
  }[];
  surveys: {
    type: 'SPECIFIC' | 'GENERIC';
    responseCount: number;
    results: {
      cloCode: string | null;
      text: string;
      mean: number | null;
      percentAgree: number | null;
    }[];
  }[];
  plos: { code: string; description: string; level: string | null }[];
  actions: {
    actionTaken: string | null;
    issue: string | null;
    suggestion: string | null;
    outcomes: string | null;
  }[];
  reflections: (string | null)[];
  preparedBy: string | null;
  endorsedBy: string | null;
  approvedBy: string | null;
}

export const REFLECTION_QUESTIONS = [
  'What contributed to student success and/or lack of success?',
  'Did student achievement of outcomes meet your expectations for successfully teaching to each outcome?',
  'Based on your analysis in the questions above, what course adjustments are warranted (curricular, pedagogical, student instruction, etc.)?',
  'What resources would be required to implement your recommended course adjustments (materials, training, equipment, etc.)? What budget implications result?',
  'Describe the results of any adjustments you made from the last assessment of this course (if applicable) and their effectiveness in student achievement of outcomes.',
];

export function buildCourseCqiTyp(d: CourseCqiDocument): string {
  const { course } = d;
  const hours = [
    course.lectureHours ? `Lecture: ${course.lectureHours}` : null,
    course.labHours ? `Laboratory: ${course.labHours}` : null,
  ]
    .filter(Boolean)
    .join(', ');

  const info: [string, string | null][] = [
    ['Course Code', course.code],
    ['Course Title', course.title],
    ['Description', course.description],
    ['Credits', course.credits != null ? `${course.credits} units` : null],
    ['Modality', d.modality],
    ['Contact Hours', hours],
    ['Pre-requisite / Co-requisite', course.prerequisites || 'None'],
    [
      'A.Y. and Semester',
      `${d.term.schoolYearStart} - ${d.term.schoolYearEnd}, ${semesterName(d.term.semester)}`,
    ],
    ['Population', `${d.population} student${d.population === 1 ? '' : 's'}`],
    ['CQI Session', CYCLE_LABELS[d.cycle] ?? d.cycle],
  ];

  const supported = d.plos.filter((p) => p.level);

  const assessmentRows = d.clos.map((c) => {
    const target = `${c.targetPercentage}% of students (target) score at least ${c.benchmarkScore} (benchmark).`;
    const result =
      c.percentage === null
        ? 'No scores uploaded.'
        : `${c.percentage}% of students (${c.reached} of ${c.assessed}) scored at least ${c.benchmarkScore}. ${c.targetMet ? 'Target met.' : 'Target not met.'}`;
    return `[${esc(c.code)}], ${cell(c.methods.join('\n'), '—')}, ${cell(target)}, ${cell(result)}`;
  });

  const actionRows = d.actions.length
    ? d.actions.map(
        (a) =>
          `${cell(a.actionTaken)}, ${cell(a.issue)}, ${cell(a.suggestion)}, ${cell(a.outcomes)}`,
      )
    : Array<string>(3).fill('[#v(1em)], [], [], []');

  const surveyTables = d.surveys.map((s) => {
    const rows = s.results.map(
      (r) =>
        `${cell(r.cloCode ? `${r.cloCode}: ${r.text}` : r.text)}, [${r.mean}], [${r.percentAgree}%]`,
    );
    return `*${s.type === 'SPECIFIC' ? 'Course-specific' : 'Generic'} CLO survey* (${s.responseCount} response${s.responseCount === 1 ? '' : 's'}; 1 = strongly disagree, 5 = strongly agree)

#table(
  columns: (1fr, 2.5cm, 3.5cm),
  table.header([*Statement*], [*Mean rating*], [*Agree or strongly agree*]),
  ${rows.join(',\n  ')}
)`;
  });

  return `${reportHeader('Course Level', d.college, d.department)}
= Course Information

#table(
  columns: (6cm, 1fr),
  ${info.map(([label, value]) => `[${label}:], ${cell(value, '—')}`).join(',\n  ')}
)

= Course Learning Outcomes (CLOs)

${
  d.culminatingOutcome
    ? `At the end of the semester, the students will be able to ${multiline(d.culminatingOutcome)}

To achieve this, students should be able to:`
    : 'At the end of the semester, students should be able to:'
}

${d.clos.map((c) => `*${esc(c.code)}:* ${multiline(c.description)}`).join(' \\\n') || '_No course learning outcomes defined yet._'}

= Alignment of CLOs to Program Learning Outcomes (PLOs)

${
  supported.length === 0
    ? '_No CLO of this course is mapped to a PLO yet._'
    : `This course is expected to support the achievement of the following program learning outcomes (PLOs).

#enum(numbering: "a)", ${supported.map((p) => `[*${esc(p.code)}:* ${multiline(p.description)}]`).join(', ')})

#table(
  columns: (auto, ${d.plos.map(() => '1fr').join(', ')}),
  [*Course \\\\ PLOs*], ${d.plos.map((p) => `[*${esc(p.code)}*]`).join(', ')},
  [${esc(course.code)}], ${d.plos.map((p) => `[${esc(p.level)}]`).join(', ')}
)`
}

= Assessment Strategy

#table(
  columns: (3cm, 1fr, 1.2fr, 1.2fr),
  table.header([*Learning Outcomes*], [*Methods of Assessment*], [*Benchmark and Target*], [*Student Achievement*]),
  ${assessmentRows.join(',\n  ')}
)

${
  surveyTables.length
    ? `Student survey results (indirect assessment):

${surveyTables.join('\n\n')}`
    : ''
}

= Improvement Monitor

#table(
  columns: (1fr, 1fr, 1fr, 3.5cm),
  table.header(
    [*CQI Action Taken* \\ (for Second or Continuing Cycle)],
    [*Issues or Problems on Student Learning/Improvement Results*],
    [*Suggestions for Improvement* (for CQI Action)],
    [*CLO/PLO Involved*],
  ),
  ${actionRows.join(',\n  ')}
)

= Reflections

${REFLECTION_QUESTIONS.map(
  (q, i) =>
    `+ ${q}${
      d.reflections[i]
        ? `

  #block(inset: (left: 0pt))[${multiline(d.reflections[i])}]`
        : '\n\n  #v(2em)'
    }`,
).join('\n')}

= Approval

#block(breakable: false)[
  #table(
    columns: (1fr, 1fr, 1fr),
    [*Prepared by:*], [*Endorsed by:*], [*Approved by:*],
    ${[d.preparedBy, d.endorsedBy, d.approvedBy].map((n) => `[#v(1.2cm) #align(center)[*${esc(n)}*]]`).join(', ')},
    ${['Faculty Member', 'Department QA Committee', 'Department Chairperson'].map((r) => `[#align(center)[${r}]]`).join(', ')},
  )
]
`;
}
