import Link from "next/link";
import { AngleDemo } from "@/components/AngleDemo";
import { Header } from "@/components/Header";

export default function Home() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-6xl px-5 pb-20 pt-6">
        <h1 className="display max-w-4xl text-6xl sm:text-8xl">Clear one angle at a time</h1>
        <div className="mt-8"><AngleDemo /></div>
        <p className="mt-3 text-dim">Move your cursor across the map. Red is what you can see, and what can see you.</p>
        <div className="mt-12 grid items-start gap-8 border-t border-line pt-8 md:grid-cols-[2fr_1fr]">
          <div>
            <h2 className="display text-4xl">River Dock</h2>
            <p className="mt-3 max-w-[60ch] text-lg text-dim">
              Enter through the boiler house or along the waterfront and clear every sentry. Each run
              ends with your route, your crosshair error on every angle, and the one thing to fix next.
            </p>
          </div>
          <Link href="/dock" className="bg-red px-7 py-4 text-center text-xl font-semibold text-white hover:bg-[#c92f33]">
            Clear the site
          </Link>
          <div>
            <h2 className="text-2xl font-semibold">Movement test room</h2>
            <p className="mt-2 max-w-[60ch] text-dim">Practise counter-strafing without enemies and tune how movement feels.</p>
          </div>
          <Link href="/play" className="border border-line px-7 py-3 text-center text-lg hover:border-ink">Enter test room</Link>
        </div>
      </main>
    </>
  );
}
