"use client";

import "@xyflow/react/dist/style.css";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import dagre from "dagre";
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import { type Folder, type Tag } from "@/db/schema";
import { type GraphEdge } from "@/features/links/repository";
import { type NoteSummary } from "@/features/notes/repository";

interface KnowledgeGraphProps {
  notes: NoteSummary[];
  edges: GraphEdge[];
  folders: Folder[];
  tags: Tag[];
  noteTagMappings: Array<{ noteId: string; tagId: string }>;
}

const NODE_WIDTH = 200;
const NODE_HEIGHT = 48;

function buildLayout(
  filteredNotes: NoteSummary[],
  filteredEdges: GraphEdge[],
): { nodes: Node[]; edges: Edge[] } {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: "LR", nodesep: 40, ranksep: 80 });

  for (const note of filteredNotes) {
    g.setNode(note.id, { width: NODE_WIDTH, height: NODE_HEIGHT });
  }
  for (const edge of filteredEdges) {
    g.setEdge(edge.sourceId, edge.targetId);
  }

  dagre.layout(g);

  const nodes: Node[] = filteredNotes.map((note) => {
    const pos = g.node(note.id) as { x: number; y: number } | undefined;
    return {
      id: note.id,
      position: {
        x: (pos?.x ?? 0) - NODE_WIDTH / 2,
        y: (pos?.y ?? 0) - NODE_HEIGHT / 2,
      },
      data: { label: note.title },
      style: {
        width: NODE_WIDTH,
        borderRadius: 8,
        padding: "8px 12px",
        fontSize: 13,
        fontWeight: 500,
        border: "1px solid var(--border)",
        background: "var(--card)",
        color: "var(--card-foreground)",
        cursor: "pointer",
      },
    };
  });

  const edges: Edge[] = filteredEdges.map((edge) => ({
    id: `${edge.sourceId}->${edge.targetId}`,
    source: edge.sourceId,
    target: edge.targetId,
    animated: false,
    style: { strokeWidth: 1.5 },
  }));

  return { nodes, edges };
}

export function KnowledgeGraph({
  notes,
  edges,
  folders,
  tags,
  noteTagMappings,
}: KnowledgeGraphProps) {
  const router = useRouter();
  const [selectedFolderId, setSelectedFolderId] = useState<string>("");
  const [selectedTagId, setSelectedTagId] = useState<string>("");

  const { nodes: flowNodes, edges: flowEdges } = useMemo(() => {
    const filteredNotes = notes.filter((note) => {
      if (selectedFolderId && note.folderId !== selectedFolderId) {
        return false;
      }
      if (
        selectedTagId &&
        !noteTagMappings.some((m) => m.noteId === note.id && m.tagId === selectedTagId)
      ) {
        return false;
      }
      return true;
    });

    const visibleIds = new Set(filteredNotes.map((n) => n.id));
    const filteredEdges = edges.filter(
      (e) => visibleIds.has(e.sourceId) && visibleIds.has(e.targetId),
    );

    return buildLayout(filteredNotes, filteredEdges);
  }, [notes, edges, selectedFolderId, selectedTagId, noteTagMappings]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div>
          <h1 className="text-base font-semibold">Bản đồ kiến thức</h1>
          <p className="text-xs text-muted-foreground">
            {flowNodes.length} ghi chú · {flowEdges.length} liên kết (bấm vào node để mở ghi chú)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            aria-label="Lọc theo thư mục"
            value={selectedFolderId}
            onChange={(e) => setSelectedFolderId(e.target.value)}
            className="rounded-md border border-input bg-background px-2.5 py-1.5 text-xs outline-none"
          >
            <option value="">Tất cả thư mục</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc theo tag"
            value={selectedTagId}
            onChange={(e) => setSelectedTagId(e.target.value)}
            className="rounded-md border border-input bg-background px-2.5 py-1.5 text-xs outline-none"
          >
            <option value="">Tất cả tags</option>
            {tags.map((t) => (
              <option key={t.id} value={t.id}>
                #{t.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex-1">
        {flowNodes.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            Không có ghi chú nào phù hợp với bộ lọc hiện tại.
          </div>
        ) : (
          <ReactFlow
            nodes={flowNodes}
            edges={flowEdges}
            fitView
            onNodeClick={(_event, node) => {
              router.push(`/notes/${node.id}`);
            }}
          >
            <Background />
            <Controls />
            <MiniMap />
          </ReactFlow>
        )}
      </div>
    </div>
  );
}
