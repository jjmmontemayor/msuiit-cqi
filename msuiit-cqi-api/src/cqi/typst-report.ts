import { esc } from '../syllabus/typst.util';

// Page header and text helpers shared by the two CQI report PDFs.

export const CYCLE_LABELS: Record<string, string> = {
  FIRST: 'First Cycle',
  SECOND: 'Second Cycle',
  CONTINUOUS: 'Continuous Cycle',
};

// Text a person typed, keeping their line breaks.
export const multiline = (s: string | null | undefined) =>
  (s ?? '')
    .trim()
    .split(/\r?\n/)
    .map((line) => esc(line))
    .join(' #linebreak() ');

export const cell = (s: string | null | undefined, empty = '') =>
  `[${multiline(s) || empty}]`;

// "College of Computer Studies" and "Computer Studies" both print once.
const unit = (kind: 'College' | 'Department', name: string | null) =>
  `${kind} of ${esc((name ?? '').replace(new RegExp(`^${kind} of\\s+`, 'i'), ''))}`;

export function reportHeader(
  level: 'Course Level' | 'Program Level',
  college: string | null,
  department: string | null,
): string {
  return `#set page(
  paper: "a4",
  flipped: true,
  margin: (top: 1.8in, bottom: 0.75in, x: 0.9in),
  header: [
    #grid(
      columns: (auto, 1fr),
      align: horizon,
      gutter: 18pt,
      image("iitlogo.png", width: 68pt),
      [
        Mindanao State University \\
        #text(size: 13pt, weight: "bold")[ILIGAN INSTITUTE OF TECHNOLOGY]
        #v(1mm)
        #text(size: 9pt)[${unit('College', college)}] \\
        *${unit('Department', department)}*
      ],
    )
    #line(length: 100%, stroke: 1.5pt)
  ],
)
#set text(font: ("DejaVu Sans", "Source Sans Pro", "Libertinus Serif"), size: 10pt, lang: "en")
#set document(title: [Continuous Quality Improvement Report])
#set table(stroke: (x: none, y: 0.6pt), inset: 6pt)
#set heading(numbering: "1.")
#show heading: set text(size: 12pt)
#show heading: set block(above: 2em, below: 1.2em)
#set enum(spacing: 1.1em)
#show heading.where(level: 2): set heading(numbering: none)

#align(center)[
  #text(size: 17pt, weight: "bold")[Continuous Quality Improvement Report] \\
  #text(size: 12pt)[${level}]
]
`;
}
