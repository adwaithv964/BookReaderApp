interface BrandMarkProps {
  readonly size?: number;
}

export function BrandMark({ size = 32 }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M5 7.5C5 6.119 6.119 5 7.5 5H14c1.105 0 2 .895 2 2v19.5c-.6-.6-1.4-.9-2.25-.9H7.5C6.119 25.6 5 24.481 5 23.1V7.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M27 7.5C27 6.119 25.881 5 24.5 5H18c-1.105 0-2 .895-2 2v19.5c.6-.6 1.4-.9 2.25-.9h6.25c1.381 0 2.5-1.119 2.5-2.5V7.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M9 11h4M9 15h4M19 11h4M19 15h4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
