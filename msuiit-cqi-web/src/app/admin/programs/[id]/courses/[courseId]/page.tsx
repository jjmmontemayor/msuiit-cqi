import { redirect } from "next/navigation";

// A course has one page, wherever it is opened from.
export default async function AdminCoursePage({
  params,
}: {
  params: Promise<{ id: string; courseId: string }>;
}) {
  const { id, courseId } = await params;
  redirect(`/programs/${id}/courses/${courseId}`);
}
