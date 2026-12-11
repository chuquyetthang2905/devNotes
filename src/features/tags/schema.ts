import { z } from "zod";

const hexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Màu phải theo định dạng hex (#rrggbb)");

export const createTagSchema = z.object({
  name: z.string().trim().min(1, "Tên tag không được trống").max(50),
  color: hexColorSchema.default("#3b82f6"),
});

export const updateTagSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(50).optional(),
  color: hexColorSchema.optional(),
});

export const deleteTagSchema = z.object({
  id: z.string().uuid(),
});

export const noteTagMutationSchema = z.object({
  noteId: z.string().uuid(),
  tagId: z.string().uuid(),
});

export type CreateTagInput = z.infer<typeof createTagSchema>;
export type UpdateTagInput = z.infer<typeof updateTagSchema>;
export type DeleteTagInput = z.infer<typeof deleteTagSchema>;
export type NoteTagMutationInput = z.infer<typeof noteTagMutationSchema>;
