import PptxGenJS from "pptxgenjs";
import { z } from "zod";

export const SlideDeckSchema = z.object({
  title: z.string().min(1).max(120),
  objectives: z.array(z.string().min(1).max(180)).max(4).default([]),
  slides: z
    .array(
      z.object({
        id: z.string().min(1),
        title: z.string().min(1).max(120),
        bullets: z.array(z.string().min(1).max(240)).min(1).max(5),
        notes: z.string().max(2000).default(""),
        layout: z.enum(["title", "content", "two-column", "summary"]),
      }),
    )
    .min(3)
    .max(14),
});

export type SlideDeck = z.infer<typeof SlideDeckSchema>;

/** Generate a fully editable, Vietnamese-safe 16:9 PowerPoint deck. */
export async function renderSlideDeck(deckInput: SlideDeck): Promise<Buffer> {
  const deck = SlideDeckSchema.parse(deckInput);
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "AI Class Room";
  pptx.subject = deck.title;
  pptx.title = deck.title;
  pptx.company = "AI Class Room";
  pptx.theme = {
    headFontFace: "Aptos Display",
    bodyFontFace: "Aptos",
  };

  const navy = "101827";
  const indigo = "3346A9";
  const coral = "F43F68";
  const muted = "5F6D84";
  const addFooter = (slide: PptxGenJS.Slide, number: number) => {
    slide.addShape(pptx.ShapeType.line, {
      x: 0.55,
      y: 7.03,
      w: 12.23,
      h: 0,
      line: { color: "D8DFEA", width: 0.6 },
    });
    slide.addText("AI CLASS ROOM", {
      x: 0.58,
      y: 7.1,
      w: 2,
      h: 0.2,
      fontFace: "Aptos",
      fontSize: 7,
      bold: true,
      color: indigo,
      charSpacing: 1.2,
    });
    slide.addText(String(number), {
      x: 12.25,
      y: 7.08,
      w: 0.35,
      h: 0.2,
      fontSize: 8,
      color: muted,
      align: "right",
    });
  };

  deck.slides.forEach((item, index) => {
    const slide = pptx.addSlide();
    slide.background = { color: index === 0 ? navy : "FFFFFF" };
    if (index === 0) {
      slide.addShape(pptx.ShapeType.rect, {
        x: 0,
        y: 0,
        w: 13.333,
        h: 0.12,
        fill: { color: coral },
        line: { color: coral },
      });
      slide.addText("AI CLASS ROOM · BÀI GIẢNG", {
        x: 0.8,
        y: 0.85,
        w: 5.8,
        h: 0.25,
        fontSize: 10,
        bold: true,
        color: "FDA4BA",
        charSpacing: 1.3,
      });
      slide.addText(item.title || deck.title, {
        x: 0.8,
        y: 1.38,
        w: 8.1,
        h: 1.5,
        fontSize: 32,
        bold: true,
        color: "FFFFFF",
        breakLine: false,
        fit: "shrink",
      });
      slide.addText(
        item.bullets.map((text) => ({
          text,
          options: { bullet: { indent: 16 }, hanging: 4 },
        })),
        {
          x: 0.9,
          y: 3.25,
          w: 7.1,
          h: 2.3,
          fontSize: 17,
          color: "E2E8F0",
          breakLine: true,
          paraSpaceAfter: 10,
          fit: "shrink",
        },
      );
      slide.addShape(pptx.ShapeType.ellipse, {
        x: 10.25,
        y: 2.05,
        w: 1.9,
        h: 1.9,
        fill: { color: indigo, transparency: 12 },
        line: { color: coral, width: 2 },
      });
    } else {
      slide.addShape(pptx.ShapeType.rect, {
        x: 0,
        y: 0,
        w: 13.333,
        h: 0.12,
        fill: { color: coral },
        line: { color: coral },
      });
      slide.addText(item.title, {
        x: 0.72,
        y: 0.68,
        w: 11.7,
        h: 0.6,
        fontSize: 27,
        bold: true,
        color: navy,
        fit: "shrink",
      });
      slide.addText(
        item.bullets.map((text) => ({
          text,
          options: { bullet: { indent: 18 }, hanging: 5 },
        })),
        {
          x: 0.95,
          y: 1.7,
          w: item.layout === "two-column" ? 5.35 : 10.9,
          h: 4.65,
          fontSize: 20,
          color: "25334A",
          breakLine: true,
          paraSpaceAfter: 12,
          fit: "shrink",
        },
      );
      if (item.layout === "two-column")
        slide.addShape(pptx.ShapeType.roundRect, {
          x: 7.25,
          y: 1.8,
          w: 4.65,
          h: 3.9,
          rectRadius: 0.08,
          fill: { color: "EEF2FF" },
          line: { color: "C7D2FE", width: 1 },
        });
      addFooter(slide, index + 1);
    }
    if (item.notes) slide.addNotes(item.notes);
  });
  return (await pptx.write({ outputType: "nodebuffer" })) as Buffer;
}
