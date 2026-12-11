"use server";

import { z } from "zod";
import { requireSession } from "@/features/auth/service";
import { notesRepository } from "@/features/notes/repository";
import { tagsRepository } from "@/features/tags/repository";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { sanitizeFilename, serializeNoteToMarkdown } from "./markdown";

const exportNoteSchema = z.object({
  noteId: z.string().uuid(),
});

export async function exportNoteMarkdownAction(input: {
  noteId: string;
}): Promise<ActionResult<{ filename: string; markdown: string }>> {
  try {
    const session = await requireSession();
    const parsed = exportNoteSchema.safeParse(input);
    if (!parsed.success) {
      return fail("ID ghi chú không hợp lệ.");
    }
    const note = notesRepository.findById(session.userId, parsed.data.noteId);
    if (!note) {
      return fail("Không tìm thấy ghi chú.");
    }
    const noteTags = tagsRepository.findByNoteId(session.userId, note.id);
    const { markdown } = serializeNoteToMarkdown(note, {
      tags: noteTags,
      assetPathPrefix: "/api/files/",
      noteSlugPrefix: sanitizeFilename(note.title),
    });
    return ok({
      filename: `${sanitizeFilename(note.title)}.md`,
      markdown,
    });
  } catch (err) {
    return fail(err instanceof Error ? err.message : "Không thể xuất Markdown.");
  }
}
