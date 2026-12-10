"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { cn } from "@/lib/utils";

type Props = {
  videoUrl?: string | null;
  fallbackEmoji: string;
  gradient?: string;
  className?: string;
};

/**
 * Renders the first-frame preview (`#t=0.5`) of an exercise video when
 * scrolled near the viewport, keeping the emoji tile visible as an instant
 * placeholder and error fallback.
 */
export default function ExerciseThumbnail({
  videoUrl,
  fallbackEmoji,
  gradient,
  className,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const previewSrc = useMemo(() => {
    if (!videoUrl) return null;
    return videoUrl.includes("#") ? videoUrl : `${videoUrl}#t=0.5`;
  }, [videoUrl]);

  useEffect(() => {
    if (!previewSrc || inView) return;

    if (typeof IntersectionObserver === "undefined") {
      const id = window.requestAnimationFrame(() => setInView(true));
      return () => window.cancelAnimationFrame(id);
    }

    const node = containerRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: "150px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [previewSrc, inView]);

  const isFailed = !!previewSrc && failedUrl === previewSrc;
  const isReady = !!previewSrc && loadedUrl === previewSrc && !isFailed;

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative overflow-hidden rounded-xl flex items-center justify-center shrink-0",
        gradient ? `bg-gradient-to-br ${gradient}` : "bg-secondary",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "select-none transition-opacity duration-200",
          isReady ? "opacity-0" : "opacity-100",
        )}
      >
        {fallbackEmoji}
      </span>

      {previewSrc && inView && !isFailed && (
        <video
          key={previewSrc}
          src={previewSrc}
          preload="metadata"
          muted
          playsInline
          disablePictureInPicture
          aria-hidden="true"
          onLoadedData={() => setLoadedUrl(previewSrc)}
          onError={() => setFailedUrl(previewSrc)}
          className={cn(
            "absolute inset-0 w-full h-full object-contain pointer-events-none transition-opacity duration-200",
            isReady ? "opacity-100" : "opacity-0",
          )}
        />
      )}
    </div>
  );
}
