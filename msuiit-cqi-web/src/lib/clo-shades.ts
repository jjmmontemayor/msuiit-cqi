// A soft tint per card in a list (CLOs, surveys), so neighbours read as
// separate blocks.
// Written out in full for Tailwind to find the class names.
const SHADES = [
  'border-sky-200 bg-sky-50 dark:border-sky-900 dark:bg-sky-950/40',
  'border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40',
  'border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40',
  'border-violet-200 bg-violet-50 dark:border-violet-900 dark:bg-violet-950/40',
  'border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/40',
  'border-teal-200 bg-teal-50 dark:border-teal-900 dark:bg-teal-950/40',
];

export const cloShade = (index: number) => SHADES[index % SHADES.length];
