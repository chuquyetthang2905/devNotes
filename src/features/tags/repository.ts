import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { notes, noteTags, tags, type NewTag, type Tag } from "@/db/schema";

export const tagsRepository = {
  findAll(userId: string): Tag[] {
    return db
      .select()
      .from(tags)
      .where(eq(tags.userId, userId))
      .orderBy(asc(tags.name))
      .all();
  },

  findById(userId: string, id: string): Tag | undefined {
    return db
      .select()
      .from(tags)
      .where(and(eq(tags.userId, userId), eq(tags.id, id)))
      .get();
  },

  findByName(userId: string, name: string): Tag | undefined {
    return db
      .select()
      .from(tags)
      .where(and(eq(tags.userId, userId), eq(tags.name, name)))
      .get();
  },

  create(data: NewTag): Tag {
    db.insert(tags).values(data).run();
    const created = db
      .select()
      .from(tags)
      .where(and(eq(tags.userId, data.userId), eq(tags.id, data.id)))
      .get();
    if (!created) {
      throw new Error("Failed to create tag");
    }
    return created;
  },

  update(
    userId: string,
    id: string,
    data: Partial<Pick<Tag, "name" | "color">>,
  ): Tag | undefined {
    db.update(tags)
      .set(data)
      .where(and(eq(tags.userId, userId), eq(tags.id, id)))
      .run();
    return db
      .select()
      .from(tags)
      .where(and(eq(tags.userId, userId), eq(tags.id, id)))
      .get();
  },

  delete(userId: string, id: string): void {
    db.delete(tags)
      .where(and(eq(tags.userId, userId), eq(tags.id, id)))
      .run();
  },

  findByNoteId(userId: string, noteId: string): Tag[] {
    return db
      .select({
        id: tags.id,
        userId: tags.userId,
        name: tags.name,
        color: tags.color,
      })
      .from(tags)
      .innerJoin(noteTags, eq(noteTags.tagId, tags.id))
      .innerJoin(notes, eq(noteTags.noteId, notes.id))
      .where(and(eq(tags.userId, userId), eq(notes.userId, userId), eq(noteTags.noteId, noteId)))
      .orderBy(asc(tags.name))
      .all();
  },

  findAllNoteTagMappings(userId: string): Array<{ noteId: string; tagId: string }> {
    return db
      .select({
        noteId: noteTags.noteId,
        tagId: noteTags.tagId,
      })
      .from(noteTags)
      .innerJoin(notes, eq(noteTags.noteId, notes.id))
      .where(eq(notes.userId, userId))
      .all();
  },

  attachToNote(userId: string, noteId: string, tagId: string): boolean {
    const ownedNote = db
      .select({ id: notes.id })
      .from(notes)
      .where(and(eq(notes.userId, userId), eq(notes.id, noteId)))
      .get();
    const ownedTag = db
      .select({ id: tags.id })
      .from(tags)
      .where(and(eq(tags.userId, userId), eq(tags.id, tagId)))
      .get();
    if (!ownedNote || !ownedTag) return false;
    db.insert(noteTags).values({ noteId, tagId }).onConflictDoNothing().run();
    return true;
  },

  detachFromNote(userId: string, noteId: string, tagId: string): boolean {
    const ownedNote = db
      .select({ id: notes.id })
      .from(notes)
      .where(and(eq(notes.userId, userId), eq(notes.id, noteId)))
      .get();
    if (!ownedNote) return false;
    db.delete(noteTags)
      .where(and(eq(noteTags.noteId, noteId), eq(noteTags.tagId, tagId)))
      .run();
    return true;
  },
};
