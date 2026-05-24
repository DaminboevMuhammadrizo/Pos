// ESC/POS command helpers for POS-80 thermal printer (80mm)

const ESC = 0x1B;
const GS = 0x1D;
const LF = 0x0A;

export const COMMANDS = {
  INIT: new Uint8Array([ESC, 0x40]),
  CUT: new Uint8Array([GS, 0x56, 0x00]),
  PARTIAL_CUT: new Uint8Array([GS, 0x56, 0x01]),
  FEED_LINE: new Uint8Array([LF]),
  FEED_LINES: (n: number) => new Uint8Array([ESC, 0x64, n]),
  ALIGN_LEFT: new Uint8Array([ESC, 0x61, 0x00]),
  ALIGN_CENTER: new Uint8Array([ESC, 0x61, 0x01]),
  ALIGN_RIGHT: new Uint8Array([ESC, 0x61, 0x02]),
  BOLD_ON: new Uint8Array([ESC, 0x45, 0x01]),
  BOLD_OFF: new Uint8Array([ESC, 0x45, 0x00]),
  DOUBLE_HEIGHT: new Uint8Array([GS, 0x21, 0x01]),
  DOUBLE_WIDTH: new Uint8Array([GS, 0x21, 0x10]),
  DOUBLE_SIZE: new Uint8Array([GS, 0x21, 0x11]),
  TRIPLE_SIZE: new Uint8Array([GS, 0x21, 0x22]),
  QUAD_SIZE: new Uint8Array([GS, 0x21, 0x33]),
  MAX_SIZE: new Uint8Array([GS, 0x21, 0x77]), // 8x8
  NORMAL_SIZE: new Uint8Array([GS, 0x21, 0x00]),
  // Custom size: width 0-7, height 0-7
  CUSTOM_SIZE: (w: number, h: number) => new Uint8Array([GS, 0x21, ((w & 0x07) << 4) | (h & 0x07)]),
};

// Convert text to bytes (Latin-1 encoding for thermal printers)
export function textToBytes(text: string): Uint8Array {
  const encoder = new TextEncoder();
  return encoder.encode(text);
}

// Convert image to ESC/POS raster bit image format
export function imageToEscPos(
  imageData: ImageData,
  maxWidth: number = 576 // 80mm at 203 DPI ≈ 576 dots
): Uint8Array {
  const { width, height, data } = imageData;
  
  // Scale to fit printer width
  const scale = Math.min(1, maxWidth / width);
  const printWidth = Math.floor(width * scale);
  const printHeight = Math.floor(height * scale);
  
  // Ensure width is multiple of 8
  const byteWidth = Math.ceil(printWidth / 8);
  const alignedWidth = byteWidth * 8;
  
  // Create canvas for scaling
  const canvas = document.createElement('canvas');
  canvas.width = alignedWidth;
  canvas.height = printHeight;
  const ctx = canvas.getContext('2d')!;
  
  // Draw scaled image
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = width;
  tempCanvas.height = height;
  const tempCtx = tempCanvas.getContext('2d')!;
  tempCtx.putImageData(imageData, 0, 0);
  
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, alignedWidth, printHeight);
  ctx.drawImage(tempCanvas, 0, 0, printWidth, printHeight);
  
  const scaledData = ctx.getImageData(0, 0, alignedWidth, printHeight);
  
  // Convert to monochrome bitmap using Floyd-Steinberg dithering
  const mono = applyDithering(scaledData);
  
  // Build ESC/POS raster command
  // GS v 0 - Print raster bit image
  const header = new Uint8Array([
    GS, 0x76, 0x30, 0x00, // GS v 0 m
    byteWidth & 0xFF, (byteWidth >> 8) & 0xFF, // xL xH
    printHeight & 0xFF, (printHeight >> 8) & 0xFF, // yL yH
  ]);
  
  const imageBytes = new Uint8Array(byteWidth * printHeight);
  
  for (let y = 0; y < printHeight; y++) {
    for (let byteX = 0; byteX < byteWidth; byteX++) {
      let byte = 0;
      for (let bit = 0; bit < 8; bit++) {
        const x = byteX * 8 + bit;
        if (x < alignedWidth && mono[y * alignedWidth + x]) {
          byte |= (0x80 >> bit);
        }
      }
      imageBytes[y * byteWidth + byteX] = byte;
    }
  }
  
  return concatBytes([header, imageBytes]);
}

// Floyd-Steinberg dithering for better B&W output
function applyDithering(imageData: ImageData): boolean[] {
  const { width, height, data } = imageData;
  const gray = new Float32Array(width * height);
  
  // Convert to grayscale
  for (let i = 0; i < width * height; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    gray[i] = 0.299 * r + 0.587 * g + 0.114 * b;
  }
  
  const result: boolean[] = new Array(width * height);
  
  // Floyd-Steinberg
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const oldPixel = gray[idx];
      const newPixel = oldPixel < 128 ? 0 : 255;
      result[idx] = newPixel === 0; // true = black (print dot)
      const error = oldPixel - newPixel;
      
      if (x + 1 < width) gray[idx + 1] += error * 7 / 16;
      if (y + 1 < height) {
        if (x > 0) gray[(y + 1) * width + x - 1] += error * 3 / 16;
        gray[(y + 1) * width + x] += error * 5 / 16;
        if (x + 1 < width) gray[(y + 1) * width + x + 1] += error * 1 / 16;
      }
    }
  }
  
  return result;
}

// Concatenate multiple Uint8Arrays
export function concatBytes(arrays: Uint8Array[]): Uint8Array {
  const totalLength = arrays.reduce((sum, arr) => sum + arr.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;
  for (const arr of arrays) {
    result.set(arr, offset);
    offset += arr.length;
  }
  return result;
}

// Build complete print job
export function buildPrintJob(parts: Uint8Array[]): Uint8Array {
  return concatBytes([
    COMMANDS.INIT,
    ...parts,
    COMMANDS.FEED_LINES(4),
    COMMANDS.PARTIAL_CUT,
  ]);
}

// Convert image on canvas to B&W preview
export function convertToBlackWhite(
  canvas: HTMLCanvasElement,
  threshold: number = 128
): ImageData {
  const ctx = canvas.getContext('2d')!;
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  
  for (let i = 0; i < data.length; i += 4) {
    const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    const bw = gray < threshold ? 0 : 255;
    data[i] = bw;
    data[i + 1] = bw;
    data[i + 2] = bw;
  }
  
  return imageData;
}
