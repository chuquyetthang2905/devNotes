import { searchRepository, type SearchHit } from "./repository";

export const searchService = {
  search(userId: string, query: string, limit = 20): SearchHit[] {
    if (!query.trim()) {
      return [];
    }
    return searchRepository.searchNotes(userId, query, limit);
  },
};
