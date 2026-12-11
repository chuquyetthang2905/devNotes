import { z } from "zod";

export const createNoteSchema = z.object({
  title: z.string().trim().max(200).optional(),
  folderId: z.string().uuid().nullable().optional(),
});

export const updateNoteSchema = z.object({
  id: z.string().uuid(),
  title: z.string().max(200).optional(),
  contentJson: z.string().optional(),
  folderId: z.string().uuid().nullable().optional(),
  isPinned: z.boolean().optional(),
});

export const noteIdSchema = z.object({
  id: z.string().uuid(),
});

export const moveNoteSchema = z.object({
  id: z.string().uuid(),
  folderId: z.string().uuid().nullable(),
});

export const togglePinNoteSchema = z.object({
  id: z.string().uuid(),
  isPinned: z.boolean(),
});

export type CreateNoteInput = z.infer<typeof createNoteSchema>;
export type UpdateNoteInput = z.infer<typeof updateNoteSchema>;
export type MoveNoteInput = z.infer<typeof moveNoteSchema>;
export type TogglePinNoteInput = z.infer<typeof togglePinNoteSchema>;
