import type { Metadata } from "next";
import "./globals.css";
import "./slides.css";
import { FONT_LINK } from "@/lib/themes";

export const metadata: Metadata = {
  title: "DeckCraft.ai — AI presentations from a single topic",
  description: "Enter a topic and get a designed presentation with topic-relevant images. Free.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href={FONT_LINK} />
      </head>
      <body>{children}</body>
    </html>
  );
}
