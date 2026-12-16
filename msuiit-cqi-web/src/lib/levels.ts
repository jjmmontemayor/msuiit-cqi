import type { LevelsById, MappingLevel } from './api';

export function buildLevelsById(mappingLevels: MappingLevel[]): LevelsById {
  return Object.fromEntries(mappingLevels.map((level) => [level.id, level]));
}
