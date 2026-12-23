"use client";

import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Older and CSV-imported values are plain text: keep one paragraph per line. */
const toHtml = (value: string) =>
  /<\/?[a-z!][\s\S]*>/i.test(value)
    ? value
    : value.split("\n").map((line) => `<p>${escapeHtml(line)}</p>`).join("");

export function RichTextEditor({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (html: string) => void;
}) {
  const editor = useEditor({
    extensions: [StarterKit.configure({ link: { openOnClick: false } })],
    content: value ? toHtml(value) : "",
    immediatelyRender: false,
    editorProps: { attributes: { "aria-label": label } },
    onUpdate: ({ editor: e }) => onChange(e.isEmpty ? "" : e.getHTML()),
  });
  const active = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e?.isActive("bold"),
      italic: e?.isActive("italic"),
      heading: e?.isActive("heading", { level: 3 }),
      bullet: e?.isActive("bulletList"),
      ordered: e?.isActive("orderedList"),
      link: e?.isActive("link"),
    }),
  });

  function toggleLink() {
    if (!editor) return;
    if (editor.isActive("link")) {
      editor.chain().focus().unsetLink().run();
      return;
    }
    const href = window.prompt("Link address (https://...)")?.trim();
    if (href) editor.chain().focus().setLink({ href }).run();
  }

  const tools: Array<[string, boolean | undefined, () => void]> = [
    ["Bold", active?.bold, () => editor?.chain().focus().toggleBold().run()],
    ["Italic", active?.italic, () => editor?.chain().focus().toggleItalic().run()],
    ["Heading", active?.heading, () => editor?.chain().focus().toggleHeading({ level: 3 }).run()],
    ["Bullets", active?.bullet, () => editor?.chain().focus().toggleBulletList().run()],
    ["Numbers", active?.ordered, () => editor?.chain().focus().toggleOrderedList().run()],
    ["Link", active?.link, toggleLink],
  ];

  return (
    <div>
      <span className="mb-1 block text-[11px] font-bold uppercase text-slate-500">{label}</span>
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap gap-1 border-b border-slate-200 p-1.5">
          {tools.map(([name, on, run]) => (
            <button
              key={name}
              type="button"
              aria-pressed={!!on}
              onClick={run}
              className={`rounded-lg px-2 py-1 text-[11px] font-bold ${on ? "bg-[#102B55] text-white" : "text-[#102B55] hover:bg-slate-100"}`}
            >
              {name}
            </button>
          ))}
        </div>
        <EditorContent editor={editor} className="rich-editor rich-text px-3 py-2 text-sm text-[#102B55]" />
      </div>
    </div>
  );
}
