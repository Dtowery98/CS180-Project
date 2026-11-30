import ConnectionGrid from "@/components/connections/view/ConnectionGrid";
import type { ConnectionCardProps } from "@/components/connections/view/ConnectionCard";

const cards = [
  {
    platform: "Discord",
    gradient: "linear-gradient(180deg, #2e336e, #14172e)",
    icon: { src: "/connections/discord-card.svg", width: 104, height: 80.5, top: 41, offsetX: -1 },
    value: "[code]",
    showButton: true,
    href: "https://discord.com/",
  },
  {
    platform: "Snapchat",
    gradient: "linear-gradient(180deg, #5c4f14, #26210f)",
    icon: { src: "/connections/snapchat-card.svg", width: 70, height: 67.3, top: 42.3 },
    value: "@joe",
    showButton: true,
    href: "https://www.snapchat.com/",
  },
  {
    platform: "Spotify",
    gradient: "linear-gradient(180deg, #1a4a2b, #0f2117)",
    icon: { src: "/connections/spotify.png", width: 75, height: 77.744, top: 37.01 },
    value: "{code}",
    showButton: true,
    href: "https://open.spotify.com/",
  },
  {
    platform: "Instagram",
    gradient: "linear-gradient(180deg, #612147, #2e122b)",
    icon: { src: "/connections/instagram.png", width: 92, height: 70.045, top: 40.86, doubleLayer: true },
    value: "@joe",
    showButton: true,
    href: "https://www.instagram.com/",
  },
  {
    platform: "Roblox",
    gradient: "linear-gradient(180deg, #40424d, #1c1f26)",
    icon: { src: "/connections/roblox.svg", width: 70, height: 70, top: 41 },
    value: "users/[id]",
    showButton: true,
    href: "https://www.roblox.com/",
  },
  {
    platform: "Phone",
    gradient: "linear-gradient(180deg, #24402e, #121c17)",
    icon: { src: "/connections/phone-card.svg", width: 68.1, height: 76, top: 37.88, offsetX: 4 },
    value: "+1 (202) 555-0147",
    showButton: false,
  },
] satisfies readonly ConnectionCardProps[];

export default function ConnectionsPreview() {
  return (
    <main className="min-h-dvh bg-background p-5">
      <ConnectionGrid cards={cards} />
    </main>
  );
}
