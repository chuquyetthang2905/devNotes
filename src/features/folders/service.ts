import { randomUUID } from "node:crypto";
import { type Folder } from "@/db/schema";
import { foldersRepository } from "./repository";

function isDescendant(allFolders: Folder[], candidateParentId: string, folderId: string): boolean {
  const byId = new Map(allFolders.map((f) => [f.id, f]));
  let current: string | null = candidateParentId;
  const visited = new Set<string>();

  while (current) {
    if (current === folderId) return true;
    if (visited.has(current)) break;
    visited.add(current);
    current = byId.get(current)?.parentId ?? null;
  }
  return false;
}

export const foldersService = {
  listAll(userId: string): Folder[] {
    return foldersRepository.findAll(userId);
  },

  create(userId: string, input: { name: string; parentId?: string | null }): Folder {
    const existing = foldersRepository.findAll(userId);
    const parentId =
      input.parentId && existing.some((f) => f.id === input.parentId) ? input.parentId : null;
    const siblings = existing.filter((f) => f.parentId === parentId);
    const maxPos = siblings.reduce((max, f) => Math.max(max, f.position), -1);

    return foldersRepository.create({
      id: randomUUID(),
      userId,
      name: input.name,
      parentId,
      position: maxPos + 1,
      createdAt: Date.now(),
    });
  },

  rename(userId: string, id: string, name: string): Folder | undefined {
    return foldersRepository.update(userId, id, { name });
  },

  move(
    userId: string,
    id: string,
    parentId: string | null,
  ): { ok: true; folder: Folder } | { ok: false; error: string } {
    if (id === parentId) {
      return { ok: false, error: "Không thể di chuyển thư mục vào chính nó." };
    }
    const all = foldersRepository.findAll(userId);
    if (parentId !== null) {
      if (!all.some((f) => f.id === parentId)) {
        return { ok: false, error: "Thư mục đích không tồn tại." };
      }
      if (isDescendant(all, parentId, id)) {
        return { ok: false, error: "Không thể di chuyển thư mục vào thư mục con của nó." };
      }
    }
    const updated = foldersRepository.update(userId, id, { parentId });
    if (!updated) {
      return { ok: false, error: "Không tìm thấy thư mục." };
    }
    return { ok: true, folder: updated };
  },

  deleteIfEmpty(userId: string, id: string): { ok: true } | { ok: false; error: string } {
    const folder = foldersRepository.findById(userId, id);
    if (!folder) {
      return { ok: false, error: "Không tìm thấy thư mục." };
    }
    const children = foldersRepository.countChildren(userId, id);
    if (children > 0) {
      return {
        ok: false,
        error: "Chỉ có thể xóa thư mục rỗng (hãy chuyển ghi chú/thư mục con ra ngoài trước).",
      };
    }
    foldersRepository.delete(userId, id);
    return { ok: true };
  },
};
