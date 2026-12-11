"use server";

import { revalidatePath } from "next/cache";
import { type Note } from "@/db/schema";
import { requireSession } from "@/features/auth/service";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { type NoteSummary } from "./repository";
import {
  createNoteSchema,
  moveNoteSchema,
  noteIdSchema,
  togglePinNoteSchema,
  updateNoteSchema,
  type CreateNoteInput,
  type MoveNoteInput,
  type TogglePinNoteInput,
  type UpdateNoteInput,
} from "./schema";
import { notesService } from "./service";

export async function createNoteAction(
  input: CreateNoteInput = {},
): Promise<ActionResult<Note>> {
  try {
    const session = await requireSession();
    const parsed = createNoteSchema.safeParse(input);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.");
    }
    const note = notesService.create(session.userId, parsed.data);
    revalidatePath("/", "layout");
    return ok(note);
  } catch (err) {
    return fail(err instanceof Error ? err.message : "Không thể tạo ghi chú.");
  }
}

export async function updateNoteAction(input: UpdateNoteInput): Promise<ActionResult<Note>> {
  try {
    const session = await requireSession();
    const parsed = updateNoteSchema.safeParse(input);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.");
    }
    const updated = notesService.update(session.userId, parsed.data);
    if (!updated) {
      return fail("Không tìm thấy ghi chú.");
    }
    revalidatePath("/", "layout");
    revalidatePath(`/notes/${updated.id}`);
    return ok(updated);
  } catch (err) {
    return fail(err instanceof Error ? err.message : "Không thể lưu ghi chú.");
  }
}

export async function togglePinNoteAction(
  input: TogglePinNoteInput,
): Promise<ActionResult<Note>> {
  try {
    const session = await requireSession();
    const parsed = togglePinNoteSchema.safeParse(input);
    if (!parsed.success) {
      return fail("Dữ liệu không hợp lệ.");
    }
    const updated = notesService.update(session.userId, {
      id: parsed.data.id,
      isPinned: parsed.data.isPinned,
    });
    if (!updated) {
      return fail("Không tìm thấy ghi chú.");
    }
    revalidatePath("/", "layout");
    return ok(updated);
  } catch (err) {
    return fail(err instanceof Error ? err.message : "Không thể cập nhật ghim.");
  }
}

export async function moveNoteAction(input: MoveNoteInput): Promise<ActionResult<Note>> {
  try {
    const session = await requireSession();
    const parsed = moveNoteSchema.safeParse(input);
    if (!parsed.success) {
      return fail("Dữ liệu không hợp lệ.");
    }
    const updated = notesService.update(session.userId, {
      id: parsed.data.id,
      folderId: parsed.data.folderId,
    });
    if (!updated) {
      return fail("Không tìm thấy ghi chú.");
    }
    revalidatePath("/", "layout");
    return ok(updated);
  } catch (err) {
    return fail(err instanceof Error ? err.message : "Không thể di chuyển ghi chú.");
  }
}

export async function softDeleteNoteAction(input: { id: string }): Promise<ActionResult<Note>> {
  try {
    const session = await requireSession();
    const parsed = noteIdSchema.safeParse(input);
    if (!parsed.success) {
      return fail("ID ghi chú không hợp lệ.");
    }
    const deleted = notesService.softDelete(session.userId, parsed.data.id);
    if (!deleted) {
      return fail("Không tìm thấy ghi chú.");
    }
    revalidatePath("/", "layout");
    return ok(deleted);
  } catch (err) {
    return fail(err instanceof Error ? err.message : "Không thể chuyển vào thùng rác.");
  }
}

export async function restoreNoteAction(input: { id: string }): Promise<ActionResult<Note>> {
  try {
    const session = await requireSession();
    const parsed = noteIdSchema.safeParse(input);
    if (!parsed.success) {
      return fail("ID ghi chú không hợp lệ.");
    }
    const restored = notesService.restore(session.userId, parsed.data.id);
    if (!restored) {
      return fail("Không tìm thấy ghi chú.");
    }
    revalidatePath("/", "layout");
    return ok(restored);
  } catch (err) {
    return fail(err instanceof Error ? err.message : "Không thể khôi phục ghi chú.");
  }
}

export async function hardDeleteNoteAction(input: {
  id: string;
}): Promise<ActionResult<{ id: string }>> {
  try {
    const session = await requireSession();
    const parsed = noteIdSchema.safeParse(input);
    if (!parsed.success) {
      return fail("ID ghi chú không hợp lệ.");
    }
    const deleted = await notesService.hardDelete(session.userId, parsed.data.id);
    if (!deleted) {
      return fail("Không tìm thấy ghi chú.");
    }
    revalidatePath("/", "layout");
    return ok({ id: parsed.data.id });
  } catch (err) {
    return fail(err instanceof Error ? err.message : "Không thể xóa vĩnh viễn ghi chú.");
  }
}

export async function listActiveNotesAction(): Promise<ActionResult<NoteSummary[]>> {
  try {
    const session = await requireSession();
    return ok(notesService.listActive(session.userId));
  } catch (err) {
    return fail(err instanceof Error ? err.message : "Không thể tải danh sách ghi chú.");
  }
}
