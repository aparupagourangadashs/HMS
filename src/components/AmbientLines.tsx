export function AmbientLines({ className = "" }: { className?: string }) {
  return (
    <svg
      className={`ambient-lines pointer-events-none absolute ${className}`}
      viewBox="0 0 1000 600"
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M250 620C420 505 360 350 520 250C660 160 810 185 1010 70" />
      <path d="M310 640C480 525 420 370 580 270C720 180 870 205 1070 90" />
      <path d="M370 660C540 545 480 390 640 290C780 200 930 225 1130 110" />
      <path d="M430 680C600 565 540 410 700 310C840 220 990 245 1190 130" />
      <path d="M490 700C660 585 600 430 760 330C900 240 1050 265 1250 150" />
    </svg>
  );
}
