import { useEffect, useState } from "react";
import { Video } from "lucide-react";
import { cn } from "@/lib/utils";
import { grabFrame } from "@/lib/frames";

/** Miniatura: quadro congelado do clipe (canvas), com caixa de destaque opcional. */
export function FrameThumb({
  videoKey,
  t = 3,
  className,
  box,
  mono = false,
}: {
  videoKey: string;
  t?: number;
  className?: string;
  box?: { x: number; y: number; w: number; h: number; color?: string };
  mono?: boolean;
}) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void grabFrame(videoKey, t).then((r) => {
      if (alive) setSrc(r);
    });
    return () => {
      alive = false;
    };
  }, [videoKey, t]);
  return (
    <div className={cn("tile-bg relative aspect-video overflow-hidden rounded", className)}>
      {src ? (
        <img
          src={src}
          alt=""
          className="h-full w-full object-cover"
          style={{ filter: mono ? "grayscale(1) contrast(1.2)" : "saturate(0.7) contrast(1.12)" }}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-dim">
          <Video className="h-4 w-4" />
        </div>
      )}
      {box ? (
        <div
          className="absolute border-2"
          style={{
            left: `${box.x * 100}%`,
            top: `${box.y * 100}%`,
            width: `${box.w * 100}%`,
            height: `${box.h * 100}%`,
            borderColor: box.color ?? "var(--crit)",
          }}
        />
      ) : null}
    </div>
  );
}
