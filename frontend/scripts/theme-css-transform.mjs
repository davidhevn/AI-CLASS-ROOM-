import fs from "fs";

const path = "app/globals.css";
let css = fs.readFileSync(path, "utf8");

const newHeader = `@import url("https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400&display=swap");
@import "tailwindcss";

/* ================================================
   AI CLASS ROOM – DESIGN SYSTEM (light default)
   ================================================ */

:root {
  --brand-50:  #eff6ff;
  --brand-100: #dbeafe;
  --brand-200: #bfdbfe;
  --brand-300: #93c5fd;
  --brand-400: #60a5fa;
  --brand-500: #3b82f6;
  --brand-600: #2563eb;
  --brand-700: #1d4ed8;
  --brand-800: #1e40af;

  --accent: #ea580c;
  --accent-hover: #c2410c;

  --neutral-950: #020617;
  --neutral-900: #0f172a;
  --neutral-850: #1e293b;
  --neutral-800: #334155;
  --neutral-750: #475569;
  --neutral-700: #64748b;
  --neutral-600: #64748b;
  --neutral-500: #64748b;
  --neutral-400: #94a3b8;
  --neutral-300: #cbd5e1;
  --neutral-200: #e2e8f0;
  --neutral-100: #f1f5f9;
  --neutral-50:  #f8fafc;

  --success: #059669;
  --warning: #d97706;
  --danger:  #dc2626;
  --info:    #2563eb;

  --bg: #ffffff;
  --bg-elevated: #f8fafc;
  --bg-muted: #f1f5f9;
  --fg: #0f172a;
  --fg-muted: #64748b;
  --fg-subtle: #94a3b8;
  --fg-inverse: #ffffff;

  --surface-1: rgba(15, 23, 42, 0.03);
  --surface-2: rgba(15, 23, 42, 0.06);
  --surface-3: rgba(15, 23, 42, 0.09);
  --border:    rgba(15, 23, 42, 0.10);
  --border-md: rgba(15, 23, 42, 0.16);

  --r-sm:  6px;
  --r-md:  10px;
  --r-lg:  16px;
  --r-xl:  24px;

  --shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.06);
  --shadow-md: 0 8px 24px rgba(15, 23, 42, 0.08);
  --shadow-lg: 0 16px 48px rgba(15, 23, 42, 0.12);
  --shadow-brand: 0 0 0 1px rgba(37, 99, 235, 0.25), 0 8px 28px rgba(37, 99, 235, 0.18);

  --ease: cubic-bezier(0.4, 0, 0.2, 1);
  --t-fast: 150ms var(--ease);
  --t-med:  250ms var(--ease);

  --mesh-a: rgba(37, 99, 235, 0.10);
  --mesh-b: rgba(14, 165, 233, 0.08);
  --nav-bg: rgba(255, 255, 255, 0.82);
  --topbar-bg: rgba(255, 255, 255, 0.88);
}

.dark {
  --brand-50:  #172554;
  --brand-100: #1e3a8a;
  --brand-200: #1e40af;
  --brand-300: #2563eb;
  --brand-400: #60a5fa;
  --brand-500: #3b82f6;
  --brand-600: #3b82f6;
  --brand-700: #60a5fa;
  --brand-800: #93c5fd;

  --accent: #f97316;
  --accent-hover: #fb923c;

  --success: #10b981;
  --warning: #f59e0b;
  --danger:  #ef4444;
  --info:    #3b82f6;

  --bg: #0f172a;
  --bg-elevated: #1e293b;
  --bg-muted: #334155;
  --fg: #f8fafc;
  --fg-muted: #94a3b8;
  --fg-subtle: #64748b;
  --fg-inverse: #ffffff;

  --surface-1: rgba(255, 255, 255, 0.03);
  --surface-2: rgba(255, 255, 255, 0.06);
  --surface-3: rgba(255, 255, 255, 0.09);
  --border:    rgba(255, 255, 255, 0.08);
  --border-md: rgba(255, 255, 255, 0.14);

  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.35);
  --shadow-md: 0 8px 24px rgba(0, 0, 0, 0.4);
  --shadow-lg: 0 16px 48px rgba(0, 0, 0, 0.5);
  --shadow-brand: 0 0 0 1px rgba(59, 130, 246, 0.35), 0 0 32px rgba(59, 130, 246, 0.15);

  --mesh-a: rgba(37, 99, 235, 0.18);
  --mesh-b: rgba(14, 165, 233, 0.12);
  --nav-bg: rgba(15, 23, 42, 0.78);
  --topbar-bg: rgba(15, 23, 42, 0.85);
}

/* ================================================
   RESET & BASE
   ================================================ */

*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

html { scroll-behavior: smooth; }

body {
  min-height: 100vh;
  font-family: "Plus Jakarta Sans", system-ui, sans-serif;
  background: var(--bg);
  color: var(--fg);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  line-height: 1.5;
}

a   { color: inherit; text-decoration: none; }
button { cursor: pointer; border: none; background: none; font-family: inherit; }
input, textarea, select { font-family: inherit; }
img, svg { display: block; }

.theme-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: var(--r-md);
  color: var(--fg-muted);
  border: 1px solid var(--border);
  background: var(--surface-1);
  transition: color var(--t-fast), background var(--t-fast), border-color var(--t-fast);
}
.theme-toggle:hover {
  color: var(--fg);
  background: var(--surface-2);
  border-color: var(--border-md);
}
.theme-toggle:focus-visible {
  outline: 2px solid var(--brand-600);
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}

`;

const landingIdx = css.indexOf("/* ================================================\n   LANDING PAGE");
if (landingIdx < 0) {
  console.error("LANDING marker not found");
  process.exit(1);
}
css = newHeader + css.slice(landingIdx);

css = css.replace(/color:\s*white/g, "color: var(--fg)");
css = css.replace(/#7c3aed/gi, "var(--brand-700)");
css = css.replace(/rgba\(99,\s*102,\s*241,/g, "rgba(37, 99, 235,");
css = css.replace(/rgba\(139,\s*92,\s*246,/g, "rgba(37, 99, 235,");
css = css.replace(/#a78bfa/gi, "var(--brand-400)");
css = css.replace(/#818cf8/gi, "var(--brand-400)");
css = css.replace(/#a5b4fc/gi, "var(--brand-300)");

css = css.replace(/var\(--neutral-900\)/g, "var(--bg)");
css = css.replace(/var\(--neutral-850\)/g, "var(--bg-elevated)");
css = css.replace(/var\(--neutral-800\)/g, "var(--bg-muted)");

css = css.replace(/color:\s*var\(--neutral-100\)/g, "color: var(--fg)");
css = css.replace(/color:\s*var\(--neutral-200\)/g, "color: var(--fg)");
css = css.replace(/color:\s*var\(--neutral-300\)/g, "color: var(--fg-muted)");
css = css.replace(/color:\s*var\(--neutral-400\)/g, "color: var(--fg-muted)");
css = css.replace(/color:\s*var\(--neutral-500\)/g, "color: var(--fg-subtle)");

css = css.replace(
  /(background:\s*var\(--brand-600\);\s*\n\s*)color:\s*var\(--fg\)/g,
  "$1color: var(--fg-inverse)"
);
css = css.replace(
  /(background:\s*var\(--brand-600\);\s*)color:\s*var\(--fg\)/g,
  "$1color: var(--fg-inverse)"
);

fs.writeFileSync(path, css);
console.log("OK", css.length);
