import { z } from "zod";

export const searchNotesSchema = z.object({
  query: z.string().trim().max(200),
  limit: z.number().int().min(1).max(50).default(20),
});

export type SearchNotesInput = z.infer<typeof searchNotesSchema>;
