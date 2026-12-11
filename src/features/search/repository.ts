import { getSqlite } from "@/db/client";

export interface SearchHit {
  noteId: string;
  title: string;
  snippet: string;
  rank: number;
}

function buildFtsQuery(raw: string): string {
  const tokens = raw
    .trim()
    .split(/\s+/)
    .map((t) => t.replace(/["'()*^:]/g, "").trim())
    .filter((t) => t.length > 0);

  if (tokens.length === 0) return "";
  return tokens.map((token) => `"${token}"*`).join(" ");
}

export const searchRepository = {
  searchNotes(userId: string, rawQuery: string, limit = 20): SearchHit[] {
    const ftsQuery = buildFtsQuery(rawQuery);
    if (!ftsQuery) return [];

    const sqlite = getSqlite();
    const stmt = sqlite.prepare(`
      SELECT
        note_id AS noteId,
        title,
        snippet(notes_fts, 3, '[[HIGHLIGHT]]', '[[/HIGHLIGHT]]', '…', 20) AS snippet,
        bm25(notes_fts, 0.0, 0.0, 5.0, 1.0) AS rank
      FROM notes_fts
      WHERE notes_fts MATCH ? AND user_id = ?
      ORDER BY rank
      LIMIT ?
    `);

    const rows = stmt.all(ftsQuery, userId, limit) as SearchHit[];
    return rows;
  },
};
