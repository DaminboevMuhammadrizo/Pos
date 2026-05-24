import { useState, useCallback, useEffect } from "react";
import { Toggle } from "@/components/ui/toggle";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  AlignLeft,
  AlignCenter,
  AlignRight,
  Bold,
  Plus,
  Trash2,
} from "lucide-react";

export interface TextBlock {
  text: string;
  align: "left" | "center" | "right";
  bold: boolean;
  size: "normal" | "double-height" | "double-width" | "double" | "triple" | "quad" | "max";
}

interface TextEditorProps {
  onTextReady: (blocks: TextBlock[]) => void;
}

export function TextEditor({ onTextReady }: TextEditorProps) {
  const [blocks, setBlocks] = useState<TextBlock[]>([
    { text: "", align: "left", bold: false, size: "normal" },
  ]);

  useEffect(() => {
    onTextReady(blocks.filter((b) => b.text.trim().length > 0));
  }, [blocks, onTextReady]);

  const updateBlock = useCallback((index: number, updates: Partial<TextBlock>) => {
    setBlocks((prev) =>
      prev.map((b, i) => (i === index ? { ...b, ...updates } : b))
    );
  }, []);

  const addBlock = () => {
    setBlocks((prev) => [
      ...prev,
      { text: "", align: "left", bold: false, size: "normal" },
    ]);
  };

  const removeBlock = (index: number) => {
    if (blocks.length <= 1) return;
    setBlocks((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-4">
      {blocks.map((block, i) => (
        <div key={i} className="space-y-2 rounded-lg border border-border p-3">
          <Textarea
            value={block.text}
            onChange={(e) => updateBlock(i, { text: e.target.value })}
            placeholder="Matn kiriting..."
            className={`min-h-[60px] font-mono ${
              block.size === "max" ? "text-5xl" :
              block.size === "quad" ? "text-4xl" :
              block.size === "triple" ? "text-3xl" :
              block.size === "double" ? "text-2xl" :
              block.size === "double-height" ? "text-xl" :
              block.size === "double-width" ? "text-lg tracking-widest" :
              "text-sm"
            } ${block.bold ? "font-bold" : ""}`}
            style={{ textAlign: block.align }}
          />
          <div className="flex items-center gap-1 flex-wrap">
            <Toggle
              pressed={block.align === "left"}
              onPressedChange={() => updateBlock(i, { align: "left" })}
              size="sm"
            >
              <AlignLeft className="h-4 w-4" />
            </Toggle>
            <Toggle
              pressed={block.align === "center"}
              onPressedChange={() => updateBlock(i, { align: "center" })}
              size="sm"
            >
              <AlignCenter className="h-4 w-4" />
            </Toggle>
            <Toggle
              pressed={block.align === "right"}
              onPressedChange={() => updateBlock(i, { align: "right" })}
              size="sm"
            >
              <AlignRight className="h-4 w-4" />
            </Toggle>
            <Toggle
              pressed={block.bold}
              onPressedChange={(pressed) => updateBlock(i, { bold: pressed })}
              size="sm"
            >
              <Bold className="h-4 w-4" />
            </Toggle>
            <select
              value={block.size}
              onChange={(e) => updateBlock(i, { size: e.target.value as TextBlock["size"] })}
              className="h-8 rounded border border-border bg-background px-2 text-xs"
            >
              <option value="normal">Oddiy</option>
              <option value="double-height">2x Balandlik</option>
              <option value="double-width">2x Kenglik</option>
              <option value="double">2x Katta</option>
              <option value="triple">3x Katta</option>
              <option value="quad">4x Katta</option>
              <option value="max">Eng katta (8x)</option>
            </select>
            {blocks.length > 1 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => removeBlock(i)}
                className="ml-auto"
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            )}
          </div>
        </div>
      ))}
      <Button variant="outline" size="sm" onClick={addBlock} className="w-full">
        <Plus className="h-4 w-4 mr-2" />
        Blok qo'shish
      </Button>
    </div>
  );
}
