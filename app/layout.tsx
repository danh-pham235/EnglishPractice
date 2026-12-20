import type { Metadata } from "next";
import ChristmasBackdrop from "@/components/christmas-backdrop";
import "./globals.css";

export const metadata: Metadata = {
  title: "Phiếu Ôn | Ôn tập tiếng Anh",
  description: "Không gian ôn tập tiếng Anh theo lớp, học kỳ và bộ đề.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" data-scroll-behavior="smooth">
      <body>
        <ChristmasBackdrop />
        {children}
      </body>
    </html>
  );
}