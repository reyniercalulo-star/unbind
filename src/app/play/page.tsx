"use client";
import dynamic from "next/dynamic";

/** The simulator needs a browser, so it is never rendered on the server. */
const TestRoom = dynamic(() => import("./TestRoom"), {
  ssr: false,
  loading: () => <p className="p-8 text-dim">Loading the test room</p>,
});

export default function PlayPage() {
  return <TestRoom />;
}
