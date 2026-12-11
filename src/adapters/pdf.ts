/// <reference types="vite/client" />

import { getDocument, GlobalWorkerOptions, type PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.mjs?url';

GlobalWorkerOptions.workerSrc = workerUrl;

export type PdfLoadProgress = { loaded: number; total: number };

export function loadPdf(url: string, onProgress?: (progress: PdfLoadProgress) => void) {
  const task = getDocument({ url, disableAutoFetch: true, disableStream: true, useWasm: false });
  if (onProgress) task.onProgress = onProgress;
  return task;
}

function drawOriginalImages(source: HTMLCanvasElement, target: HTMLCanvasElement, positions: ArrayLike<number>) {
  const { width, height } = source;
  target.width = width;
  target.height = height;
  const context = target.getContext('2d');
  if (!context || positions.length === 0) return;

  const images = new Path2D();
  // PDF.js gives three normalized corners of each potentially rotated image.
  for (let i = 0; i + 5 < positions.length; i += 6) {
    const x = positions[i] * width;
    const y = positions[i + 1] * height;
    const u = positions[i + 2] * width - x;
    const v = positions[i + 3] * height - y;
    const p = positions[i + 4] * width - x;
    const q = positions[i + 5] * height - y;
    const clockwise = u * q - v * p >= 0;
    images.moveTo(x, y);
    images.lineTo(x + (clockwise ? u : p), y + (clockwise ? v : q));
    images.lineTo(x + u + p, y + v + q);
    images.lineTo(x + (clockwise ? p : u), y + (clockwise ? q : v));
    images.closePath();
  }

  context.clip(images);
  context.drawImage(source, 0, 0);
}

export function renderPdfPage(page: PDFPageProxy, canvas: HTMLCanvasElement, overlay: HTMLCanvasElement, maxWidth: number) {
  const natural = page.getViewport({ scale: 1 });
  const scale = Math.min(maxWidth / natural.width, 2000 / natural.height);
  const viewport = page.getViewport({ scale });
  canvas.width = Math.max(1, Math.ceil(viewport.width));
  canvas.height = Math.max(1, Math.ceil(viewport.height));
  const task = page.render({ canvas, viewport, recordImages: true });

  return {
    cancel: () => task.cancel(),
    promise: task.promise.then(() => {
      const positions: ArrayLike<number> = page.imageCoordinates ?? [];
      drawOriginalImages(canvas, overlay, positions);
    }),
  };
}
