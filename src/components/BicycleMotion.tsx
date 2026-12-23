import './BicycleMotion.css';

// The three openings follow the inside of the hand-drawn rims. The seat stay
// and chain guard divide the rear opening, and the front fork wraps the hub.
const openings = `
  M394.5 597.5 L329.5 682.5
  C318 682.5 310 690.5 310 701.5 C310 714 318 720.5 328 720.5
  H337 Q380 730 424 740.5
  C407 782.5 368.5 815 323 815 C260 815 212 764.5 212 701
  C214.5 635.5 268.5 577.5 332 577.5 C353 577.5 376 584.5 394.5 597.5 Z
  M406.5 608.5 Q438 640 441 689.5 L344 687.5 Z
  M754 598 Q775 651 804.5 693
  C796.5 707 806 717 817.5 717 C829 717 835 709 835 699
  C835 688.5 827 681.5 817 681.5 Q789 643 770 590
  C785 582 802 579 818.5 579 C880.5 579 931.5 634 932.5 699.5
  C931.5 764 880 814.5 817.5 816 C756 815 702.5 763.5 701 700
  C701 658 721 621 754 598 Z`;

// Slightly irregular spacing matches the ink drawing. Each spoke extends
// past the rim so the stationary aperture can trim it as the wheel turns.
const spokes = `M0 -130 L0 0 61 -115 M103 -80 L0 0 127 -27
  M126 34 L0 0 91 93 M29 127 L0 0 -41 123 M-96 88 L0 0 -126 34
  M-126 -32 L0 0 -100 -83 M-57 -117 L0 0`;

function Wheel({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="bike-spokes">
        <path d={spokes} stroke="var(--art-edge)" strokeWidth="7.5" />
        <path d={spokes} stroke="var(--art-ink)" strokeWidth="2.6" />
      </g>
    </g>
  );
}

export function BicycleMotion({ maskId }: { maskId: string }) {
  const wheelId = maskId + '-wheels';
  return (
    <span className="ambient ambient-bike" aria-hidden="true">
      <svg viewBox="0 0 1152 864" width="0" height="0" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <defs>
          <clipPath id={maskId} clipPathUnits="objectBoundingBox">
            <path
              transform={`scale(${1 / 1152} ${1 / 864})`}
              clipRule="evenodd"
              d={`M0 0H1152V864H0Z ${openings}`}
            />
          </clipPath>
          <clipPath id={wheelId}>
            <path d={openings} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${wheelId})`}>
          <Wheel x={327} y={701} />
          <Wheel x={818} y={699} />
          <path d={openings} stroke="var(--art-edge)" strokeWidth="9" />
        </g>
        {/* Bridge the antialiased seam between the two complementary clips. */}
        <path d={openings} stroke="var(--art-ink)" strokeWidth="3.5" />
        <g stroke="var(--muted)" strokeWidth="3">
          <path className="bike-air" pathLength="1" d="M387 287 C312 277 274 302 157 295" />
          <path className="bike-air bike-air-short" pathLength="1" d="M333 318 Q277 325 207 321" />
          <path className="bike-road" d="M1034 850 Q592 846 118 850" />
        </g>
      </svg>
    </span>
  );
}
