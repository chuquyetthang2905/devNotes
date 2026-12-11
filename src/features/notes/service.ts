import { randomUUID } from "node:crypto";
import { type Note } from "@/db/schema";
import { attachmentsService } from "@/features/attachments/service";
import { foldersRepository } from "@/features/folders/repository";
import { extractContentMetadata } from "@/features/links/extract";
import { linksRepository } from "@/features/links/repository";
import { notesRepository, type NoteSummary } from "./repository";

export const notesService = {
  listActive(
    userId: string,
    options?: { folderId?: string | null; tagId?: string },
  ): NoteSummary[] {
    return notesRepository.findActiveSummaries(userId, options);
  },

  listTrashed(userId: string): NoteSummary[] {
    return notesRepository.findTrashedSummaries(userId);
  },

  getById(userId: string, id: string): Note | undefined {
    return notesRepository.findById(userId, id);
  },

  create(userId: string, input: { title?: string; folderId?: string | null }): Note {
    let validFolderId: string | null = null;
    if (input.folderId) {
      const folder = foldersRepository.findById(userId, input.folderId);
      if (folder) {
        validFolderId = folder.id;
      }
    }

    const now = Date.now();
    const id = randomUUID();
    return notesRepository.create({
      id,
      userId,
      folderId: validFolderId,
      title: input.title && input.title.length > 0 ? input.title : "Ghi chú mới",
      contentJson: "[]",
      contentText: "",
      isPinned: false,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    });
  },

  update(
    userId: string,
    input: {
      id: string;
      title?: string;
      contentJson?: string;
      folderId?: string | null;
      isPinned?: boolean;
    },
  ): Note | undefined {
    const existing = notesRepository.findById(userId, input.id);
    if (!existing) {
      return undefined;
    }

    const patch: Partial<
      Pick<Note, "title" | "contentJson" | "contentText" | "folderId" | "isPinned" | "updatedAt">
    > = {
      updatedAt: Date.now(),
    };

    if (input.title !== undefined) {
      patch.title = input.title.trim().length > 0 ? input.title.trim() : "Không có tiêu đề";
    }

    if (input.folderId !== undefined) {
      if (input.folderId === null) {
        patch.folderId = null;
      } else {
        const folder = foldersRepository.findById(userId, input.folderId);
        if (folder) {
          patch.folderId = folder.id;
        }
      }
    }

    if (input.isPinned !== undefined) {
      patch.isPinned = input.isPinned;
    }

    let linkedNoteIds: string[] | null = null;
    if (input.contentJson !== undefined) {
      const metadata = extractContentMetadata(input.contentJson);
      patch.contentJson = input.contentJson;
      patch.contentText = metadata.plainText;
      linkedNoteIds = metadata.linkedNoteIds;
    }

    const updated = notesRepository.update(userId, input.id, patch);
    if (updated && linkedNoteIds !== null) {
      linksRepository.replaceLinksForSource(userId, input.id, linkedNoteIds);
    }

    return updated;
  },

  softDelete(userId: string, id: string): Note | undefined {
    return notesRepository.softDelete(userId, id, Date.now());
  },

  restore(userId: string, id: string): Note | undefined {
    return notesRepository.restore(userId, id, Date.now());
  },

  async hardDelete(userId: string, id: string): Promise<boolean> {
    const existing = notesRepository.findById(userId, id);
    if (!existing) {
      return false;
    }
    const deletedAttachments = notesRepository.hardDelete(userId, id);
    await attachmentsService.deleteAttachmentFiles(deletedAttachments);
    return true;
  },
};
