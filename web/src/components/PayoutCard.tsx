"use client";

import { useEffect, useRef, useState } from "react";
import { LAUNCH_STOCKS } from "@/lib/stocks";
import s from "./PayoutCard.module.css";

/**
 * A shareable image for members who have collected their turn: drawn on a canvas in the browser,
 * then shared as a picture (phone share sheet) or downloaded. No server needed.
 */
type Props = {
  potName: string;
  ticker: string; // e.g. NVDAc
  potUsd: string; // e.g. "$3"
  seat: number; // 0-based
  members: number;
  url: string;
};

const W = 1200;
const H = 630;
const INK = "#172224";
const JADE = "#0CCA4A";
const SNOW = "#FCFAFA";
const SILVER = "#C8D3D5";

function drawMark(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const k = size / 64;
  const rr = (rx: number, ry: number, w: number, h: number, r: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x + rx * k, y + ry * k, w * k, h * k, r * k);
    ctx.fill();
  };
  rr(19, 17, 7, 13, 2, SNOW);
  rr(28.5, 11, 7, 19, 2, SNOW);
  rr(38, 4, 7, 26, 2, JADE);
  rr(7, 26, 50, 7, 3.5, SNOW);
  ctx.fillStyle = SNOW;
  ctx.beginPath();
  ctx.moveTo(x + 11 * k, y + 33 * k);
  ctx.lineTo(x + 53 * k, y + 33 * k);
  ctx.lineTo(x + 53 * k, y + 40 * k);
  ctx.arc(x + 38 * k, y + 40 * k, 15 * k, 0, Math.PI / 2);
  ctx.lineTo(x + 26 * k, y + 55 * k);
  ctx.arc(x + 26 * k, y + 40 * k, 15 * k, Math.PI / 2, Math.PI);
  ctx.closePath();
  ctx.fill();
}

function seeded(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement | null>((res) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = src;
  });
}

