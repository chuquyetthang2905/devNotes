import { requirePageSession } from "@/features/auth/service";
import { EmptyNotesHome } from "@/features/notes/components/empty-state";
import { notesService } from "@/features/notes/service";

export const dynamic = "force-dynamic";

export default async function AppHomePage() {
  const session = await requirePageSession();
  const activeNotes = notesService.listActive(session.userId);

  return <EmptyNotesHome totalNotes={activeNotes.length} />;
}
