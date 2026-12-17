export const METHODOLOGIES = [
  "Lecture",
  "Discussion",
  "Flipped classroom",
  "Laboratory activity",
  "Hands-on exercise",
  "Group work",
  "Problem-based learning",
  "Project-based learning",
  "Case study",
  "Demonstration",
  "Self-paced / online module",
  "Peer instruction",
];

// [type, numbered]: numbered types read "Quiz 1", "Quiz 2", ...
export const ASSESSMENT_TYPES: [string, boolean][] = [
  ["Quiz", true],
  ["Seatwork", true],
  ["Assignment", true],
  ["Laboratory exercise", true],
  ["Recitation", true],
  ["Project", true],
  ["Practical exam", true],
  ["Written report", true],
  ["Presentation", true],
  ["Midterm exam", false],
  ["Final exam", false],
];

// Suggested evidence for a CLO; earlier entries from other syllabi are added.
export const EVIDENCE_REFERENCES = [
  "Seatworks and quizzes",
  "MCQ type exam",
  "Laboratory exercises",
  "Project with rubric",
  "Written report with rubric",
  "Presentation with rubric",
  "Practical exam",
];

export const LEARNING_RESOURCES = [
  "Lecture slides",
  "Textbook",
  "Course handout / module",
  "Video lecture",
  "Online tutorial",
  "Laboratory manual",
  "Code repository",
  "Reference article / paper",
  "Online documentation",
  "Learning management system (LMS)",
  "Software / IDE",
  "Case study materials",
];
