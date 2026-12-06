import type { Metadata } from "next";
import { DM_Sans, Syne } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
});

const syne = Syne({
  variable: "--font-syne",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "AgePay — Financial infrastructure for AI agents",
    template: "%s · AgePay",
  },
  description:
    "Give your AI agents the ability to pay. Never give up control of your money.",
  icons: {
    icon: [{ url: "/assets/logo/singlelogo.png", type: "image/png" }],
    apple: [{ url: "/assets/logo/singlelogo.png" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${syne.variable} dark h-full scroll-smooth antialiased`}
    >
      <body className="flex min-h-full flex-col font-sans">
        {children}
        <Toaster position="bottom-right" theme="dark" richColors />
      </body>
    </html>
  );
}