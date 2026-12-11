import { notFound } from "next/navigation";
import { requirePageSession } from "@/features/auth/service";
import { linksRepository } from "@/features/links/repository";
import { NoteEditorLoader } from "@/features/notes/components/note-editor-loader";
import { notesService } from "@/features/notes/service";
import { tagsService } from "@/features/tags/service";

export const dynamic = "force-dynamic";

export default async function NoteDetailPage(props: { params: Promise<{ id: string }> }) {
  const session = await requirePageSession();
  const userId = session.userId;
  const { id } = await props.params;

  const note = notesService.getById(userId, id);
  if (!note) {
    notFound();
  }

  const noteTags = tagsService.listForNote(userId, note.id);
  const allTags = tagsService.listAll(userId);
  const allNotes = notesService.listActive(userId);
  const backlinks = linksRepository.findBacklinks(userId, note.id);

  return (
    <NoteEditorLoader
      key={note.id}
      note={note}
      noteTags={noteTags}
      allTags={allTags}
      allNotes={allNotes}
      backlinks={backlinks}
    />
  );
}
