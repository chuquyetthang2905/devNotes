import { requirePageSession } from "@/features/auth/service";
import { foldersService } from "@/features/folders/service";
import { KnowledgeGraph } from "@/features/links/components/knowledge-graph";
import { linksRepository } from "@/features/links/repository";
import { notesService } from "@/features/notes/service";
import { tagsService } from "@/features/tags/service";

export const dynamic = "force-dynamic";

export default async function GraphPage() {
  const session = await requirePageSession();
  const userId = session.userId;

  const notes = notesService.listActive(userId);
  const edges = linksRepository.findAllActiveLinks(userId);
  const folders = foldersService.listAll(userId);
  const tags = tagsService.listAll(userId);
  const noteTagMappings = tagsService.listAllMappings(userId);

  return (
    <KnowledgeGraph
      notes={notes}
      edges={edges}
      folders={folders}
      tags={tags}
      noteTagMappings={noteTagMappings}
    />
  );
}
