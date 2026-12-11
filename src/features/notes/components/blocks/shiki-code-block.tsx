"use client";

import { useEffect, useState } from "react";
import { createReactBlockSpec } from "@blocknote/react";
import { Check, Code2, Copy, Eye } from "lucide-react";
import { highlightCode, SHIKI_LANGUAGES } from "../shiki-highlighter";

function ShikiCodeRenderer({
  language,
  code,
  onChange,
}: {
  language: string;
  code: string;
  onChange: (next: { language?: string; code?: string }) => void;
}) {
  const [editing, setEditing] = useState(code.trim().length === 0);
  const [html, setHtml] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const checkDark = () => setIsDark(document.documentElement.classList.contains("dark"));
    checkDark();
    const observer = new MutationObserver(checkDark);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (editing) return;
    let cancelled = false;
    void highlightCode(code || " ", language, isDark).then((rendered) => {
      if (!cancelled) setHtml(rendered);
    });
    return () => {
      cancelled = true;
    };
  }, [code, language, isDark, editing]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  }

  return (
    <div
      className="my-2 w-full overflow-hidden rounded-lg border border-border bg-muted/40"
      contentEditable={false}
    >
      <div className="flex items-center justify-between border-b border-border bg-muted/70 px-3 py-1.5 text-xs">
        <div className="flex items-center gap-2">
          <Code2 className="h-3.5 w-3.5 text-muted-foreground" />
          <select
            aria-label="Ngôn ngữ lập trình"
            value={language}
            onChange={(e) => onChange({ language: e.target.value })}
            className="rounded border border-border bg-background px-2 py-0.5 text-xs font-medium text-foreground outline-none"
          >
            {SHIKI_LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs text-muted-foreground hover:bg-background hover:text-foreground"
          >
            {editing ? (
              <>
                <Eye className="h-3.5 w-3.5" />
                Xem màu
              </>
            ) : (
              <>
                <Code2 className="h-3.5 w-3.5" />
                Sửa
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs text-muted-foreground hover:bg-background hover:text-foreground"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-500" />
                Đã copy
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy
              </>
            )}
          </button>
        </div>
      </div>

      {editing ? (
        <textarea
          value={code}
          onChange={(e) => onChange({ code: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === "Tab") {
              e.preventDefault();
              const target = e.currentTarget;
              const start = target.selectionStart;
              const end = target.selectionEnd;
              const updated = `${code.slice(0, start)}  ${code.slice(end)}`;
              onChange({ code: updated });
              requestAnimationFrame(() => {
                target.selectionStart = target.selectionEnd = start + 2;
              });
            }
          }}
          rows={Math.max(4, Math.min(24, code.split("\n").length + 1))}
          spellCheck={false}
          placeholder="Nhập mã nguồn..."
          className="w-full resize-y bg-background p-3 font-mono text-xs leading-relaxed text-foreground outline-none"
        />
      ) : (
        <div
          onClick={() => setEditing(true)}
          title="Bấm để chỉnh sửa code"
          className="cursor-text overflow-x-auto text-xs [&>pre]:!m-0 [&>pre]:p-3 [&>pre]:leading-relaxed"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      )}
    </div>
  );
}

export const ShikiCodeBlock = createReactBlockSpec(
  {
    type: "shikiCode",
    propSchema: {
      language: {
        default: "bash",
      },
      code: {
        default: "",
      },
    },
    content: "none",
  },
  {
    render: (props) => (
      <ShikiCodeRenderer
        language={props.block.props.language}
        code={props.block.props.code}
        onChange={(next) => {
          props.editor.updateBlock(props.block, {
            type: "shikiCode",
            props: {
              language: next.language ?? props.block.props.language,
              code: next.code ?? props.block.props.code,
            },
          });
        }}
      />
    ),
  },
);
