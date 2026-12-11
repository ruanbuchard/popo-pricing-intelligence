import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Popô Pricing Intelligence",
  description: "Formação de preços e rentabilidade de baterias. MVP com dados fictícios.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
