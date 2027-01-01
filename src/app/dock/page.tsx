"use client";
import dynamic from "next/dynamic";

/** The simulator needs a browser, so it is never rendered on the server. */
const SiteClear = dynamic(() => import("./SiteClear"), {
  ssr: false,
  loading: () => <p className="p-8 text-dim">Loading the site</p>,
});

export default function DockPage() {
  return <SiteClear />;
}
