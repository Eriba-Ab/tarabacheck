/**
 * Wraps text into at most `maxLines` lines that fit within `maxWidth`.
 * Appends an ellipsis only when words overflow the final allowed line.
 */
export function wrapCanvasText(
  measureWidth: (text: string) => number,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const clean = text.trim();
  if (!clean || maxLines <= 0) return [];

  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const testLine = current ? `${current} ${word}` : word;
    if (measureWidth(testLine) <= maxWidth) {
      current = testLine;
      continue;
    }

    if (lines.length === maxLines - 1) {
      // On the last allowed line: append ellipsis if overflowing
      let candidate = current ? `${current} ${word}` : word;
      while (candidate.length > 1 && measureWidth(`${candidate}…`) > maxWidth) {
        const lastSpace = candidate.lastIndexOf(' ');
        if (lastSpace > 0) {
          candidate = candidate.slice(0, lastSpace);
        } else {
          candidate = candidate.slice(0, -1);
        }
      }
      lines.push(measureWidth(`${candidate}…`) <= maxWidth ? `${candidate}…` : candidate);
      return lines;
    }

    if (current) {
      lines.push(current);
      current = word;
    } else {
      // Single word exceeds maxWidth on its own
      lines.push(word);
      current = '';
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  return lines;
}
