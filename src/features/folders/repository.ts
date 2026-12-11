import { and, asc, count, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { folders, notes, type Folder, type NewFolder } from "@/db/schema";

export const foldersRepository = {
  findAll(userId: string): Folder[] {
    return db
      .select()
      .from(folders)
      .where(eq(folders.userId, userId))
      .orderBy(asc(folders.position), asc(folders.name))
      .all();
  },

  findById(userId: string, id: string): Folder | undefined {
    return db
      .select()
      .from(folders)
      .where(and(eq(folders.userId, userId), eq(folders.id, id)))
      .get();
  },

  create(data: NewFolder): Folder {
    db.insert(folders).values(data).run();
    const created = db
      .select()
      .from(folders)
      .where(and(eq(folders.userId, data.userId), eq(folders.id, data.id)))
      .get();
    if (!created) {
      throw new Error("Failed to create folder");
    }
    return created;
  },

  update(
    userId: string,
    id: string,
    data: Partial<Pick<Folder, "name" | "parentId" | "position">>,
  ): Folder | undefined {
    db.update(folders)
      .set(data)
      .where(and(eq(folders.userId, userId), eq(folders.id, id)))
      .run();
    return db
      .select()
      .from(folders)
      .where(and(eq(folders.userId, userId), eq(folders.id, id)))
      .get();
  },

  countChildren(userId: string, id: string): number {
    const childFolders = db
      .select({ value: count() })
      .from(folders)
      .where(and(eq(folders.userId, userId), eq(folders.parentId, id)))
      .get();
    const childNotes = db
      .select({ value: count() })
      .from(notes)
      .where(and(eq(notes.userId, userId), eq(notes.folderId, id)))
      .get();
    return (childFolders?.value ?? 0) + (childNotes?.value ?? 0);
  },

  delete(userId: string, id: string): void {
    db.delete(folders)
      .where(and(eq(folders.userId, userId), eq(folders.id, id)))
      .run();
  },
};
