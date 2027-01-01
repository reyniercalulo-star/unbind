import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/saira/wdth.css";
import "./globals.css";
import { SettingsLoader } from "@/components/SettingsLoader";

export const metadata: Metadata = {
  title: "Unbind",
  description: "First-person angle-clearing and movement training in the browser.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <SettingsLoader />
        {children}
      </body>
    </html>
  );
}
