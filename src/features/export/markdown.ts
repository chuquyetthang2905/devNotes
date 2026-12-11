import { type Note, type Tag } from "@/db/schema";

interface GenericBlock {
  id?: string;
  type?: string;
  props?: Record<string, unknown>;
  content?: unknown;
  children?: unknown[];
}

interface GenericInline {
  type?: string;
  text?: string;
  styles?: Record<string, unknown>;
  props?: Record<string, unknown>;
  href?: string;
  content?: unknown;
}

export interface MarkdownExportOptions {
  tags: Tag[];
  assetPathPrefix?: string; // e.g. "assets/" or "../assets/"
  attachmentExtById?: Map<string, string>;
  noteSlugPrefix?: string;
}

export function sanitizeFilename(name: string): string {
  const cleaned = name
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "-")
    .replace(/\s+/g, " ")
    .slice(0, 80);
  return cleaned.length > 0 ? cleaned : "untitled";
}

function serializeInline(items: unknown): string {
  if (typeof items === "string") return items;
  if (!Array.isArray(items)) return "";

  return items
    .map((raw) => {
      if (typeof raw === "string") return raw;
      if (!raw || typeof raw !== "object") return "";
      const item = raw as GenericInline;

      if (item.type === "text" && typeof item.text === "string") {
        let text = item.text;
        const styles = item.styles ?? {};
        if (styles.code) text = `\`${text}\``;
        if (styles.bold) text = `**${text}**`;
        if (styles.italic) text = `*${text}*`;
        if (styles.strike) text = `~~${text}~~`;
        return text;
      }

      if (item.type === "link") {
        const label = serializeInline(item.content);
        const href = typeof item.href === "string" ? item.href : "";
        return `[${label || href}](${href})`;
      }

      if (item.type === "noteLink") {
        const title = typeof item.props?.title === "string" ? item.props.title : "Note";
        return `[[${title}]]`;
      }

      if (item.content) {
        return serializeInline(item.content);
      }

      return "";
    })
    .join("");
}

function serializeTable(content: unknown): string {
  if (!content || typeof content !== "object") return "";
  const rows = (content as { rows?: Array<{ cells?: unknown[] }> }).rows;
  if (!Array.isArray(rows) || rows.length === 0) return "";

  const lines: string[] = [];
  rows.forEach((row, rowIndex) => {
    const cells = Array.isArray(row.cells)
      ? row.cells.map((cell) => serializeInline(cell).replace(/\|/g, "\\|"))
      : [];
    lines.push(`| ${cells.join(" | ")} |`);
    if (rowIndex === 0) {
      lines.push(`| ${cells.map(() => "---").join(" | ")} |`);
    }
  });
  return lines.join("\n");
}

function rewriteImageUrl(
  url: string,
  assetPathPrefix: string,
  attachmentExtById?: Map<string, string>,
): string {
  const match = url.match(/^\/api\/files\/([0-9a-f-]{36})$/i);
  if (!match) return url;
  const id = match[1];
  const ext = attachmentExtById?.get(id) ?? "webp";
  return `${assetPathPrefix}${id}.${ext}`;
}

export function serializeNoteToMarkdown(
  note: Note,
  options: MarkdownExportOptions,
): { markdown: string } {
  const assetPrefix = options.assetPathPrefix ?? "assets/";

  const frontmatterLines = [
    "---",
    `title: "${note.title.replace(/"/g, '\\"')}"`,
    `tags: [${options.tags.map((t) => `"${t.name.replace(/"/g, '\\"')}"`).join(", ")}]`,
    `created_at: "${new Date(note.createdAt).toISOString()}"`,
    `updated_at: "${new Date(note.updatedAt).toISOString()}"`,
    "---",
    "",
    `# ${note.title}`,
    "",
  ];

  let blocks: GenericBlock[] = [];
  try {
    const parsed: unknown = JSON.parse(note.contentJson);
    if (Array.isArray(parsed)) {
      blocks = parsed as GenericBlock[];
    }
  } catch {
    blocks = [];
  }

  let numberedIndex = 0;

  function renderBlocks(list: GenericBlock[], indent = ""): string[] {
    const out: string[] = [];

    for (const block of list) {
      const type = block.type ?? "paragraph";
      if (type !== "numberedListItem") {
        numberedIndex = 0;
      }

      switch (type) {
        case "heading": {
          const level = Number(block.props?.level ?? 1);
          const hashes = "#".repeat(Math.min(6, Math.max(1, level)));
          out.push(`${indent}${hashes} ${serializeInline(block.content)}`);
          break;
        }
        case "bulletListItem": {
          out.push(`${indent}- ${serializeInline(block.content)}`);
          break;
        }
        case "numberedListItem": {
          numberedIndex += 1;
          out.push(`${indent}${numberedIndex}. ${serializeInline(block.content)}`);
          break;
        }
        case "checkListItem": {
          const checked = Boolean(block.props?.checked);
          out.push(`${indent}- [${checked ? "x" : " "}] ${serializeInline(block.content)}`);
          break;
        }
        case "quote": {
          const text = serializeInline(block.content);
          out.push(`${indent}> ${text}`);
          break;
        }
        case "callout": {
          const variant = String(block.props?.variant ?? "note").toUpperCase();
          const text = serializeInline(block.content);
          out.push(`${indent}> [!${variant}]`);
          out.push(`${indent}> ${text}`);
          break;
        }
        case "codeBlock": {
          const lang = String(block.props?.language ?? "");
          const text = serializeInline(block.content);
          out.push(`${indent}\`\`\`${lang}\n${text}\n${indent}\`\`\``);
          break;
        }
        case "shikiCode": {
          const lang = String(block.props?.language ?? "plaintext");
          const code = String(block.props?.code ?? "");
          out.push(`${indent}\`\`\`${lang}\n${code}\n${indent}\`\`\``);
          break;
        }
        case "mermaid": {
          const code = String(block.props?.code ?? "");
          out.push(`${indent}\`\`\`mermaid\n${code}\n${indent}\`\`\``);
          break;
        }
        case "image": {
          const rawUrl = String(block.props?.url ?? "");
          const caption = String(block.props?.caption ?? "image");
          const url = rewriteImageUrl(rawUrl, assetPrefix, options.attachmentExtById);
          out.push(`${indent}![${caption}](${url})`);
          break;
        }
        case "table": {
          out.push(serializeTable(block.content));
          break;
        }
        default: {
          const text = serializeInline(block.content);
          out.push(`${indent}${text}`);
          break;
        }
      }

      if (Array.isArray(block.children) && block.children.length > 0) {
        out.push(...renderBlocks(block.children as GenericBlock[], `${indent}  `));
      }
    }

    return out;
  }

  const bodyLines = renderBlocks(blocks);
  const markdown = [...frontmatterLines, ...bodyLines].join("\n\n").replace(/\n{3,}/g, "\n\n") + "\n";

  return { markdown };
}
