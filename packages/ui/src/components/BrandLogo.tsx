"use client";

import { useTheme } from "./ThemeProvider";
import { useMemo } from "react";

export type BrandLogoVariant = "horizontal" | "symbol" | "primary";
export type BrandLogoTheme = "auto" | "light" | "dark";

export interface BrandLogoProps {
  variant?: BrandLogoVariant;
  theme?: BrandLogoTheme;
  size?: "xs" | "sm" | "md" | "lg" | "xl" | number;
  className?: string;
  showTagline?: boolean;
}

export function BrandLogo({
  variant = "horizontal",
  theme = "auto",
  size = "md",
  className = "",
}: BrandLogoProps) {
  const { resolvedTheme } = useTheme();

  // Determine effective theme
  const isDark = useMemo(() => {
    if (theme === "dark") return true;
    if (theme === "light") return false;
    return resolvedTheme === "dark";
  }, [theme, resolvedTheme]);

  // Size mapping
  const heightStyle = useMemo(() => {
    if (typeof size === "number") return { height: `${size}px` };
    switch (size) {
      case "xs":
        return { height: variant === "symbol" ? "20px" : "22px" };
      case "sm":
        return { height: variant === "symbol" ? "28px" : "30px" };
      case "md":
        return { height: variant === "symbol" ? "36px" : "38px" };
      case "lg":
        return { height: variant === "symbol" ? "48px" : "50px" };
      case "xl":
        return { height: variant === "symbol" ? "64px" : "68px" };
      default:
        return { height: "38px" };
    }
  }, [size, variant]);

  // Resolve SVG file path in /brand/logos/
  const logoSrc = useMemo(() => {
    if (variant === "symbol") {
      return "/brand/logos/symbol.svg";
    }
    if (variant === "primary") {
      return isDark
        ? "/brand/logos/primary-dark.svg"
        : "/brand/logos/primary-light.svg";
    }
    // Default: horizontal logo
    return isDark
      ? "/brand/logos/horizontal-dark.svg"
      : "/brand/logos/horizontal-light.svg";
  }, [variant, isDark]);

  return (
    <div
      className={`inline-flex items-center shrink-0 select-none ${className}`}
      style={heightStyle}
    >
      <img
        src={logoSrc}
        alt="AI Class Room"
        className="w-auto h-full object-contain pointer-events-none transition-opacity duration-200"
        loading="eager"
      />
    </div>
  );
}
