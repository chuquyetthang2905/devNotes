"use client";

import { useEffect, useId, useState } from "react";
import { createReactBlockSpec } from "@blocknote/react";
import { AlertCircle, Code2, Eye, GitBranch } from "lucide-react";

const DEFAULT_MERMAID = `flowchart LR
  Client[Browser] -->|HTTPS| Caddy[Caddy Proxy]
  Caddy --> App[Next.js App]
  App --> DB[(SQLite WAL)]`;

function MermaidRenderer({
  code,
  onChange,
}: {
  code: string;
  onChange: (nextCode: string) => void;
}) {
  const [mode, setMode] = useState<"preview" | "edit">(code.trim() ? "preview" : "edit");
  const [svg, setSvg] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [isDark, setIsDark] = useState(false);
  const rawId = useId();
  const diagramId = `mmd-${rawId.replace(/[^a-zA-Z0-9]/g, "")}`;

  useEffect(() => {
    const checkDark = () => setIsDark(document.documentElement.classList.contains("dark"));
    checkDark();
    const observer = new MutationObserver(checkDark);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (mode !== "preview") return;
    let cancelled = false;

    async function renderDiagram() {
      if (!code.trim()) {
        setSvg("");
        setError(null);
        return;
      }
      try {
        const mermaidModule = await import("mermaid");
        const mermaid = mermaidModule.default;
        mermaid.initialize({
          startOnLoad: false,
          theme: isDark ? "dark" : "default",
          securityLevel: "strict",
        });
        const rendered = await mermaid.render(`${diagramId}-${Date.now()}`, code);
        if (!cancelled) {
          setSvg(rendered.svg);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setSvg("");
          setError(
            err instanceof Error
              ? err.message
              : "Cú pháp Mermaid không hợp lệ. Vui lòng kiểm tra lại.",
          );
        }
      }
    }

    void renderDiagram();
    return () => {
      cancelled = true;
    };
  }, [code, mode, isDark, diagramId]);

  return (
    <div
      className="my-2 w-full overflow-hidden rounded-lg border border-border bg-card"
      contentEditable={false}
    >
      <div className="flex items-center justify-between border-b border-border bg-muted/60 px-3 py-1.5 text-xs">
        <div className="flex items-center gap-1.5 font-medium text-muted-foreground">
          <GitBranch className="h-3.5 w-3.5" />
          <span>Mermaid Diagram</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMode("edit")}
            className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs ${
              mode === "edit"
                ? "bg-background font-medium text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
            Sửa code
          </button>
          <button
            type="button"
            onClick={() => setMode("preview")}
            className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs ${
              mode === "preview"
                ? "bg-background font-medium text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            Xem sơ đồ
          </button>
        </div>
      </div>

      {mode === "edit" ? (
        <textarea
          value={code}
          onChange={(e) => onChange(e.target.value)}
          rows={Math.max(5, Math.min(20, code.split("\n").length + 1))}
          spellCheck={false}
          placeholder="flowchart TD..."
          className="w-full resize-y bg-background p-3 font-mono text-xs leading-relaxed text-foreground outline-none"
        />
      ) : error ? (
        <div className="flex items-start gap-2 bg-destructive/10 p-3 text-xs text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">Lỗi cú pháp Mermaid</p>
            <pre className="mt-1 whitespace-pre-wrap font-mono text-[11px] opacity-90">{error}</pre>
          </div>
        </div>
      ) : (
        <div
          className="flex min-h-[120px] items-center justify-center overflow-x-auto p-4"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      )}
    </div>
  );
}

export const MermaidBlock = createReactBlockSpec(
  {
    type: "mermaid",
    propSchema: {
      code: {
        default: DEFAULT_MERMAID,
      },
    },
    content: "none",
  },
  {
    render: (props) => (
      <MermaidRenderer
        code={props.block.props.code}
        onChange={(nextCode) => {
          props.editor.updateBlock(props.block, {
            type: "mermaid",
            props: { code: nextCode },
          });
        }}
      />
    ),
  },
);
