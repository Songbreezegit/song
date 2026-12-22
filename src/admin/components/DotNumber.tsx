// Five columns per digit, most significant bit first. Keep the real text for selection and assistive technology.
const glyphs: Record<string, number[]> = {
  '0': [14, 17, 17, 17, 17, 17, 14], '1': [4, 12, 4, 4, 4, 4, 14],
  '2': [14, 17, 1, 2, 4, 8, 31], '3': [30, 1, 1, 14, 1, 1, 30],
  '4': [2, 6, 10, 18, 31, 2, 2], '5': [31, 16, 16, 30, 1, 17, 14],
  '6': [6, 8, 16, 30, 17, 17, 14], '7': [31, 1, 2, 4, 8, 8, 8],
  '8': [14, 17, 17, 14, 17, 17, 14], '9': [14, 17, 17, 15, 1, 2, 12],
  ',': [0, 0, 0, 0, 0, 1, 1, 2], ':': [0, 0, 1, 0, 1],
};

export function DotNumber({ value }: { value: string }) {
  let width = 0;
  const dots: string[] = [];
  const colonDots: string[] = [];
  for (const char of value) {
    if (!glyphs[char]) return <>{value}</>;
    const columns = char === ':' ? 1 : char === ',' ? 2 : 5;
    const target = char === ':' ? colonDots : dots;
    glyphs[char].forEach((bits, y) => {
      for (let x = 0; x < columns; x++) {
        if (bits & (1 << (columns - x - 1))) target.push(`M${width + x + .5} ${y + .5}h.001`);
      }
    });
    width += columns + 1;
  }
  return <span className="admin-dot-number">
    <span className="admin-visually-hidden">{value}</span>
    <svg viewBox={`0 0 ${width - 1} 7`} aria-hidden="true">
      <path d={dots.join('')} stroke="currentColor" strokeWidth=".69" strokeLinecap="round" />
      {colonDots.length > 0 && (
        <path className="admin-dot-colon" d={colonDots.join('')} stroke="currentColor" strokeWidth=".69" strokeLinecap="round" />
      )}
    </svg>
  </span>;
}
