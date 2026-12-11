interface GenericBlock {
  type?: string;
  props?: Record<string, unknown>;
  content?: unknown;
  children?: unknown[];
}

interface GenericInline {
  type?: string;
  text?: string;
  props?: Record<string, unknown>;
  content?: unknown;
}

function collectInline(items: unknown, textParts: string[], linkIds: Set<string>): void {
  if (typeof items === "string") {
    textParts.push(items);
    return;
  }
  if (!Array.isArray(items)) {
    if (items && typeof items === "object") {
      const obj = items as Record<string, unknown>;
      // Table content has rows -> cells
      if (Array.isArray(obj.rows)) {
        for (const row of obj.rows) {
          if (row && typeof row === "object" && Array.isArray((row as { cells?: unknown[] }).cells)) {
            for (const cell of (row as { cells: unknown[] }).cells) {
              collectInline(cell, textParts, linkIds);
            }
          }
        }
      }
    }
    return;
  }

  for (const item of items) {
    if (typeof item === "string") {
      textParts.push(item);
      continue;
    }
    if (!item || typeof item !== "object") continue;
    const inline = item as GenericInline;
    if (inline.type === "text" && typeof inline.text === "string") {
      textParts.push(inline.text);
    } else if (inline.type === "noteLink") {
      const noteId = inline.props?.noteId;
      const title = inline.props?.title;
      if (typeof noteId === "string" && noteId.length > 0) {
        linkIds.add(noteId);
      }
      if (typeof title === "string" && title.length > 0) {
        textParts.push(title);
      }
    } else if (inline.type === "link" && inline.content) {
      collectInline(inline.content, textParts, linkIds);
    } else if (inline.content) {
      collectInline(inline.content, textParts, linkIds);
    }
  }
}

function collectBlocks(blocks: unknown[], textParts: string[], linkIds: Set<string>): void {
  for (const raw of blocks) {
    if (!raw || typeof raw !== "object") continue;
    const block = raw as GenericBlock;

    if (block.type === "codeBlock" || block.type === "shikiCode") {
      if (typeof block.props?.code === "string") {
        textParts.push(block.props.code);
      }
    } else if (block.type === "mermaid") {
      if (typeof block.props?.code === "string") {
        textParts.push(block.props.code);
      }
    }

    if (block.content !== undefined) {
      collectInline(block.content, textParts, linkIds);
    }

    if (Array.isArray(block.children) && block.children.length > 0) {
      collectBlocks(block.children, textParts, linkIds);
    }
  }
}

export function extractContentMetadata(contentJson: string): {
  plainText: string;
  linkedNoteIds: string[];
} {
  try {
    const parsed: unknown = JSON.parse(contentJson);
    if (!Array.isArray(parsed)) {
      return { plainText: "", linkedNoteIds: [] };
    }

    const textParts: string[] = [];
    const linkIds = new Set<string>();
    collectBlocks(parsed, textParts, linkIds);

    return {
      plainText: textParts
        .map((part) => part.trim())
        .filter((part) => part.length > 0)
        .join("\n"),
      linkedNoteIds: Array.from(linkIds),
    };
  } catch {
    return { plainText: "", linkedNoteIds: [] };
  }
}
