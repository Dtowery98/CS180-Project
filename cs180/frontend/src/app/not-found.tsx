import type { Metadata } from "next";

export const metadata: Metadata = { title: "404: This page could not be found." };

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 text-foreground">
      <h1 className="mr-5 border-r border-control-border pr-6 text-2xl leading-[49px] font-medium">404</h1>
      <p className="text-sm text-[#8ca1ad]">This page could not be found.</p>
    </main>
  );
}
