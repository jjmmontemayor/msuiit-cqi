import { apiFetch } from '@/lib/api';

export const USER_NAMES_LIST = 'user-names';

// Suggestions for name fields: an input with list={USER_NAMES_LIST} shows the
// matching users as one types. A name that is not a user can still be typed.
// Render once on a page, and only for someone signed in.
export async function UserNames() {
  const names = await apiFetch<string[]>('/users/names').catch(() => []);
  return (
    <datalist id={USER_NAMES_LIST}>
      {names.map((name) => (
        <option key={name} value={name} />
      ))}
    </datalist>
  );
}
