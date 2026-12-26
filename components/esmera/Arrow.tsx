export interface ArrowProps {
  size?: number;
  /** "diagonal" (padrão, ↗) ou "right" (→, usado nos CTAs da home). */
  direction?: "diagonal" | "right";
}

export default function Arrow(
  { size = 16, direction = "diagonal" }: ArrowProps,
) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.25"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      {direction === "right"
        ? (
          <>
            <path d="M4 12h16" />
            <path d="M14 6l6 6-6 6" />
          </>
        )
        : (
          <>
            <path d="M5 19 19 5" />
            <path d="M8 5h11v11" />
          </>
        )}
    </svg>
  );
}
