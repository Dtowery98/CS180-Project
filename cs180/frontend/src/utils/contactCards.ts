import type { ConnectionCardProps } from "@/components/connections/view/ConnectionCard";
import type { Contacts } from "@/services/types";

// One card per contact the friend has filled in
export function contactsToCards(contacts: Contacts | null): ConnectionCardProps[] {
    if (!contacts) return [];
    const cards: ConnectionCardProps[] = [];

    if (contacts.instagram) {
        cards.push({
            platform: "Instagram",
            gradient: "linear-gradient(180deg, #612147, #2e122b)",
            icon: { src: "/connections/instagram.png", width: 92, height: 70.045, top: 40.86, doubleLayer: true },
            value: `@${contacts.instagram}`,
            showButton: true,
            href: `https://www.instagram.com/${encodeURIComponent(contacts.instagram)}`,
        });
    }
    if (contacts.snapchat) {
        cards.push({
            platform: "Snapchat",
            gradient: "linear-gradient(180deg, #5c4f14, #26210f)",
            icon: { src: "/connections/snapchat-card.svg", width: 70, height: 67.3, top: 42.3 },
            value: `@${contacts.snapchat}`,
            showButton: true,
            href: `https://www.snapchat.com/add/${encodeURIComponent(contacts.snapchat)}`,
        });
    }
    if (contacts.discord) {
        cards.push({
            platform: "Discord",
            gradient: "linear-gradient(180deg, #2e336e, #14172e)",
            icon: { src: "/connections/discord-card.svg", width: 104, height: 80.5, top: 41, offsetX: -1 },
            value: contacts.discord,
            showButton: false,   // Discord has no public profile link from a username
        });
    }
    if (contacts.phone) {
        cards.push({
            platform: "Phone",
            gradient: "linear-gradient(180deg, #24402e, #121c17)",
            icon: { src: "/connections/phone-card.svg", width: 68.1, height: 76, top: 37.88, offsetX: 4 },
            value: contacts.phone,
            showButton: true,
            href: `tel:${contacts.phone.replace(/[^0-9+]/g, "")}`,   // "Open" starts a call on phones
        });
    }
    return cards;
}