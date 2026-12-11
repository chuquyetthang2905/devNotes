"use server";

import { requireSession } from "@/features/auth/service";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { type SearchHit } from "./repository";
import { searchNotesSchema, type SearchNotesInput } from "./schema";
import { searchService } from "./service";

export async function searchNotesAction(
  input: SearchNotesInput,
): Promise<ActionResult<SearchHit[]>> {
  try {
    const session = await requireSession();
    const parsed = searchNotesSchema.safeParse(input);
    if (!parsed.success) {
      return fail("Từ khóa tìm kiếm không hợp lệ.");
    }
    const hits = searchService.search(session.userId, parsed.data.query, parsed.data.limit);
    return ok(hits);
  } catch (err) {
    return fail(err instanceof Error ? err.message : "Tìm kiếm thất bại.");
  }
}
