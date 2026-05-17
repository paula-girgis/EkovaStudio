# ÉKOVÂ STUDIOS — Design System

> *"You deserve the best."* — the brand's own line, set on the original packaging logo.

A design system for **ékovâ studios**, a premium creative photo & video studio operating two physical branches in Cairo (Almaza & Hegaz/Heliopolis area). The studio rents out cinematic, lit, art-directed shooting *areas* and delivers full-service shoots across Photography (Fashion, Personal, Product) and Videography (Interview, Lifestyle, Podcast, Reel).

This system encodes the brand into reusable design tokens, components, and a working high-fidelity website mock so future designs feel unmistakably "ékovâ" — warm onyx, signature champagne, cinematic restraint.

---

## Sources

This system was built from the assets provided in the `NewEkova/` codebase (mounted locally, read-only):

- `NewEkova/assets/Logo/` — three brand logos:
  - `Ekova Logo.png` — circular grunge-textured stamp ("ékovâ STUDIOS / YOU DESERVE THE BEST")
  - `logo-ui.png` — cream wordmark on transparent (**the chosen primary**)
  - `logo.png` — dark wordmark on transparent
- `NewEkova/assets/Areas/` — interior photography of the two branches
  - **Almaza Branch** — Area 3, Area 4, Outdoor (8 outdoor shots — courtyard / garden)
  - **Hegaz Branch** — Area 1, Area 2
- `NewEkova/assets/Services/` — sample work organised by service
  - **Photography**: Fashion (20), Personal (10), Product (19)
  - **Videography**: Interview (15), Life Style (3), Podcast (5), Reel (2)

> No code, copy doc, or Figma file was provided. Brand voice, content guidelines, and visual rules in this document are inferred from the logo lockup, photographic style, and studio interior aesthetic — and are intended as a starting point for the studio to refine.

All assets used here have been copied into the project `assets/` folder, preserving the original folder hierarchy (`assets/Areas/Almaza Branch/Area 4/3.jpeg`, etc.) so existing references continue to resolve.

---

## CONTENT FUNDAMENTALS

### Voice & tone

ékovâ speaks like a **quiet, confident creative director**. It does not yell. It does not over-explain. It treats the viewer as someone with taste who is here because they already know what they want.

- **Confident, not boastful.** "Light, set, and time — yours by the hour" sits better than "The best studio in town."
- **Sensory & cinematic.** Reach for words about light, warmth, surface, frame, grain. Avoid corporate vocabulary ("solutions," "leverage," "synergies").
- **Restraint over hype.** No exclamation marks. No "Amazing!", "Stunning!" The work does the work.
- **First-person plural is fine, sparingly.** "We light, you create." Mostly write *about* the studio in third-implied voice.
- **Direct address ("you") is welcome.** It echoes the wordmark tagline *"you deserve the best."*
- **Bilingual-friendly.** The studio operates in Cairo; product copy is English-first, but should be Arabic-translatable. Avoid English-only idioms ("hit it out of the park," etc).

### Casing & punctuation

- **Brand name** is always lowercase italic with diacritics: ***ékovâ***. When in a wordmark/UI context, the small-caps tagline "STUDIOS" follows. Never "Ekova", never all-caps "EKOVA" in body copy — that is reserved for the eyebrow/utility label.
- **Eyebrows / section labels** are uppercase with wide tracking: `STUDIOS`, `AREAS`, `SERVICES`, `BOOK A SHOOT`.
- **Headlines** in editorial serif (Cormorant Garamond) are written in **sentence case with italics for emphasis**, e.g. *"Light, set, and time — yours by the hour."*
- **Em-dashes** ( — ) are preferred over hyphens for asides; use spaces around them.
- **No emoji.** No unicode decorative icons. Visual texture comes from imagery and type, not glyphs.

### Examples

| Bad | Good |
| --- | --- |
| "Welcome to EKOVA — the #1 photo studio!!" | "ékovâ — Cairo's studio for the moments worth keeping." |
| "Book now and save 20%!" | "Reserve an area. By the hour. By the day." |
| "Our amazing team delivers stunning results 🌟" | "We light. You create. The frame remembers." |
| "Solutions for content creators" | "Built for fashion, product, podcast, and portrait." |

---

## VISUAL FOUNDATIONS

### Palette

A **deep navy base with a warm gold signature**. The system is built on two temperatures held in tension: *deep navy onyx* (the page) and *logo gold* (the accent). A small set of warm browns remain for editorial moments.

Primary roles (see `colors_and_type.css`):

