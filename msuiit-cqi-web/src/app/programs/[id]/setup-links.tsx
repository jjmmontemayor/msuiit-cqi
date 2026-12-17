import Link from 'next/link';

// "Add the program's PLOs and courses" with links to where that is done.
export function SetupLinks({
  programId,
  canEdit,
  needPlos = true,
  needCourses = true,
}: {
  programId: string;
  canEdit: boolean;
  needPlos?: boolean;
  needCourses?: boolean;
}) {
  if (!canEdit) {
    return <> Ask someone with edit access to set them up.</>;
  }
  const plos = (
    <Link href={`/programs/${programId}/setup/learning-outcomes`} className="underline">
      add PLOs
    </Link>
  );
  const courses = (
    <Link href={`/programs/${programId}/courses`} className="underline">
      add courses
    </Link>
  );
  return (
    <>
      {' '}
      You can {needPlos && plos}
      {needPlos && needCourses && ' and '}
      {needCourses && courses}.
    </>
  );
}
