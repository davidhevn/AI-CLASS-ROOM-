type SvgSizeTarget = {
  getBoundingClientRect: () => { width: number; height: number };
  setAttribute: (name: string, value: string) => void;
};

type FittableMarkmap = {
  fit?: () => void;
};

/**
 * Sets concrete pixel width/height attributes on the SVG before calling
 * markmap's `fit()`. Without pixel attributes, markmap reads relative CSS
 * SVGLengths (`100%`) which throws NotSupportedError and produces NaN transforms.
 */
export function fitMindmapToContainer(
  svgEl: SvgSizeTarget | null,
  mm: FittableMarkmap | null,
): boolean {
  if (!svgEl || !mm || typeof mm.fit !== "function") return false;
  const rect = svgEl.getBoundingClientRect();
  const width = Math.round(rect.width);
  const height = Math.round(rect.height);
  if (width <= 0 || height <= 0) return false;
  svgEl.setAttribute("width", String(width));
  svgEl.setAttribute("height", String(height));
  mm.fit();
  return true;
}
