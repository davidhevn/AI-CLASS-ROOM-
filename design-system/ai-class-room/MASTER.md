# AI Class Room — Design System Master

## Product
Academic NCKH education SaaS (ICTU 2026): lectures, AI questions, RAG chat, video.

## Theme
- Default: **light**
- Optional: **dark** via class on `html` (`next-themes`, `enableSystem: false`)

## Color
| Token | Light | Dark |
|-------|-------|------|
| Primary | `#2563EB` | `#3B82F6` |
| Primary strong | `#1D4ED8` | `#2563EB` |
| Accent CTA | `#EA580C` | `#F97316` |
| BG | `#FFFFFF` | `#0F172A` |
| BG elevated | `#F8FAFC` | `#1E293B` |
| FG | `#0F172A` | `#F8FAFC` |
| FG muted | `#64748B` | `#94A3B8` |
| Border | `rgba(15,23,42,0.10)` | `rgba(248,250,252,0.10)` |

Avoid: purple/indigo mesh, Inter-as-default, cream+terracotta AI defaults.

## Typography
- Family: **Plus Jakarta Sans** (heading + body)
- Base 16px, body line-height 1.5
- Hero display: weight 800, tracking tight

## Landing pattern
Hero + Features + CTA. Brand-first hero (one composition), no cards in hero, 2–3 intentional motions.

## Motion
150–300ms ease; respect `prefers-reduced-motion`.
