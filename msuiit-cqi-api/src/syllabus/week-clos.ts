import type { PrismaService } from '../prisma/prisma.service';
import { spreadPoints } from './task-points';

// An assessment may count toward any of the CLOs its learning plan week
// targets: one, some or all. Brings the tasks of a week (or one of them) in line
// with it: a task keeps those of its CLOs the week still targets, and one with
// none of them (such as a new task) gets them all. When its CLOs change, weights
// of the CLOs that stay are kept, new ones start at 0 and the points are shared
// out evenly. A week with no known CLO leaves its tasks as they are.
export async function syncWeekClos(
  prisma: PrismaService,
  entryId: string,
  onlyTaskId?: string,
) {
  const entry = await prisma.learningPlanEntry.findUnique({
    where: { id: entryId },
    include: {
      assessmentTasks: {
        where: onlyTaskId ? { id: onlyTaskId } : undefined,
        include: { clos: true },
      },
      courseOffering: true,
    },
  });
  if (!entry || entry.assessmentTasks.length === 0) return;
  const labels = (entry.coLabels ?? '').split(',').map((l) => l.trim());
  // Same "current version" rule as the blueprint.
  const all = await prisma.clo.findMany({
    where: { courseId: entry.courseOffering.courseId },
    orderBy: [
      { curriculumVersion: { createdAt: 'desc' } },
      { displayOrder: 'asc' },
    ],
  });
  const targets = all.filter(
    (c) =>
      c.curriculumVersionId === all[0].curriculumVersionId &&
      labels.includes(c.code),
  );
  if (targets.length === 0) return;

  for (const task of entry.assessmentTasks) {
    const links =
      task.clos.length > 0
        ? task.clos
        : task.cloId
          ? [{ cloId: task.cloId, weight: task.weight }]
          : [];
    const kept = targets.filter((c) => links.some((l) => l.cloId === c.id));
    if (kept.length > 0 && kept.length === links.length) continue;
    const chosen = kept.length > 0 ? kept : targets;
    const weights = chosen.map(
      (c) => links.find((l) => l.cloId === c.id)?.weight ?? 0,
    );
    const points = spreadPoints(
      chosen.map(() => 0),
      task.maxScore,
    );
    await prisma.$transaction([
      prisma.assessmentTaskClo.deleteMany({ where: { taskId: task.id } }),
      ...(chosen.length > 1
        ? [
            prisma.assessmentTaskClo.createMany({
              data: chosen.map((c, i) => ({
                taskId: task.id,
                cloId: c.id,
                points: points[i],
                weight: weights[i],
              })),
            }),
          ]
        : []),
      prisma.assessmentTask.update({
        where: { id: task.id },
        data: { cloId: chosen[0].id, weight: weights[0] },
      }),
    ]);
  }
}
