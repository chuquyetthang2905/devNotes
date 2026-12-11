import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { noteLinks, notes } from "@/db/schema";

export interface BacklinkItem {
  id: string;
  title: string;
  updatedAt: number;
}

export interface GraphEdge {
  sourceId: string;
  targetId: string;
}

export const linksRepository = {
  replaceLinksForSource(userId: string, sourceId: string, targetIds: string[]): void {
    const uniqueTargets = Array.from(new Set(targetIds.filter((id) => id && id !== sourceId)));

    db.transaction((tx) => {
      tx.delete(noteLinks).where(eq(noteLinks.sourceId, sourceId)).run();
      if (uniqueTargets.length === 0) return;

      for (const targetId of uniqueTargets) {
        const targetExists = tx
          .select({ id: notes.id })
          .from(notes)
          .where(and(eq(notes.userId, userId), eq(notes.id, targetId)))
          .get();
        if (targetExists) {
          tx.insert(noteLinks).values({ sourceId, targetId }).onConflictDoNothing().run();
        }
      }
    });
  },

  findBacklinks(userId: string, targetId: string): BacklinkItem[] {
    return db
      .select({
        id: notes.id,
        title: notes.title,
        updatedAt: notes.updatedAt,
      })
      .from(noteLinks)
      .innerJoin(notes, eq(noteLinks.sourceId, notes.id))
      .where(
        and(eq(notes.userId, userId), eq(noteLinks.targetId, targetId), isNull(notes.deletedAt)),
      )
      .all();
  },

  findAllActiveLinks(userId: string): GraphEdge[] {
    const allLinks = db.select().from(noteLinks).all();
    const activeIds = new Set(
      db
        .select({ id: notes.id })
        .from(notes)
        .where(and(eq(notes.userId, userId), isNull(notes.deletedAt)))
        .all()
        .map((n) => n.id),
    );
    return allLinks.filter((l) => activeIds.has(l.sourceId) && activeIds.has(l.targetId));
  },
};
