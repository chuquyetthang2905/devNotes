"use server";

import { revalidatePath } from "next/cache";
import { type Tag } from "@/db/schema";
import { requireSession } from "@/features/auth/service";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import {
  createTagSchema,
  deleteTagSchema,
  noteTagMutationSchema,
  updateTagSchema,
  type CreateTagInput,
  type DeleteTagInput,
  type NoteTagMutationInput,
  type UpdateTagInput,
} from "./schema";
import { tagsService } from "./service";

export async function createTagAction(input: CreateTagInput): Promise<ActionResult<Tag>> {
  try {
    const session = await requireSession();
    const parsed = createTagSchema.safeParse(input);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.");
    }
    const result = tagsService.create(session.userId, parsed.data);
    if (!result.ok) {
      return fail(result.error);
    }
    revalidatePath("/", "layout");
    return ok(result.tag);
  } catch (err) {
    return fail(err instanceof Error ? err.message : "Không thể tạo tag.");
  }
}

export async function updateTagAction(input: UpdateTagInput): Promise<ActionResult<Tag>> {
  try {
    const session = await requireSession();
    const parsed = updateTagSchema.safeParse(input);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.");
    }
    const updated = tagsService.update(session.userId, parsed.data.id, {
      name: parsed.data.name,
      color: parsed.data.color,
    });
    if (!updated) {
      return fail("Không tìm thấy tag.");
    }
    revalidatePath("/", "layout");
    return ok(updated);
  } catch (err) {
    return fail(err instanceof Error ? err.message : "Không thể cập nhật tag.");
  }
}

export async function deleteTagAction(
  input: DeleteTagInput,
): Promise<ActionResult<{ id: string }>> {
  try {
    const session = await requireSession();
    const parsed = deleteTagSchema.safeParse(input);
    if (!parsed.success) {
      return fail("ID tag không hợp lệ.");
    }
    tagsService.delete(session.userId, parsed.data.id);
    revalidatePath("/", "layout");
    return ok({ id: parsed.data.id });
  } catch (err) {
    return fail(err instanceof Error ? err.message : "Không thể xóa tag.");
  }
}

export async function attachTagToNoteAction(
  input: NoteTagMutationInput,
): Promise<ActionResult<NoteTagMutationInput>> {
  try {
    const session = await requireSession();
    const parsed = noteTagMutationSchema.safeParse(input);
    if (!parsed.success) {
      return fail("Dữ liệu không hợp lệ.");
    }
    const attached = tagsService.attachToNote(
      session.userId,
      parsed.data.noteId,
      parsed.data.tagId,
    );
    if (!attached) {
      return fail("Không tìm thấy ghi chú hoặc tag.");
    }
    revalidatePath("/", "layout");
    revalidatePath(`/notes/${parsed.data.noteId}`);
    return ok(parsed.data);
  } catch (err) {
    return fail(err instanceof Error ? err.message : "Không thể gắn tag.");
  }
}

export async function detachTagFromNoteAction(
  input: NoteTagMutationInput,
): Promise<ActionResult<NoteTagMutationInput>> {
  try {
    const session = await requireSession();
    const parsed = noteTagMutationSchema.safeParse(input);
    if (!parsed.success) {
      return fail("Dữ liệu không hợp lệ.");
    }
    const detached = tagsService.detachFromNote(
      session.userId,
      parsed.data.noteId,
      parsed.data.tagId,
    );
    if (!detached) {
      return fail("Không tìm thấy ghi chú.");
    }
    revalidatePath("/", "layout");
    revalidatePath(`/notes/${parsed.data.noteId}`);
    return ok(parsed.data);
  } catch (err) {
    return fail(err instanceof Error ? err.message : "Không thể gỡ tag.");
  }
}
