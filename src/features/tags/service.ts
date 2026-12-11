import { randomUUID } from "node:crypto";
import { type Tag } from "@/db/schema";
import { tagsRepository } from "./repository";

export const tagsService = {
  listAll(userId: string): Tag[] {
    return tagsRepository.findAll(userId);
  },

  listForNote(userId: string, noteId: string): Tag[] {
    return tagsRepository.findByNoteId(userId, noteId);
  },

  listAllMappings(userId: string): Array<{ noteId: string; tagId: string }> {
    return tagsRepository.findAllNoteTagMappings(userId);
  },

  create(
    userId: string,
    input: { name: string; color: string },
  ): { ok: true; tag: Tag } | { ok: false; error: string } {
    const existing = tagsRepository.findByName(userId, input.name);
    if (existing) {
      return { ok: false, error: `Tag "${input.name}" đã tồn tại.` };
    }
    const tag = tagsRepository.create({
      id: randomUUID(),
      userId,
      name: input.name,
      color: input.color,
    });
    return { ok: true, tag };
  },

  update(userId: string, id: string, input: { name?: string; color?: string }): Tag | undefined {
    return tagsRepository.update(userId, id, input);
  },

  delete(userId: string, id: string): void {
    tagsRepository.delete(userId, id);
  },

  attachToNote(userId: string, noteId: string, tagId: string): boolean {
    return tagsRepository.attachToNote(userId, noteId, tagId);
  },

  detachFromNote(userId: string, noteId: string, tagId: string): boolean {
    return tagsRepository.detachFromNote(userId, noteId, tagId);
  },
};
