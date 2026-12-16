import { redirect } from "next/navigation";

// Syllabi are listed and edited on the course page.
export default async function AdminCourseSyllabiPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; courseId: string }>;
  searchParams: Promise<{ offeringId?: string }>;
}) {
  const { id, courseId } = await params;
  const { offeringId } = await searchParams;
  const query = offeringId ? `?offeringId=${offeringId}&edit=1` : "";
  redirect(`/programs/${id}/courses/${courseId}${query}`);
}
