import Link from "next/link";

export function Header() {
  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
      <Link href="/" className="display text-3xl">Unbind</Link>
      <nav className="flex gap-6 text-lg">
        <Link href="/dock" className="hover:text-red">River Dock</Link>
        <Link href="/play" className="hover:text-red">Test room</Link>
        <Link href="/settings" className="hover:text-red">Settings</Link>
      </nav>
    </header>
  );
}
