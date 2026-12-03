"use client";
// Your contact info as small round widgets, using the same icons as the
// Connections screen (public/connections/). Clicking a widget shows the full
// ConnectionGrid cards your friends see. In edit mode, the pen opens your
// team's AddConnection screen, which loads and saves contacts itself.
import { useState } from "react";
import { Pencil } from "lucide-react";
import AddConnection from "@/components/connections/connectionsModal";
import ConnectionGrid from "@/components/connections/view/ConnectionGrid";
import { contactsToCards } from "@/utils/contactCards";
import type { Contacts } from "@/services/types";
import ProfileModal from "./profileModal";

type ProfileContactsProps = {
  contacts: Contacts | null;
  editing: boolean;
  onSaved: () => void; // reload contacts after AddConnection saves
};

// Small widget look for each contact field
const WIDGETS: { id: keyof Contacts; label: string; icon: string; bg: string }[] = [
  { id: "instagram", label: "Instagram", icon: "/connections/instagram.png", bg: "#612147" },
  { id: "snapchat", label: "Snapchat", icon: "/connections/snapchat.svg", bg: "#5c4f14" },
  { id: "discord", label: "Discord", icon: "/connections/discord.svg", bg: "#2e336e" },
  { id: "phone", label: "Phone", icon: "/connections/phone.svg", bg: "#24402e" },
];

export default function ProfileContacts({ contacts, editing, onSaved }: ProfileContactsProps) {
  const [viewing, setViewing] = useState(false); // big cards pop-up
  const [editingContacts, setEditingContacts] = useState(false); // AddConnection pop-up

  const filled = WIDGETS.filter((w) => contacts?.[w.id]);

  // Nothing to show and not editing: hide the row
  if (filled.length === 0 && !editing) return null;

  return (
    <section>
      <ul className="flex flex-wrap items-center gap-2">
        {filled.map((w) => (
          <li key={w.id}>
            <button
              type="button"
              onClick={() => setViewing(true)}
              title={`${w.label}: ${contacts?.[w.id]}`}
              aria-label={`${w.label}: ${contacts?.[w.id]}`}
              className="grid size-11 place-items-center rounded-full border border-[#363639] transition hover:scale-105"
              style={{ backgroundColor: w.bg }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={w.icon} alt="" className="size-6 object-contain" />
            </button>
          </li>
        ))}

        {editing && (
          <li>
            <button
              type="button"
              onClick={() => setEditingContacts(true)}
              className="flex h-11 items-center gap-2 rounded-full border border-dashed border-control-border px-4 text-sm font-medium text-[#fafafa] hover:bg-white/5"
            >
              <Pencil className="size-4" aria-hidden="true" />
              {filled.length ? "Edit connections" : "Add connections"}
            </button>
          </li>
        )}
      </ul>

      {/* Full cards (same ones friends see) */}
      <ProfileModal open={viewing} onClose={() => setViewing(false)} title="Your connections">
        <ConnectionGrid cards={contactsToCards(contacts)} />
      </ProfileModal>

      {/* Your team's Connections screen; it saves on its own Save button */}
      <ProfileModal open={editingContacts} onClose={() => setEditingContacts(false)} className="max-w-[900px]" bare>
        <AddConnection
          onClose={() => setEditingContacts(false)}
          onSaved={() => {
            setEditingContacts(false);
            onSaved();
          }}
        />
      </ProfileModal>
    </section>
  );
}