"use server";

import { revalidatePath } from "next/cache";
import { type Folder } from "@/db/schema";
import { requireSession } from "@/features/auth/service";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import {
  createFolderSchema,
  deleteFolderSchema,
  moveFolderSchema,
  renameFolderSchema,
  type CreateFolderInput,
  type DeleteFolderInput,
  type MoveFolderInput,
  type RenameFolderInput,
} from "./schema";
import { foldersService } from "./service";

export async function createFolderAction(
  input: CreateFolderInput,
): Promise<ActionResult<Folder>> {
  try {
    const session = await requireSession();
    const parsed = createFolderSchema.safeParse(input);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.");
    }
    const folder = foldersService.create(session.userId, parsed.data);
    revalidatePath("/", "layout");
    return ok(folder);
  } catch (err) {
    return fail(err instanceof Error ? err.message : "Không thể tạo thư mục.");
  }
}

export async function renameFolderAction(
  input: RenameFolderInput,
): Promise<ActionResult<Folder>> {
  try {
    const session = await requireSession();
    const parsed = renameFolderSchema.safeParse(input);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.");
    }
    const folder = foldersService.rename(session.userId, parsed.data.id, parsed.data.name);
    if (!folder) {
      return fail("Không tìm thấy thư mục.");
    }
    revalidatePath("/", "layout");
    return ok(folder);
  } catch (err) {
    return fail(err instanceof Error ? err.message : "Không thể đổi tên thư mục.");
  }
}

export async function moveFolderAction(input: MoveFolderInput): Promise<ActionResult<Folder>> {
  try {
    const session = await requireSession();
    const parsed = moveFolderSchema.safeParse(input);
    if (!parsed.success) {
      return fail("Dữ liệu không hợp lệ.");
    }
    const result = foldersService.move(session.userId, parsed.data.id, parsed.data.parentId);
    if (!result.ok) {
      return fail(result.error);
    }
    revalidatePath("/", "layout");
    return ok(result.folder);
  } catch (err) {
    return fail(err instanceof Error ? err.message : "Không thể di chuyển thư mục.");
  }
}

export async function deleteFolderAction(
  input: DeleteFolderInput,
): Promise<ActionResult<{ id: string }>> {
  try {
    const session = await requireSession();
    const parsed = deleteFolderSchema.safeParse(input);
    if (!parsed.success) {
      return fail("ID thư mục không hợp lệ.");
    }
    const result = foldersService.deleteIfEmpty(session.userId, parsed.data.id);
    if (!result.ok) {
      return fail(result.error);
    }
    revalidatePath("/", "layout");
    return ok({ id: parsed.data.id });
  } catch (err) {
    return fail(err instanceof Error ? err.message : "Không thể xóa thư mục.");
  }
}