- `--ek-onyx (#1A2342)` — page background; deep cinematic navy, never pure `#000`.
- `--ek-midnight (#121A36)` — deeper navy for footer / contrast surfaces.
- `--ek-bone (#F6EFE2)` — primary cream foreground.
- `--ek-gold (#F2B66D)` — **the signature accent**, taken directly from the logo. This is what makes the system feel like ékovâ.
- `--ek-champagne (#E9C9A2)` — softer cream accent for secondary highlights.
- `--ek-bronze (#B07A45)` — metallic warm accent for underlines and editorial moments.

Use gold sparingly. It is the studio light — it should feel like a single lit subject in a navy room, not wallpaper. The signature gradient is `var(--grad-brand)`: navy onyx → carbon → a hint of gold at 100%.

### Typography

Two families, intentionally chosen to mirror the wordmark's pairing of *soft rounded geometric sans* (ékovâ) with *small, wide-tracked sans* (STUDIOS):

- **Display — `Cormorant Garamond`** (300 / 400 italic). High-contrast classical serif. Used for headlines, area names, the editorial big-quote moments. Italic is the default for hero treatments — it carries the cinematic, hand-of-the-director feel.
- **Sans — `Outfit`** (300 / 400 / 500). A modern geometric sans with rounded apertures that visually rhymes with the ékovâ wordmark's "o" and "a." Used for UI, body, eyebrows, captions.
- **Editorial accent — `Instrument Serif`** (italic) for very large pulled quotes.

> **Font substitution note:** No `.ttf`/`.otf` files were provided for the logo wordmark itself (the logo `o`/`a` shapes are custom-drawn — possibly a modified Gotham Rounded or Nunito). **Sora** is the closest Google Fonts match for the rounded geometric feel; **Cormorant Garamond** stands in for an editorial high-contrast serif. If the studio has a brand-defined typeface, please share the files so this system can be updated.

Scale (see CSS variables): 12 → 13 → 15 → 17 → 20 → 24 → 32 → 44 → fluid clamp → fluid clamp → fluid clamp (up to ~176px cinematic display).

Tracking matters here. The brand's signature move is **wide-tracked uppercase eyebrows** (`STUDIOS`, `AREAS`) at `letter-spacing: 0.28em`. This is the visual cue more than anything else — copy it everywhere.

### Backgrounds & surfaces

- **Default surface is deep navy onyx**, not white. Light-mode exists as a counterpoint (light parchment cream) but the brand lives in the navy room.
- **Full-bleed imagery** is the dominant compositional move. Heros are 100vw × 100vh photographs with type laid over them.
- **Gradients are reserved** for two moves: (a) protection overlays at the foot of hero imagery so type stays legible, and (b) the brand signature gradient `var(--grad-brand)` — a slow diagonal blend from navy → carbon → a hint of gold, used as a hover state or a subtle border glow. Never as a flat background fill.
- **Subtle film grain** is applied as an SVG noise overlay at ~18% opacity on dark surfaces, especially around hero imagery. This is the *one* texture in the system.
- **No glassmorphism.** Avoid frosted blur — it reads "2020s SaaS." We are quieter than that. The exception: the floating header has a `backdrop-filter: blur(20px)` over a 60% onyx tint, used as a *protection device* over imagery, not a decorative one.

### Imagery rules

- Colour grading is **warm**: cream highlights, bronze midtones, deep coffee shadows. Cool blue-greys feel off-brand.
- Mix portrait orientation aggressively into grids — the studio's work is largely portrait/fashion. Don't force everything to 16:9.
- Outdoor shots (the Almaza courtyard greenery) provide the only natural foliage tone in the system — let them breathe; do not crop too tight.
- All imagery should keep a slight grain. Sharp, retouched-to-plastic imagery feels like stock.

### Motion

- **Cinematic, slow, ease-out.** The signature easing is `cubic-bezier(0.16, 1, 0.3, 1)` — slow take-off, soft landing. Page transitions feel like a curtain reveal, not a UI animation.
- **Default durations**: 360ms for interaction (hover, click), 900–1400ms for reveal / page transitions.
- **Reveal pattern**: imagery scales from 1.08 → 1.0 over 1200ms while opacity 0 → 1 over 800ms. Type fades up 12px → 0px over 600ms with a 100ms stagger.
- **No bounce.** No spring overshoots. No elastic.
- **Hover on imagery** = subtle scale 1.0 → 1.03 over 600ms, plus a faint champagne 1px outline appearing at 200ms delay.
- **Hover on text links** = a champagne underline draws in from left-to-right over 240ms. Never a colour-change-only hover; it must feel mechanical.
- **Press states** = 0.98 scale, 80ms ease.

### Borders, radii, depth

- **Radii are restrained.** Most things are square-cornered or 6–10px. The only "full-pill" element is the booking CTA badge.
- **Borders are hairlines** — 1px at `rgba(246,239,226,0.10)` on dark, almost invisible. They suggest structure rather than enclosure.
- **Shadow is warm-cast**: pure-black at low opacity, never blue-tinted. There is no inner shadow system; depth comes from imagery and type, not raised UI.
- **Capsules** (rounded-pill containers) are reserved for navigational chips ("Photography / Videography") and the primary CTA. Everything else is rectangle.

