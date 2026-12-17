'use client';

import { useState } from 'react';
import { SearchSelect, type SearchOption } from '@/components/search-select';

// Search the registered faculty and accounts, pick one, then Add.
export function AdviserPicker({
  options,
  action,
}: {
  options: SearchOption[];
  action: (formData: FormData) => void | Promise<void>;
}) {
  const [person, setPerson] = useState('');
  return (
    <form
      action={async (formData) => {
        await action(formData);
        setPerson('');
      }}
      className="flex items-center gap-1"
    >
      <div className="w-64">
        <SearchSelect
          name="person"
          value={person}
          onChange={setPerson}
          options={options}
          placeholder="Search to add an adviser…"
          className="w-full rounded border border-neutral-300 px-1.5 py-0.5 text-xs dark:border-neutral-700 dark:bg-neutral-900"
        />
      </div>
      <button type="submit" disabled={!person} className="text-xs underline disabled:opacity-40">
        Add
      </button>
    </form>
  );
}
