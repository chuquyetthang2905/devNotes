import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { attachments, notes, type Attachment, type NewAttachment } from "@/db/schema";

export const attachmentsRepository = {
  create(data: NewAttachment): Attachment {
    db.insert(attachments).values(data).run();
    const created = db.select().from(attachments).where(eq(attachments.id, data.id)).get();
    if (!created) {
      throw new Error("Failed to save attachment metadata");
    }
    return created;
  },

  findByIdForUser(userId: string, id: string): Attachment | undefined {
    const row = db
      .select({ attachment: attachments })
      .from(attachments)
      .innerJoin(notes, eq(attachments.noteId, notes.id))
      .where(and(eq(attachments.id, id), eq(notes.userId, userId)))
      .get();
    return row?.attachment;
  },

  findByNoteIdForUser(userId: string, noteId: string): Attachment[] {
    return db
      .select({ attachment: attachments })
      .from(attachments)
      .innerJoin(notes, eq(attachments.noteId, notes.id))
      .where(and(eq(attachments.noteId, noteId), eq(notes.userId, userId)))
      .all()
      .map((r) => r.attachment);
  },

  findAllForUser(userId: string): Attachment[] {
    return db
      .select({ attachment: attachments })
      .from(attachments)
      .innerJoin(notes, eq(attachments.noteId, notes.id))
      .where(eq(notes.userId, userId))
      .all()
      .map((r) => r.attachment);
  },
};
