import Image from "next/image";

/** The official CFRSI banner doubles as the footer: it carries the registration number and the Accenture and Dr. Reddy's Foundation credits. */
export function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-[1440px] p-5 md:p-8">
        <Image
          src="/images/cfrsi-banner.jpg" width={1600} height={800}
          alt="Centre for Future Ready Skilling and Innovation (CFRSI), registration no. 169/IV/1996. Supported by Accenture. An initiative of Dr. Reddy's Foundation."
          className="mx-auto h-auto w-full max-w-2xl overflow-hidden rounded-2xl"
        />
        <p className="mt-4 text-center text-xs text-slate-500">CFRSI Learn is free for every learner. <a href="https://cfrsi.in" className="font-semibold text-brand hover:underline">cfrsi.in</a> · students are admitted through the CFRSI portal</p>
      </div>
    </footer>
  );
}
