import { ForbiddenException } from '@nestjs/common';
import { CHAIR, READ, TEACH } from './access';
import { AccessService, AuthUser } from './access.service';

const programs: Record<string, string[]> = {
  mine: ['p1'],
  theirs: ['p2'],
  shared: ['p1', 'p2'],
  unlinked: [],
};

const service = new AccessService({} as never);
jest
  .spyOn(service, 'programsOf')
  .mockImplementation((_kind, id) => Promise.resolve(programs[id] ?? []));

const faculty: AuthUser = {
  id: 'u',
  email: 'f@example.test',
  fullName: 'F',
  isAdmin: false,
  programRoles: [{ programId: 'p1', role: 'FACULTY' }],
};

describe('AccessService.require', () => {
  it('allows a role in the program of the record', async () => {
    await expect(
      service.require(faculty, TEACH, [['offering', 'mine']]),
    ).resolves.toBeUndefined();
    await expect(
      service.require(faculty, READ, [['course', 'shared']]),
    ).resolves.toBeUndefined();
  });

  it('refuses the wrong role, another program, or nothing to check', async () => {
    for (const [roles, refs] of [
      // Faculty count as chairs while beta testing, so ask for a chair only.
      [['PROGRAM_CHAIR'], [['plo', 'mine']]],
      [READ, [['student', 'theirs']]],
      [
        READ,
        [
          ['program', 'mine'],
          ['cohort', 'theirs'],
        ],
      ],
      [TEACH, [['course', 'unlinked']]],
      [READ, [['program', undefined]]],
      [READ, []],
    ] as const) {
      await expect(
        service.require(faculty, [...roles], refs as never),
      ).rejects.toThrow(ForbiddenException);
    }
  });

  it('lets an admin through', async () => {
    await expect(
      service.require({ ...faculty, isAdmin: true }, CHAIR, []),
    ).resolves.toBeUndefined();
  });
});
