// ─── RichTextEditor ────────────────────────────────────────────────────────────
// Shared TipTap 3 editor component for issue descriptions and comments.
// Extensions: StarterKit, Placeholder, Mention (@mentions), Link, Image,
//             CodeBlockLowlight (syntax-highlighted code blocks).
//
// Mention items are kept in a module-level Map keyed by a stable per-instance
// id so the suggestion callback never closes over a React ref (React 19 rule).

import { useLayoutEffect, useMemo, useState } from "react";
import {
  useEditor,
  EditorContent,
  ReactRenderer,
  mergeAttributes,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Mention from "@tiptap/extension-mention";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import { createLowlight } from "lowlight";
import tippy, { type Instance as TippyInstance } from "tippy.js";
import type { SuggestionProps } from "@tiptap/suggestion";
import type { MentionNodeAttrs } from "@tiptap/extension-mention";

import {
  MentionList,
  type MentionItem,
  type MentionListRef,
} from "./mention-list";
import { cn } from "@/lib/utils";

// Lowlight with no pre-loaded languages — add as needed
const lowlight = createLowlight();

// ─── Module-level mention items store ─────────────────────────────────────────
// Keyed by a stable per-editor id so the suggestion callback never reads a ref.

const mentionStore = new Map<string, MentionItem[]>();

// ─── Props ─────────────────────────────────────────────────────────────────────

interface RichTextEditorProps {
  content: string;
  placeholder?: string;
  editable?: boolean;
  className?: string;
  mentionItems?: MentionItem[];
  onChange?: (html: string) => void;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function RichTextEditor({
  content,
  placeholder = "Write something...",
  editable = true,
  className,
  mentionItems = [],
  onChange,
}: RichTextEditorProps) {
  // Stable id for this editor instance — state (not a ref) to satisfy React 19
  const [editorId] = useState(() => crypto.randomUUID());

  // Sync latest mentionItems into the module-level store after each render
  useLayoutEffect(() => {
    mentionStore.set(editorId, mentionItems);
    return () => void mentionStore.delete(editorId);
  });

  // Build extensions once per instance. The suggestion items callback reads from
  // mentionStore (a plain Map, not a React ref) so it never fires during render.
  const extensions = useMemo(
    () => [
      StarterKit.configure({
        // Replace built-in CodeBlock with syntax-highlighted version
        codeBlock: false,
      }),
      Placeholder.configure({ placeholder }),
      Mention.configure({
        HTMLAttributes: {
          class:
            "mention rounded px-0.5 py-px bg-primary/10 text-primary text-[0.875em] font-medium not-prose",
        },
        renderText: ({ node }) => `@${node.attrs.label ?? node.attrs.id}`,
        renderHTML: ({ options, node }) => [
          "span",
          mergeAttributes(options.HTMLAttributes, {
            "data-mention-id": node.attrs.id,
          }),
          `@${node.attrs.label ?? node.attrs.id}`,
        ],
        suggestion: {
          items: ({ query }: { query: string }) =>
            (mentionStore.get(editorId) ?? [])
              .filter((m) =>
                m.label.toLowerCase().startsWith(query.toLowerCase()),
              )
              .slice(0, 8),

          render: () => {
            let renderer: ReactRenderer<MentionListRef>;
            let popup: TippyInstance;

            return {
              onStart: (
                props: SuggestionProps<MentionItem, MentionNodeAttrs>,
              ) => {
                renderer = new ReactRenderer(MentionList, {
                  props,
                  editor: props.editor,
                });
                if (!props.clientRect) return;
                popup = tippy(document.body, {
                  getReferenceClientRect: () =>
                    props.clientRect!() ??
                    document.body.getBoundingClientRect(),
                  appendTo: () => document.body,
                  content: renderer.element,
                  showOnCreate: true,
                  interactive: true,
                  trigger: "manual",
                  placement: "bottom-start",
                  zIndex: 9999,
                });
              },

              onUpdate: (
                props: SuggestionProps<MentionItem, MentionNodeAttrs>,
              ) => {
                renderer.updateProps(props);
                if (!props.clientRect) return;
                popup?.setProps({
                  getReferenceClientRect: () =>
                    props.clientRect!() ??
                    document.body.getBoundingClientRect(),
                });
              },

              onKeyDown: (props: { event: KeyboardEvent }) => {
                if (props.event.key === "Escape") {
                  popup?.hide();
                  return true;
                }
                return (
                  (renderer.ref as MentionListRef | null)?.onKeyDown(props) ??
                  false
                );
              },

              onExit: () => {
                popup?.destroy();
                renderer.destroy();
              },
            };
          },
        },
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          class:
            "text-primary underline underline-offset-2 hover:no-underline cursor-pointer",
          rel: "noopener noreferrer",
          target: "_blank",
        },
      }),
      Image.configure({
        HTMLAttributes: { class: "rounded-md max-w-full h-auto my-2" },
      }),
      CodeBlockLowlight.configure({
        lowlight,
        HTMLAttributes: {
          class:
            "rounded-md bg-muted/80 p-4 font-mono text-sm overflow-x-auto my-2",
        },
      }),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [], // intentionally empty — extensions built once; mentionItems update via mentionStore
  );

  const editor = useEditor({
    extensions,
    content,
    editable,
    onUpdate: ({ editor: e }) => {
      onChange?.(e.getHTML());
    },
  });

  return (
    <div
      className={cn("tiptap-wrapper", editable && "cursor-text", className)}
      onClick={() => editor?.chain().focus().run()}
    >
      <EditorContent editor={editor} className="outline-none" />
    </div>
  );
}