### Layout rules

- **Asymmetric grids over symmetric ones.** A 12-column grid with 80px gutters; type is allowed to sit in 4–7 columns while imagery breaks the gutters.
- **Generous vertical space.** Section padding is 128–192px on desktop. Air is part of the luxury.
- **Fixed elements**: a thin top navigation (transparent → blurred onyx on scroll), and an optional bottom-right "next chapter" link on long pages. No side navigation.
- **Horizontal scroll** is reserved for the Areas gallery and the service portfolios — feels like flipping through a contact sheet.

### Transparency & blur

- Header uses `backdrop-filter: blur(20px) saturate(140%)` over `rgba(11,10,8,0.62)` — only when scrolled.
- Image overlays use a vertical gradient `linear-gradient(180deg, transparent 40%, rgba(11,10,8,0.72) 100%)` for type protection — never a flat tint.

### Cards

ékovâ generally avoids "cards." When a card is needed (booking widget, service detail), it is:
- 1px hairline border, no fill (or `bg-1` fill)
- `--r-3` (10px) radius
- No drop shadow on dark surfaces; shadow only on light-mode cards
- Padded generously (24–32px)

---

## ICONOGRAPHY

The provided brand assets contain **no icon set** — no SVGs, no icon font, no glyph references. The system therefore makes a deliberate choice:

- **Icons are used minimally.** The brand identity lives in type, imagery, and light — not in iconography. A studio's portfolio site does not need a wallet icon and a sparkle icon.
- **When icons are required** (navigation arrows, play button, form chevrons, social links), use **Lucide** (`https://unpkg.com/lucide@latest`) at `stroke-width: 1` — thinner than its default to match the brand's editorial restraint. Rendered in `--ek-bone` on dark, `--ek-ink` on light.
- **No coloured icons.** No filled icons. No multi-stroke icons.
- **No emoji.** No unicode decoration. No `→` arrow glyphs in copy — use a real `<svg>` arrow.
- **Logos** are the one piece of "iconography" the brand ships. Use:
  - `assets/logos/ekova-wordmark-cream.png` — primary, on dark surfaces.
  - `assets/logos/ekova-wordmark-dark.png` — primary, on light surfaces.
  - `assets/logos/ekova-circle.png` — secondary "stamp," used as a favicon, watermark on images, or on packaging / print collateral. Not for primary navigation.

> **Substitution flag:** Lucide is a CDN substitute. The studio has no in-house icon set. If a custom set is commissioned in the future, drop SVGs into `assets/icons/` and update this section.

---

## Index — What's in this folder

```
.
├── README.md                       ← you are here
├── SKILL.md                        ← agent-skill entry point (when used as a Claude Code skill)
├── colors_and_type.css             ← design tokens (colors, type, spacing, motion)
│
├── assets/
│   ├── logos/                      ← three brand logos (cream, dark, circle stamp)
│   ├── Areas/                      ← original branch photography (preserves NewEkova/ hierarchy)
│   │   ├── Almaza Branch/{Area 3, Area 4, Outdoor}/*.jpeg
│   │   └── Hegaz Branch/{Area 1, Area 2}/*.jpeg
│   └── Services/
│       ├── Photography/{Fashion, Personal, Product}/*.jpeg
│       └── Videography/{Interview, Life Style, Poadcast, Reel}/*.jpeg
│
├── preview/                        ← design-system reference cards (rendered in Design System tab)
│   └── *.html
│
└── ui_kits/
    └── ekova-web/                  ← the full website UI kit (premium creative studio site)
        ├── index.html              ← interactive prototype — Home / Areas / Services / Contact
        ├── components.jsx          ← reusable Nav, Hero, Marquee, ServiceCard, AreaTile, etc
        ├── screens.jsx             ← screen-level compositions
        └── README.md
```

---

## How to use this system

1. **Reach for `colors_and_type.css` first.** Import it on any new page; it ships the full token system. Never hardcode `#0B0A08` — write `var(--ek-onyx)`.
2. **Start dark.** The brand lives on warm onyx. Inverting to light-mode is fine for contact / forms / longform reading, but the marketing/portfolio surface should be dark.
3. **Lead with imagery.** Every screen should have a real, full-bleed photograph above the fold. If you don't have one, use one of the `assets/Services/` images — never a stock photo, never a gradient placeholder.
4. **Italic serif for headlines, wide-tracked uppercase for eyebrows.** This pairing is the brand's signature; use it relentlessly.
5. **Slow everything down.** Default to `--ease-out-cine` and `--dur-3` (600ms). If something animates in under 200ms it feels like UI; we are cinema.
