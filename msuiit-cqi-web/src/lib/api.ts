// Server only: it reads the session cookie. Client components may import types
// from here, not values.
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { FLASH_COOKIE, SESSION_COOKIE } from './session';

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

// Identifies the signed-in user to the API.
export async function authHeader(): Promise<Record<string, string>> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// Leaves a notice for the page to show after a successful change. The first
// change of an action names it, so adding a task still reads "Added" when more
// calls follow.
async function flash(method: string, path: string) {
  // Signing in and students' survey answers have their own screens.
  if (/^\/(auth\/(google|login)|survey-forms)/.test(path)) return;
  const store = await cookies();
  if (store.get(FLASH_COOKIE)) return;
  const message =
    method === 'DELETE' ? 'Deleted' : method === 'POST' ? 'Added' : 'Saved';
  // Read and cleared by the browser, so not httpOnly.
  store.set(FLASH_COOKIE, `${message}:${Date.now()}`, { maxAge: 10, path: '/' });
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  // A FormData body (file uploads) needs fetch to compute its own
  // multipart Content-Type with boundary -- forcing application/json here
  // would make the request unparsable on the server.
  const isFormData = init?.body instanceof FormData;
  const res = await fetch(`${API_URL}${path}`, {
    // Always live data; a cached empty list (e.g. curriculum versions) would
    // otherwise show stale "nothing set up" messages until a fresh request.
    cache: 'no-store',
    ...init,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(await authHeader()),
      ...init?.headers,
    },
  });

  // Page loads go to the sign-in or no-access page. Saves keep the error, so
  // the form that made them can report it.
  if ((init?.method ?? 'GET') === 'GET') {
    if (res.status === 401) redirect('/login');
    if (res.status === 403) redirect('/no-access');
  }

  if (!res.ok) {
    const body = await res.text();
    throw new ApiError(res.status, body || res.statusText);
  }

  const method = init?.method ?? 'GET';
  if (method !== 'GET') await flash(method, path);

  if (res.status === 204) {
    return undefined as T;
  }

  return res.json() as Promise<T>;
}

export interface Program {
  id: string;
  code: string;
  name: string;
  description: string | null;
  collegeId: string | null;
  department: string | null;
  yearEstablished: number | null;
  revisionCycleYears: number;
}

export interface College {
  id: string;
  code: string;
  name: string;
}

export interface Course {
  id: string;
  code: string;
  title: string;
  description: string | null;
  credits: number | null;
  lectureHours: number | null;
  labHours: number | null;
  weeks: number | null;
  prerequisites: string | null;
}

export type CourseCategory = 'MAJOR' | 'MINOR' | 'ELECTIVE';

export interface CurriculumCourse {
  id: string;
  programId: string;
  courseId: string;
  electiveGroup: string | null;
  category: CourseCategory | null;
  yearLevel: number | null;
  term: string | null;
  displayOrder: number;
  isActive: boolean;
  isPloAssessmentTarget: boolean;
  course: Course & { clos: Clo[] };
}

export interface Clo {
  id: string;
  courseId: string;
  curriculumVersionId: string;
  code: string;
  description: string;
  displayOrder: number;
  isLocked: boolean;
}

export interface CurriculumVersion {
  id: string;
  programId: string;
  code: string;
  description: string | null;
  effectiveYear: number | null;
}

export interface Plo {
  id: string;
  programId: string;
  code: string;
  description: string;
  displayOrder: number;
  performanceIndicators?: PerformanceIndicator[];
}

export interface PerformanceIndicator {
  id: string;
  ploId: string;
  code: string;
  description: string;
  assessment: string | null;
  displayOrder: number;
}

export interface MappingLevel {
  id: string;
  programId: string;
  code: string;
  displayCode: string;
  label: string;
  weight: number;
}

// Mappings reference a level by id (MappingLevel.id), so components look up
// display info via this map rather than by a fixed I/P/D code -- a program
// can have any number of levels with any codes.
export type LevelsById = Record<string, MappingLevel>;

export interface Cohort {
  id: string;
  programId: string;
  curriculumVersionId: string | null;
  code: string;
  startYear: number;
  endYear: number;
  description: string | null;
}

export interface Faculty {
  id: string;
  programId: string;
  name: string;
  email: string | null;
  isActive: boolean;
}

export interface CohortAdviser {
  id: string;
  cohortId: string;
  facultyId: string;
  faculty: Faculty;
}

export interface AttainmentBenchmark {
  id: string;
  programId: string;
  percentage: number;
}

export interface CloPloMapping {
  id: string;
  cloId: string;
  ploId: string;
  curriculumVersionId: string;
  mappingLevelId: string;
}

export interface CloPiMapping {
  id: string;
  cloId: string;
  piId: string;
  curriculumVersionId: string;
  mappingLevelId: string;
  assessmentMethod: string | null;
}

export interface PloAttainmentByCourseRow {
  course_id: string;
  course_code: string;
  plo_id: string;
  plo_code: string;
  weighted_attainment: string;
  attainment_count: string;
  cohort_id: string;
  cohort_code: string;
}

export interface PloAttainmentByStudentRow {
  student_id: string;
  student_number: string;
  plo_id: string;
  plo_code: string;
  weighted_attainment: string;
  attainment_count: string;
  cohort_id: string;
}

export interface CloAttainmentByStudentRow {
  course_id: string;
  course_code: string;
  clo_id: string;
  clo_code: string;
  score: string;
}

