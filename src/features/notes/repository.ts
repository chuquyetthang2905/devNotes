import { and, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import {
  attachments,
  noteLinks,
  notes,
  noteTags,
  type Attachment,
  type NewNote,
  type Note,
} from "@/db/schema";

export interface NoteSummary {
  id: string;
  folderId: string | null;
  title: string;
  isPinned: boolean;
  deletedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export const notesRepository = {
  findActiveSummaries(
    userId: string,
    options?: { folderId?: string | null; tagId?: string },
  ): NoteSummary[] {
    if (options?.tagId) {
      return db
        .select({
          id: notes.id,
          folderId: notes.folderId,
          title: notes.title,
          isPinned: notes.isPinned,
          deletedAt: notes.deletedAt,
          createdAt: notes.createdAt,
          updatedAt: notes.updatedAt,
        })
        .from(notes)
        .innerJoin(noteTags, eq(noteTags.noteId, notes.id))
        .where(and(eq(notes.userId, userId), isNull(notes.deletedAt), eq(noteTags.tagId, options.tagId)))
        .orderBy(desc(notes.isPinned), desc(notes.updatedAt))
        .all();
    }

    const conditions = [eq(notes.userId, userId), isNull(notes.deletedAt)];
    if (options?.folderId !== undefined) {
      if (options.folderId === null) {
        conditions.push(isNull(notes.folderId));
      } else {
        conditions.push(eq(notes.folderId, options.folderId));
      }
    }

    return db
      .select({
        id: notes.id,
        folderId: notes.folderId,
        title: notes.title,
        isPinned: notes.isPinned,
        deletedAt: notes.deletedAt,
        createdAt: notes.createdAt,
        updatedAt: notes.updatedAt,
      })
      .from(notes)
      .where(and(...conditions))
      .orderBy(desc(notes.isPinned), desc(notes.updatedAt))
      .all();
  },

  findTrashedSummaries(userId: string): NoteSummary[] {
    return db
      .select({
        id: notes.id,
        folderId: notes.folderId,
        title: notes.title,
        isPinned: notes.isPinned,
        deletedAt: notes.deletedAt,
        createdAt: notes.createdAt,
        updatedAt: notes.updatedAt,
      })
      .from(notes)
      .where(and(eq(notes.userId, userId), isNotNull(notes.deletedAt)))
      .orderBy(desc(notes.deletedAt))
      .all();
  },

  findAllActive(userId: string): Note[] {
    return db
      .select()
      .from(notes)
      .where(and(eq(notes.userId, userId), isNull(notes.deletedAt)))
      .orderBy(desc(notes.isPinned), desc(notes.updatedAt))
      .all();
  },

  findById(userId: string, id: string): Note | undefined {
    return db
      .select()
      .from(notes)
      .where(and(eq(notes.userId, userId), eq(notes.id, id)))
      .get();
  },

  findByIds(userId: string, ids: string[]): NoteSummary[] {
    if (ids.length === 0) return [];
    return db
      .select({
        id: notes.id,
        folderId: notes.folderId,
        title: notes.title,
        isPinned: notes.isPinned,
        deletedAt: notes.deletedAt,
        createdAt: notes.createdAt,
        updatedAt: notes.updatedAt,
      })
      .from(notes)
      .where(and(eq(notes.userId, userId), inArray(notes.id, ids), isNull(notes.deletedAt)))
      .all();
  },

  create(data: NewNote): Note {
    db.insert(notes).values(data).run();
    const created = db
      .select()
      .from(notes)
      .where(and(eq(notes.userId, data.userId), eq(notes.id, data.id)))
      .get();
    if (!created) {
      throw new Error("Failed to create note");
    }
    return created;
  },

  update(
    userId: string,
    id: string,
    data: Partial<
      Pick<
        Note,
        "title" | "contentJson" | "contentText" | "folderId" | "isPinned" | "deletedAt" | "updatedAt"
      >
    >,
  ): Note | undefined {
    db.update(notes)
      .set(data)
      .where(and(eq(notes.userId, userId), eq(notes.id, id)))
      .run();
    return db
      .select()
      .from(notes)
      .where(and(eq(notes.userId, userId), eq(notes.id, id)))
      .get();
  },

  softDelete(userId: string, id: string, now: number): Note | undefined {
    db.update(notes)
      .set({ deletedAt: now, isPinned: false, updatedAt: now })
      .where(and(eq(notes.userId, userId), eq(notes.id, id)))
      .run();
    return db
      .select()
      .from(notes)
      .where(and(eq(notes.userId, userId), eq(notes.id, id)))
      .get();
  },

  restore(userId: string, id: string, now: number): Note | undefined {
    db.update(notes)
      .set({ deletedAt: null, updatedAt: now })
      .where(and(eq(notes.userId, userId), eq(notes.id, id)))
      .run();
    return db
      .select()
      .from(notes)
      .where(and(eq(notes.userId, userId), eq(notes.id, id)))
      .get();
  },

  hardDelete(userId: string, id: string): Attachment[] {
    const existing = db
      .select({ id: notes.id })
      .from(notes)
      .where(and(eq(notes.userId, userId), eq(notes.id, id)))
      .get();
    if (!existing) return [];

    const noteAttachments = db.select().from(attachments).where(eq(attachments.noteId, id)).all();
    db.transaction((tx) => {
      tx.delete(noteTags).where(eq(noteTags.noteId, id)).run();
      tx.delete(noteLinks).where(eq(noteLinks.sourceId, id)).run();
      tx.delete(noteLinks).where(eq(noteLinks.targetId, id)).run();
      tx.delete(attachments).where(eq(attachments.noteId, id)).run();
      tx.delete(notes)
        .where(and(eq(notes.userId, userId), eq(notes.id, id)))
        .run();
    });
    return noteAttachments;
  },
};
