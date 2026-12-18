import { useEffect, useRef } from "react";
import { syntheticBoxes } from "@/data/tracks";
import { THEME } from "@/lib/theme";

const W = 480;
const H = 270;

/** Cena sintética em canvas para quando o vídeo não carrega (rede fora). Nunca um tile preto. */
export function SyntheticScene({ t, seed, night }: { t: number; seed: number; night: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, night ? "#1b1f24" : "#1c2a3f");
    g.addColorStop(1, night ? "#0b0d10" : "#0d1524");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // piso em perspectiva
    ctx.fillStyle = night ? "#2a2e33" : "#27364e";
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(W * 0.3, H * 0.42);
    ctx.lineTo(W * 0.7, H * 0.42);
    ctx.lineTo(W, H);
    ctx.fill();
    // porta-paletes
    ctx.strokeStyle = night ? "#565b62" : "#3f5479";
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i += 1) {
      const k = i / 5;
      const xl = W * 0.3 * (1 - k);
      const xr = W - xl;
      const top = H * (0.08 + 0.3 * (1 - k) * 0.2);
      const bottom = H * (0.42 + 0.58 * k);
      ctx.strokeRect(xl - 26 * (1 + k), top, 26 * (1 + k), bottom - top);
      ctx.strokeRect(xr, top, 26 * (1 + k), bottom - top);
    }
    // faixa de doca
    ctx.strokeStyle = THEME.yellow;
    ctx.globalAlpha = 0.5;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(W * 0.1, H * 0.8);
    ctx.lineTo(W * 0.9, H * 0.8);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    for (const b of syntheticBoxes(t, seed)) {
      const x = b.x * W;
      const y = b.y * H;
      const w = b.w * W;
      const h = b.h * H;
      if (b.cls === "palete") {
        ctx.fillStyle = "#6b4f2e";
        ctx.fillRect(x, y + h * 0.5, w, h * 0.5);
      } else if (b.cls === "caixa") {
        ctx.fillStyle = "#b08a55";
        ctx.fillRect(x + 1, y, w - 2, h);
        ctx.strokeStyle = "#7a5c33";
        ctx.strokeRect(x + 1, y, w - 2, h);
      } else if (b.cls === "empilhadeira") {
        ctx.fillStyle = "#c79a12";
        ctx.fillRect(x + w * 0.2, y + h * 0.35, w * 0.6, h * 0.5);
        ctx.fillStyle = "#2a2f38";
        ctx.fillRect(x + w * 0.05, y, w * 0.1, h * 0.9);
        ctx.fillRect(x, y + h * 0.82, w * 0.3, h * 0.05);
        ctx.beginPath();
        ctx.arc(x + w * 0.32, y + h * 0.9, h * 0.1, 0, Math.PI * 2);
        ctx.arc(x + w * 0.72, y + h * 0.9, h * 0.1, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = "#3d5a8a";
        ctx.fillRect(x + w * 0.15, y + h * 0.2, w * 0.7, h * 0.45);
        ctx.fillStyle = "#1e2a40";
        ctx.fillRect(x + w * 0.22, y + h * 0.65, w * 0.56, h * 0.35);
        ctx.fillStyle = "#d9b99b";
        ctx.beginPath();
        ctx.arc(x + w / 2, y + h * 0.1, w * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (night) {
      ctx.globalCompositeOperation = "saturation";
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "source-over";
    }
  }, [t, seed, night]);
  return <canvas ref={ref} width={W} height={H} className="absolute inset-0 h-full w-full object-cover" />;
}
