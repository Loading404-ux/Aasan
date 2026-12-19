"use client";

import React, { useEffect, useRef, useState } from "react";
import { cn } from "cn";
import { playPillSlide } from "@/lib/sound";

export interface PillOption<T extends string> {
  value: T;
  label: React.ReactNode;
}

interface SlidingPillProps<T extends string> {
  value: T;
  options: PillOption<T>[];
  onChange: (value: T) => void;
  className?: string;
  itemClassName?: string;
  fullWidth?: boolean;
}

export function SlidingPill<T extends string>({
  value,
  options,
  onChange,
  className,
  itemClassName,
  fullWidth = false,
}: SlidingPillProps<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pill, setPill] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  useEffect(() => {
    function measure() {
      const container = containerRef.current;
      const activeBtn = btnRefs.current[value];
      if (!container || !activeBtn) return;
      const cRect = container.getBoundingClientRect();
      const bRect = activeBtn.getBoundingClientRect();
      setPill({
        left: bRect.left - cRect.left,
        width: bRect.width,
        ready: true,
      });
    }
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [value, options.length]);

  return (
    <div
      ref={containerRef}
      role="tablist"
      className={cn(
        "relative inline-flex items-center rounded-full bg-surface-muted p-1 border border-border/60",
        fullWidth && "w-full",
        className
      )}
    >
      <div
        aria-hidden
        className={cn(
          "aasan-pill-indicator absolute top-1 bottom-1 left-0 rounded-full bg-peacock shadow-xs pointer-events-none",
          !pill.ready && "opacity-0"
        )}
        style={{
          transform: `translateX(${pill.left}px)`,
          width: `${pill.width}px`,
        }}
      />
      {options.map((opt, idx) => {
        const isActive = opt.value === value;
        const activeIdx = options.findIndex((o) => o.value === value);
        return (
          <button
            key={opt.value}
            ref={(el) => {
              btnRefs.current[opt.value] = el;
            }}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => {
              if (opt.value !== value) {
                playPillSlide(idx > activeIdx ? 1 : -1);
              }
              onChange(opt.value);
            }}
            className={cn(
              "relative z-10 inline-flex items-center justify-center rounded-full px-2.5 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors duration-200",
              fullWidth && "flex-1",
              isActive ? "text-ivory" : "text-ink/70 hover:text-ink",
              itemClassName
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
