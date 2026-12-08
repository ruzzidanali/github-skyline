import { PALETTE, POSTER } from "@/config";

export type PosterMeta = { login: string; year: number; total: number; mode: "studio" | "night" };

export const posterFileName = (login: string, year: number, ext: "png" | "stl") => `skyline-${login}-${year}.${ext}`;

/** 2400 × 3000 poster: the current view cover-fitted into the top 78%, caption below. */
export function createPosterCanvas(source: HTMLCanvasElement, meta: PosterMeta): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = POSTER.width;
  canvas.height = POSTER.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const night = meta.mode === "night";
  const ink = night ? "#ECE7DC" : "#1B1B19";
  const muted = night ? "#8E8A82" : "#7A766E";
  ctx.fillStyle = night ? PALETTE.nightBackground : PALETTE.background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Scene, cover-fit
  const boxW = canvas.width;
  const boxH = Math.round(canvas.height * 0.78);
  const scale = Math.max(boxW / Math.max(1, source.width), boxH / Math.max(1, source.height));
  const w = source.width * scale;
  const h = source.height * scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, boxW, boxH);
  ctx.clip();
  ctx.drawImage(source, (boxW - w) / 2, (boxH - h) / 2, w, h);
  ctx.restore();

  // Caption
  const left = 160;
  const top = boxH + 150;
  ctx.fillStyle = muted;
  ctx.font = "500 44px ui-monospace, monospace";
  ctx.fillText(`GITHUB SKYLINE  ·  @${meta.login.toUpperCase()}`, left, top);
  ctx.fillStyle = ink;
  ctx.font = "300 260px Georgia, serif";
  ctx.fillText(String(meta.year), left - 8, top + 280);
  ctx.textAlign = "right";
  ctx.font = "500 64px ui-monospace, monospace";
  ctx.fillText(`${meta.total.toLocaleString()} contributions`, canvas.width - left, top + 260);
  return canvas;
}

export function renderPoster(source: HTMLCanvasElement, meta: PosterMeta): Promise<Blob> {
  const canvas = createPosterCanvas(source, meta);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Poster export failed"))), "image/png"),
  );
}

/** Saves a blob through a temporary link. */
export function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
