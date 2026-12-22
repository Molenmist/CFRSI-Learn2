/** Ornamental strip from the CFRSI banner. Purely decorative, so it is hidden from assistive technology. */
export function BrandStrip({ className = "h-4" }: { className?: string }) {
  return <div aria-hidden className={`w-full bg-repeat-x ${className}`} style={{ backgroundImage: "url(/images/cfrsi-pattern.jpg)", backgroundSize: "auto 100%" }} />;
}
