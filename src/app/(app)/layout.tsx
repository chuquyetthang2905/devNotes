import { requirePageSession } from "@/features/auth/service";
import { foldersService } from "@/features/folders/service";
import { AppShell } from "@/features/notes/components/app-shell";
import { notesService } from "@/features/notes/service";
import { tagsService } from "@/features/tags/service";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requirePageSession();
  const userId = session.userId;

  const folders = foldersService.listAll(userId);
  const activeNotes = notesService.listActive(userId);
  const trashedNotes = notesService.listTrashed(userId);
  const tags = tagsService.listAll(userId);
  const noteTagMappings = tagsService.listAllMappings(userId);

  return (
    <AppShell
      username={session.username}
      folders={folders}
      activeNotes={activeNotes}
      trashedNotes={trashedNotes}
      tags={tags}
      noteTagMappings={noteTagMappings}
    >
      {children}
    </AppShell>
  );
}
