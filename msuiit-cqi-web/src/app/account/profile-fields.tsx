'use client';

import { useState } from 'react';
import { SearchSelect } from '@/components/search-select';

interface College {
  id: string;
  code: string;
  name: string;
}
interface Department extends College {
  collegeId: string;
}

// College and department as search dropdowns; the departments offered follow
// the college that is picked.
export function ProfileFields({
  colleges,
  departments,
  collegeId,
  departmentId,
  className,
}: {
  colleges: College[];
  departments: Department[];
  collegeId: string | null;
  departmentId: string | null;
  className: string;
}) {
  const [college, setCollege] = useState(collegeId ?? '');
  const [department, setDepartment] = useState(departmentId ?? '');

  const departmentOptions = departments
    .filter((d) => d.collegeId === college)
    .map((d) => ({ value: d.id, label: `${d.name} (${d.code})` }));

  return (
    <>
      <label className="block text-sm">
        College
        <SearchSelect
          name="collegeId"
          value={college}
          onChange={(v) => {
            setCollege(v);
            setDepartment('');
          }}
          options={colleges.map((c) => ({
            value: c.id,
            label: `${c.name} (${c.code})`,
          }))}
          placeholder="Search for a college…"
          className={className}
        />
      </label>
      <label className="block text-sm">
        Department
        <SearchSelect
          name="departmentId"
          value={department}
          onChange={setDepartment}
          options={departmentOptions}
          disabled={!college}
          placeholder={college ? 'Search for a department…' : 'Pick a college first'}
          className={className}
        />
      </label>
    </>
  );
}
