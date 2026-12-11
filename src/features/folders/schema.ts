import { z } from "zod";

export const createFolderSchema = z.object({
  name: z.string().trim().min(1, "Tên thư mục không được trống").max(100),
  parentId: z.string().uuid().nullable().optional(),
});

export const renameFolderSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1, "Tên thư mục không được trống").max(100),
});

export const moveFolderSchema = z.object({
  id: z.string().uuid(),
  parentId: z.string().uuid().nullable(),
});

export const deleteFolderSchema = z.object({
  id: z.string().uuid(),
});

export type CreateFolderInput = z.infer<typeof createFolderSchema>;
export type RenameFolderInput = z.infer<typeof renameFolderSchema>;
export type MoveFolderInput = z.infer<typeof moveFolderSchema>;
export type DeleteFolderInput = z.infer<typeof deleteFolderSchema>;
