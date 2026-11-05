"use client";

import { useMemo } from "react";

export type BrandIconName =
  | "achievements"
  | "ai-assistant"
  | "ai-tools"
  | "calendar"
  | "class"
  | "courses"
  | "create"
  | "dark"
  | "dashboard"
  | "export"
  | "favorite"
  | "home"
  | "invite"
  | "library"
  | "light"
  | "materials"
  | "notification"
  | "profile"
  | "progress"
  | "qa"
  | "quiz"
  | "settings"
  | "upload"
  | "video";

export interface BrandIconProps {
  name: BrandIconName;
  size?: number | string;
  className?: string;
  alt?: string;
}

export function BrandIcon({
  name,
  size = 20,
  className = "",
  alt,
}: BrandIconProps) {
  const dimension = typeof size === "number" ? `${size}px` : size;

  const src = useMemo(() => `/brand/icons/${name}.svg`, [name]);

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 ${className}`}
      style={{ width: dimension, height: dimension }}
      role="img"
      aria-label={alt || `${name} icon`}
    >
      <img
        src={src}
        alt={alt || name}
        className="w-full h-full object-contain pointer-events-none"
        loading="lazy"
      />
    </span>
  );
}
