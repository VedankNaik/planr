// ─── MentionList ───────────────────────────────────────────────────────────────
// Dropdown rendered by the TipTap Mention extension's suggestion popup.
// Receives `items` (filtered workspace members) and forwarded ref callbacks
// for keyboard navigation from TipTap's suggestion plugin.

import { forwardRef, useEffect, useImperativeHandle, useState } from "react";
import { cn } from "@/lib/utils";

export interface MentionItem {
  id: string;
  label: string;
}

export interface MentionListProps {
  items: MentionItem[];
  command: (item: MentionItem) => void;
}

export interface MentionListRef {
  onKeyDown: (props: { event: KeyboardEvent }) => boolean;
}

export const MentionList = forwardRef<MentionListRef, MentionListProps>(
  ({ items, command }, ref) => {
    const [selectedIndex, setSelectedIndex] = useState(0);

    // Reset selection when items change
    useEffect(() => {
      setSelectedIndex(0);
    }, [items]);

    const selectItem = (index: number) => {
      const item = items[index];
      if (item) {
        command(item);
      }
    };

    useImperativeHandle(ref, () => ({
      onKeyDown({ event }: { event: KeyboardEvent }) {
        if (event.key === "ArrowUp") {
          setSelectedIndex((i) => (i + items.length - 1) % items.length);
          return true;
        }
        if (event.key === "ArrowDown") {
          setSelectedIndex((i) => (i + 1) % items.length);
          return true;
        }
        if (event.key === "Enter") {
          selectItem(selectedIndex);
          return true;
        }
        return false;
      },
    }));

    if (items.length === 0) {
      return (
        <div className="rounded-md border border-border bg-popover p-2 shadow-md">
          <p className="text-xs text-muted-foreground px-2 py-1">
            No members found
          </p>
        </div>
      );
    }

    return (
      <div className="rounded-md border border-border bg-popover shadow-md overflow-hidden z-50 min-w-[180px]">
        {items.map((item, index) => (
          <button
            key={item.id}
            type="button"
            className={cn(
              "flex w-full items-center gap-2 px-3 py-1.5 text-sm text-left",
              "hover:bg-accent hover:text-accent-foreground",
              "focus-visible:outline-none",
              index === selectedIndex && "bg-accent text-accent-foreground",
            )}
            onClick={() => selectItem(index)}
          >
            <span className="flex size-6 items-center justify-center rounded-full bg-muted text-[10px] font-medium uppercase shrink-0">
              {item.label.charAt(0)}
            </span>
            <span className="truncate">{item.label}</span>
          </button>
        ))}
      </div>
    );
  },
);

MentionList.displayName = "MentionList";
