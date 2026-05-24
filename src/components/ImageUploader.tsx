import { useCallback, useRef, useState } from "react";
import { Upload, Image as ImageIcon, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { convertToBlackWhite } from "@/lib/escpos";

interface ImageUploaderProps {
  onImageReady: (imageData: ImageData, canvas?: HTMLCanvasElement) => void;
}

export function ImageUploader({ onImageReady }: ImageUploaderProps) {
  const [originalImage, setOriginalImage] = useState<HTMLImageElement | null>(null);
  const [threshold, setThreshold] = useState(128);
  const [preview, setPreview] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processImage = useCallback(
    (img: HTMLImageElement, thresh: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      // Scale to max 576px width (80mm printer width)
      const maxW = 576;
      const scale = Math.min(1, maxW / img.width);
      canvas.width = Math.floor(img.width * scale);
      canvas.height = Math.floor(img.height * scale);

      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const bwData = convertToBlackWhite(canvas, thresh);
      ctx.putImageData(bwData, 0, 0);

      setPreview(canvas.toDataURL());
      onImageReady(bwData, canvas);
    },
    [onImageReady]
  );

  const handleFile = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          setOriginalImage(img);
          processImage(img, threshold);
        };
        img.src = e.target!.result as string;
      };
      reader.readAsDataURL(file);
    },
    [processImage, threshold]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const file = e.dataTransfer.files[0];
      if (file?.type.startsWith("image/")) handleFile(file);
    },
    [handleFile]
  );

  const handleThresholdChange = useCallback(
    (value: number[]) => {
      const t = value[0];
      setThreshold(t);
      if (originalImage) processImage(originalImage, t);
    },
    [originalImage, processImage]
  );

  const reset = () => {
    setOriginalImage(null);
    setPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="space-y-4">
      <canvas ref={canvasRef} className="hidden" />

      {!preview ? (
        <div
          onDrop={handleDrop}
          onDragOver={(e) => e.preventDefault()}
          onClick={() => fileInputRef.current?.click()}
          className="flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-border bg-muted/50 p-10 cursor-pointer transition-colors hover:border-primary/50 hover:bg-muted"
        >
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
            <Upload className="h-6 w-6 text-primary" />
          </div>
          <div className="text-center">
            <p className="text-sm font-medium text-foreground">
              Rasm yuklang
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Suring yoki bosing · PNG, JPG, BMP
            </p>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
            }}
          />
        </div>
      ) : (
        <div className="space-y-4 animate-print-feed">
          <div className="receipt-paper rounded-lg overflow-hidden">
            <div className="receipt-tear-top" />
            <div className="p-4 flex justify-center">
              <img
                src={preview}
                alt="Oq-qora ko'rinish"
                className="max-w-full"
                style={{ imageRendering: "pixelated" }}
              />
            </div>
            <div className="receipt-tear-bottom" />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-foreground">
                Qoralik darajasi
              </label>
              <span className="text-xs font-mono text-muted-foreground">
                {threshold}
              </span>
            </div>
            <Slider
              value={[threshold]}
              onValueChange={handleThresholdChange}
              min={0}
              max={255}
              step={1}
            />
          </div>

          <Button variant="outline" size="sm" onClick={reset} className="w-full">
            <RotateCcw className="h-4 w-4 mr-2" />
            Boshqa rasm yuklash
          </Button>
        </div>
      )}
    </div>
  );
}
