import { eq, lt } from "drizzle-orm";
import { db } from "@/db/client";
import { sessions, users, type NewUser, type Session, type User } from "@/db/schema";

export const authRepository = {
  findUserByUsername(username: string): User | undefined {
    return db.select().from(users).where(eq(users.username, username)).get();
  },

  findUserById(id: string): User | undefined {
    return db.select().from(users).where(eq(users.id, id)).get();
  },

  createUser(data: NewUser): User {
    db.insert(users).values(data).run();
    const created = db.select().from(users).where(eq(users.id, data.id)).get();
    if (!created) {
      throw new Error("Failed to create user");
    }
    return created;
  },

  createSession(data: { id: string; userId: string; expiresAt: number; createdAt: number }): void {
    db.insert(sessions).values(data).run();
  },

  findSessionWithUser(sessionId: string): { session: Session; user: User } | undefined {
    const row = db
      .select({
        session: sessions,
        user: users,
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(eq(sessions.id, sessionId))
      .get();
    return row;
  },

  updateSessionExpiry(sessionId: string, expiresAt: number): void {
    db.update(sessions).set({ expiresAt }).where(eq(sessions.id, sessionId)).run();
  },

  deleteSession(sessionId: string): void {
    db.delete(sessions).where(eq(sessions.id, sessionId)).run();
  },

  deleteExpiredSessions(now: number): void {
    db.delete(sessions).where(lt(sessions.expiresAt, now)).run();
  },
};
