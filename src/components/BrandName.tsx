/**
 * App name lockup: "GardenPro" with "Trpasliczech" on a smaller second line,
 * so the long name fits the 240 px sidebar and mobile headers.
 * Size is inherited from `className` (font-size of the first line).
 */
export function BrandName({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex flex-col leading-[1.05] ${className}`}>
      <span className="font-extrabold tracking-[-0.02em] text-primary">GardenPro</span>{" "}
      <span className="text-[0.6em] font-bold tracking-[0.06em] text-muted uppercase">Trpasliczech</span>
    </span>
  );
}
