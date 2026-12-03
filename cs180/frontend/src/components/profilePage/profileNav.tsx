"use client";
// Profile page header, built like the discovery page's header:
//   normal:  Logo | SearchBar | inbox button + your photo/name chip + Log out
//   editing: Logo | "Edit your profile" | Cancel + Save changes
import { useState } from "react";
import Link from "next/link";
import { Inbox } from "lucide-react";
import Logo from "@/components/logo";
import SearchBar from "@/components/ui/searchBar";
import LogoutButton from "@/components/logoutButton";
import FriendsModal from "@/components/friendList/friendsModal";

type ProfileNavProps = {
  name: string;
  avatarUrl: string | null;
  editing: boolean;
  saving?: boolean;
  onCancel: () => void;
  onSave: () => void;
};

const pill = "rounded-full border border-control-border px-5 py-2 text-sm font-medium shadow-[0_3px_12px_#0005] disabled:opacity-60";

export default function ProfileNav({ name, avatarUrl, editing, saving = false, onCancel, onSave }: ProfileNavProps) {
  const [inboxOpen, setInboxOpen] = useState(false);

  return (
    <>
      <header className="grid shrink-0 grid-cols-[1fr_auto] items-center gap-x-4 gap-y-3 md:grid-cols-[minmax(max-content,1fr)_minmax(0,520px)_minmax(max-content,1fr)]">
        <Link href="/discovery" aria-label="Go to discovery">
          <Logo className="w-20 sm:w-[112px]" captionClassName="text-[11px] font-normal text-label" />
        </Link>

        {/* MIDDLE */}
        {editing ? (
          <div className="col-span-2 row-start-2 text-center md:col-span-1 md:col-start-2 md:row-start-1">
            <h1 className="text-2xl font-semibold text-[#fafafa] sm:text-3xl">Edit your profile</h1>
            <p className="text-xs text-label">Make changes to your R&apos;Space profile</p>
          </div>
        ) : (
          <SearchBar className="col-span-2 row-start-2 mx-auto max-w-md md:col-span-1 md:col-start-2 md:row-start-1" />
        )}

        {/* RIGHT */}
        <div className="col-start-2 row-start-1 flex items-center gap-3 justify-self-end md:col-start-3">
          {editing ? (
            <>
              <button type="button" onClick={onCancel} className={`${pill} bg-control-dark text-[#fafafa]`}>
                Cancel
              </button>
              <button type="button" onClick={onSave} disabled={saving} className={`${pill} bg-control-light text-control-ink`}>
                {saving ? "Saving..." : "Save changes"}
              </button>
            </>
          ) : (
            <>
              {/* Your circle: friends, friend requests and their contacts */}
              <button
                type="button"
                onClick={() => setInboxOpen(true)}
                aria-label="Inbox: friends and requests"
                title="Inbox: friends and requests"
                className="grid size-11 cursor-pointer place-items-center rounded-full border border-white/10 bg-white/5 text-[#fafafa]"
              >
                <Inbox className="size-5" aria-hidden="true" />
              </button>
              <span className="inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-white/5 py-1.5 pl-1.5 pr-3.5 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.40)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={avatarUrl ?? "/Circular-visual-01.svg"} alt="" className="size-9 shrink-0 rounded-full object-cover sm:size-11" />
                <span className="whitespace-nowrap text-sm font-medium leading-none text-foreground sm:text-base">{name}</span>
              </span>
              <LogoutButton />
            </>
          )}
        </div>
      </header>

      {inboxOpen && <FriendsModal onClose={() => setInboxOpen(false)} />}
    </>
  );
}