/** Coin-style badge with the ticker, e.g. NVDA. */
function drawCoin(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, label: string) {
  const glow = ctx.createRadialGradient(cx, cy, r * 0.6, cx, cy, r * 1.9);
  glow.addColorStop(0, "rgba(12,202,74,0.35)");
  glow.addColorStop(1, "rgba(12,202,74,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = JADE;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(12,202,74,0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 20, 0, Math.PI * 2);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = SNOW;
  let size = 46;
  ctx.font = `800 ${size}px "Archivo Variable", sans-serif`;
  while (ctx.measureText(label).width > (r - 26) * 2 && size > 20) {
    size -= 2;
    ctx.font = `800 ${size}px "Archivo Variable", sans-serif`;
  }
  ctx.fillText(label, cx, cy + size * 0.36);
  ctx.font = '600 18px "Instrument Sans Variable", system-ui, sans-serif';
  ctx.fillStyle = JADE;
  ctx.fillText("STOCK", cx, cy + r * 0.62);
  ctx.textAlign = "left";
}

/** Confetti burst around the coin. Seeded so the same pot always gets the same picture. */
function drawConfetti(ctx: CanvasRenderingContext2D, cx: number, cy: number, seed: number) {
  const rnd = seeded(seed);
  const colors = [JADE, SNOW, "#F5C542", "#A4B8C4", "#0AB140"];
  for (let i = 0; i < 70; i++) {
    const ang = rnd() * Math.PI * 2;
    const dist = 130 + rnd() * 260;
    const x = cx + Math.cos(ang) * dist * 1.15;
    const y = cy + Math.sin(ang) * dist * 0.85;
    if (x < 640 || x > W - 10 || y < 10 || y > H - 80) continue;
    if (x < 810 && y > 150) continue; // keep the headline and details clear
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rnd() * Math.PI);
    ctx.globalAlpha = 0.65 + rnd() * 0.35;
    ctx.fillStyle = colors[Math.floor(rnd() * colors.length)];
    const kind = rnd();
    if (kind < 0.55) ctx.fillRect(-7, -3, 14, 6);
    else if (kind < 0.85) {
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(6, 5);
      ctx.lineTo(-6, 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

async function render(canvas: HTMLCanvasElement, p: Props) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  canvas.width = W;
  canvas.height = H;
  try {
    await Promise.all([
      document.fonts.load('800 80px "Archivo Variable"'),
      document.fonts.load('500 28px "Instrument Sans Variable"'),
    ]);
  } catch {}
  const wide = (on: boolean) => {
    try {
      (ctx as unknown as { fontStretch: string }).fontStretch = on ? "expanded" : "normal";
    } catch {}
  };

  const company = LAUNCH_STOCKS.find((x) => x.ticker === p.ticker)?.company ?? "stock";

  // background with a soft jade glow
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, W, H);

  // faded market board on the right, fading into the background towards the text
  const board = await loadImage("/media/hero-poster.jpg");
  if (board) {
    const bw = 760;
    const bh = (board.height / board.width) * bw;
    const bx = W - bw;
    const by = (H - Math.max(bh, H)) / 2;
    ctx.globalAlpha = 0.5;
    ctx.drawImage(board, bx, by, bw, Math.max(bh, H));
    ctx.globalAlpha = 1;
    const fade = ctx.createLinearGradient(bx, 0, bx + 420, 0);
    fade.addColorStop(0, INK);
    fade.addColorStop(1, "rgba(23,34,36,0.55)");
    ctx.fillStyle = fade;
    ctx.fillRect(bx, 0, bw, H);
    const vfade = ctx.createLinearGradient(0, 0, 0, H);
    vfade.addColorStop(0, "rgba(23,34,36,0.5)");
    vfade.addColorStop(0.5, "rgba(23,34,36,0)");
    vfade.addColorStop(1, "rgba(23,34,36,0.8)");
    ctx.fillStyle = vfade;
    ctx.fillRect(bx, 0, bw, H);
  }
  const g = ctx.createRadialGradient(W - 200, 260, 0, W - 200, 260, 520);
  g.addColorStop(0, "rgba(12,202,74,0.22)");
  g.addColorStop(1, "rgba(12,202,74,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // the round's stock, with confetti around it
  const coinX = W - 200;
  const coinY = 270;
  let seed = 0;
  for (const ch of `${p.potName}${p.seat}`) seed = (seed * 31 + ch.charCodeAt(0)) | 0;
  drawConfetti(ctx, coinX, coinY, seed);
  const underlying = LAUNCH_STOCKS.find((x) => x.ticker === p.ticker)?.underlying ?? p.ticker.replace(/c$/, "");
  drawCoin(ctx, coinX, coinY, 108, underlying);

  // wordmark
  drawMark(ctx, 72, 60, 56);
  wide(true);
  ctx.font = '800 34px "Archivo Variable", sans-serif';
  ctx.fillStyle = SNOW;
  ctx.fillText("stock", 140, 104);
  const sw = ctx.measureText("stock").width;
  ctx.fillStyle = JADE;
  ctx.fillText("pot", 140 + sw, 104);

  // headline
  ctx.font = '800 70px "Archivo Variable", sans-serif';
  ctx.fillStyle = SNOW;
  ctx.fillText("My turn came.", 72, 262);
  ctx.fillStyle = JADE;
  ctx.fillText(`I collected ${company}.`, 72, 350);
  wide(false);

  // details
  ctx.font = '500 30px "Instrument Sans Variable", system-ui, sans-serif';
  ctx.fillStyle = SILVER;
  const name = p.potName.length > 28 ? `${p.potName.slice(0, 27)}…` : p.potName;
  ctx.fillText(`${name}: a ${p.potUsd} pot,`, 72, 418);
  ctx.fillText(`round ${p.seat + 1} of ${p.members}, paid out in ${p.ticker}.`, 72, 456);

  // seats
  const r = 16;
  for (let i = 0; i < p.members; i++) {
    const cx = 72 + r + i * (r * 2 + 14);
    const cy = 510;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    if (i === p.seat) {
      ctx.fillStyle = JADE;
      ctx.fill();
    } else if (i < p.seat) {
      ctx.fillStyle = "rgba(200,211,213,0.55)";
      ctx.fill();
    } else {
      ctx.strokeStyle = "rgba(200,211,213,0.55)";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  // footer
  ctx.font = '600 26px "Instrument Sans Variable", system-ui, sans-serif';
  ctx.fillStyle = SNOW;
  ctx.fillText("Save with your people. Get paid in real stocks.", 72, 574);
  ctx.textAlign = "right";
  ctx.fillStyle = JADE;
  ctx.fillText("usestockpot.vercel.app", W - 72, 574);
  ctx.textAlign = "left";
}

export function PayoutCard(p: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState("");
  const [note, setNote] = useState("");
  const company = LAUNCH_STOCKS.find((x) => x.ticker === p.ticker)?.company ?? "stock";
  const text = `My turn came in our savings circle, and I collected the pot as ${company} stock 🍲 Save with your people on Stockpot:`;

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    render(c, p).then(() => setImg(c.toDataURL("image/png")));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.potName, p.ticker, p.potUsd, p.seat, p.members]);

  const blob = () =>
    new Promise<Blob | null>((res) => (ref.current ? ref.current.toBlob(res, "image/png") : res(null)));

  async function share() {
    setNote("");
    const b = await blob();
    if (!b) return;
    const file = new File([b], "stockpot-payout.png", { type: "image/png" });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.canShare?.({ files: [file] })) {
      try {
        await nav.share({ files: [file], text: `${text} ${p.url}` });
        return;
      } catch {
        return; // closed the share sheet
      }
    }
    download();
    window.open(
      `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(p.url)}`,
      "_blank",
      "noopener",
    );
    setNote("Image saved. Attach it to your post.");
  }

  function download() {
    if (!img) return;
    const a = document.createElement("a");
    a.href = img;
    a.download = "stockpot-payout.png";
    a.click();
  }

  return (
    <div className={s.card}>
      <canvas ref={ref} hidden />
      {img ? (
        <img src={img} alt={`Payout card: collected ${company} from ${p.potName}`} className={s.preview} />
      ) : (
        <div className={s.placeholder} />
      )}
      <p className={s.lead}>You collected your turn. Show your people.</p>
      <div className={s.actions}>
        <button className="btn btn-primary btn-sm" onClick={share} disabled={!img}>
          Share my payout
        </button>
        <button className="btn btn-ghost btn-sm" onClick={download} disabled={!img}>
          Download image
        </button>
      </div>
      {note && <p className={s.note}>{note}</p>}
    </div>
  );
}