export interface CloAttainmentByCourseRow {
  course_id: string;
  course_code: string;
  clo_id: string;
  clo_code: string;
  avg_score: string;
  attainment_count: string;
}

export interface CloAttainmentMatrixRow {
  student_id: string;
  student_number: string;
  first_name: string;
  last_name: string;
  cohort_id: string;
  course_id: string;
  clo_code: string;
  score: string;
}

export interface Student {
  id: string;
  studentNumber: string;
  firstName: string;
  lastName: string;
  programId: string;
  cohortId: string | null;
  status: 'ACTIVE' | 'GRADUATED' | 'WITHDRAWN';
}

export interface PiEvaluation {
  id: string;
  piId: string;
  cohortId: string;
  benchmarkDescription: string | null;
  targetPercentage: string | null;
  resultsNarrative: string | null;
  status: 'DRAFT' | 'FINAL';
}

export interface AcademicTerm {
  id: string;
  schoolYearStart: number;
  schoolYearEnd: number;
  semester: 'FIRST' | 'SECOND' | 'SUMMER';
  label: string;
}

export interface CourseOffering {
  id: string;
  courseId: string;
  academicTermId: string;
  section: string | null;
  instructorName: string | null;
  modality: string | null;
  population: number | null;
  references: string | null;
  classroomPolicies: string | null;
  preparedBy: string | null;
  reviewedBy: string | null;
  approvedBy: string | null;
  courseworkWeight: number;
  archivedAt: string | null;
  syllabusCode: string | null;
  syllabusTitle: string | null;
  syllabusDescription: string | null;
  syllabusCredits: number | null;
  syllabusPrerequisites: string | null;
  syllabusTerm: string | null;
  blueprintNote: string | null;
  gradingNote: string | null;
  course?: Course;
  academicTerm: AcademicTerm;
}

export interface OfferingClo {
  id: string;
  cloId: string;
  weight: number;
  taxonomy: string | null;
  evidenceReference: string | null;
  description: string | null;
}

export interface AssessmentTask {
  id: string;
  courseOfferingId: string;
  cloId: string | null;
  learningPlanEntryId: string | null;
  included: boolean;
  name: string;
  weight: number;
  maxScore: number;
  // Present when the task counts toward more than one CLO.
  clos?: { cloId: string; points: number; weight: number }[];
}

export interface GradeBand {
  min: number;
  max: string;
  grade: string;
}

export interface OfferingBlueprint {
  clos: { clo: Clo; setting: OfferingClo | null }[];
  tasks: AssessmentTask[];
  gradeScale: GradeBand[];
  customGradeScale: boolean;
  alignment: {
    plos: Plo[];
    defaults: Record<string, string>;
    overrides: { cloId: string; ploId: string; levelCode: string }[];
    levels: { displayCode: string; label: string }[];
  };
}

export interface LearningPlanEntry {
  id: string;
  courseOfferingId: string;
  weekLabel: string;
  displayOrder: number;
  topics: string;
  lessonOutcome: string | null;
  coLabels: string | null;
  methodology: string | null;
  learningResources: string | null;
  assessment: string | null;
}

export type CqiCycle = 'FIRST' | 'SECOND' | 'CONTINUOUS';

export interface CqiAction {
  actionTaken: string | null;
  issue: string | null;
  suggestion: string | null;
  outcomes: string | null;
}

export interface CourseCqiReport {
  offeringId: string;
  population: number;
  clos: {
    id: string;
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
  cycle: CqiCycle;
  culminatingOutcome: string | null;
  successFactors: string | null;
  expectationsMet: string | null;
  adjustments: string | null;
  resources: string | null;
  previousResults: string | null;
  preparedBy: string | null;
  endorsedBy: string | null;
  approvedBy: string | null;
  actions: CqiAction[];
  actionsCarriedOver: boolean;
}

export interface IndicatorCourseResult {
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
    courses: IndicatorCourseResult[];
  }[];
  analysis: string | null;
  recommendation: string | null;
}

export interface SurveyItem {
  cloCode: string | null;
  text: string;
}

export interface CourseSurvey {
  id: string;
  token: string;
  type: 'SPECIFIC' | 'GENERIC';
  isOpen: boolean;
  openCount: number;
  lastOpenedAt: string | null;
  responseCount: number;
  results: (SurveyItem & {
    responses: number;
    mean: number | null;
    percentAgree: number | null;
  })[];
  comments: string[];
}

export interface SurveyForm {
  courseCode: string;
  courseTitle: string;
  termLabel: string;
  section: string | null;
  instructorName: string | null;
  isOpen: boolean;
  items: SurveyItem[];
}

export interface ProgramCqiReport {
  isSaved: boolean;
  previousChanges: string | null;
  assessmentRevisions: string | null;
  submittedBy: string | null;
  reviewedBy: string | null;
  approvedBy: string | null;
  submittedDate: string | null;
  reviewedDate: string | null;
  approvedDate: string | null;
  outcomes: ProgramOutcome[];
  programName: string;
  department: string | null;
  college: string | null;
  startYear: number | null;
  endYear: number | null;
  cycle: CqiCycle;
  population: number | null;
  saved: { startYear: number; endYear: number; cycle: CqiCycle }[];
}

export interface AttainmentUploadResult {
  coursesMatched: string[];
  coursesSkipped: string[];
  studentsCreated: number;
  studentsExistingInProgram: number;
  studentsExistingOutOfProgram: number;
  enrollmentsRecorded: number;
  attainmentsRecorded: number;
  attainmentsSkippedNoClo: number;
}
