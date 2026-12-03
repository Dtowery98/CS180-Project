import type { Metadata } from "next";
import localFont from "next/font/local";
import { Suspense } from "react";
import ViewerBootstrap from "@/components/viewerData/viewerBootstrap";
import { ViewerDataProvider } from "@/components/viewerData/viewerData";
import "./globals.css";

const plusJakartaSans = localFont({
  src: "./fonts/plus-jakarta-sans.ttf",
  weight: "200 800",
  variable: "--font-plus-jakarta-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "R'Space",
  description: "R'Space is a place to find college friends.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${plusJakartaSans.variable} h-full font-sans antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ViewerDataProvider>
          <Suspense fallback={null}><ViewerBootstrap /></Suspense>
          {children}
        </ViewerDataProvider>
      </body>
    </html>
  );
}
