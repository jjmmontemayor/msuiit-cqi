import { SetMetadata } from '@nestjs/common';
import { ProgramRole } from '@prisma/client';

// Who may call a handler. A handler with no rule is for admins only.

const { PROGRAM_CHAIR, FACULTY, STAFF, VIEWER } = ProgramRole;

export const READ: ProgramRole[] = [PROGRAM_CHAIR, FACULTY, STAFF, VIEWER];
// Beta testing: faculty may do everything a program admin can. Take FACULTY
// out of the three lists below to go back to chair-only management.
export const CHAIR: ProgramRole[] = [PROGRAM_CHAIR, FACULTY];
export const TEACH: ProgramRole[] = [PROGRAM_CHAIR, FACULTY];
export const ROSTER: ProgramRole[] = [PROGRAM_CHAIR, FACULTY, STAFF];
export const SCORES: ProgramRole[] = [PROGRAM_CHAIR, FACULTY, STAFF];

export type Kind =
  | 'program'
  | 'course'
  | 'clo'
  | 'plo'
  | 'pi'
  | 'cohort'
  | 'student'
  | 'offering'
  | 'curriculumVersion'
  | 'curriculumCourse'
  | 'mappingLevel'
  | 'faculty'
  | 'cohortAdviser'
  | 'enrollment'
  | 'attainment'
  | 'mapping'
  | 'cloPiMapping'
  | 'evaluation'
  | 'entry'
  | 'task'
  | 'survey';

// Where to find a record id in the request, and what it identifies.
export type Ref = `${'param' | 'query' | 'body'}.${string}:${Kind}`;

export type Rule =
  | { type: 'public' }
  | { type: 'signedIn' }
  | { type: 'anyProgram'; roles: ProgramRole[] }
  | { type: 'scoped'; roles: ProgramRole[]; refs: Ref[] };

export const RULE = 'access-rule';

export const Public = () => SetMetadata(RULE, { type: 'public' } as Rule);

// Any account. The handler must do its own checking if the data is scoped.
export const SignedIn = () => SetMetadata(RULE, { type: 'signedIn' } as Rule);

// For records that belong to no program yet.
export const AnyProgram = (roles: ProgramRole[]) =>
  SetMetadata(RULE, { type: 'anyProgram', roles } as Rule);

// The caller needs one of `roles` in the program of every record referenced.
export const Can = (roles: ProgramRole[], ...refs: Ref[]) =>
  SetMetadata(RULE, { type: 'scoped', roles, refs } as Rule);
