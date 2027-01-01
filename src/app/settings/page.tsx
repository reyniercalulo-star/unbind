import { Header } from "@/components/Header";
import { SettingsForm } from "@/components/SettingsForm";

export const metadata = { title: "Settings | Unbind" };

export default function SettingsPage() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-6xl px-5 pb-20 pt-6">
        <h1 className="display text-6xl">Settings</h1>
        <SettingsForm />
      </main>
    </>
  );
}
