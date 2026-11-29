// src/components/onboardingNav/regularNav.tsx
// Normal mode:  logo | search | inbox + @user pill
// Edit mode:    logo | "Edit your profile" | Cancel + Save changes
// (pass the `edit` prop to switch to edit mode)
import Link from "next/link";
import Avatar from "@/components/ui/avatar";
import SearchBar from "@/components/ui/searchBar";
import { InboxIcon } from "@/components/ui/icons";

type NavUser = {
  username: string;
  avatar: string | null;
};

type EditControls = {
  onCancel: () => void;
  onSave: () => void;
  saving?: boolean;
};

type NavBarProps = {
  user?: NavUser;
  edit?: EditControls;
};

export default function NavBar({ user, edit }: NavBarProps) {
  return (
    // 3 columns: the two sides are always equal width, so the middle is truly centered
    <header className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-4 px-6 py-4">
      {/* LEFT: logo */}
      <Link href="/" className="justify-self-start">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/rspace-logo.svg" alt="R'Space" width={140} height={94} className="h-auto w-20 sm:w-[112px]" />
      </Link>

      {/* MIDDLE */}
      {edit ? (
        <div className="text-center">
          <h1 className="text-2xl font-medium text-white sm:text-3xl">Edit your profile</h1>
          <p className="text-xs text-neutral-400">Make changes to your R&apos;Space profile</p>
        </div>
      ) : (
        <div className="w-[min(42rem,50vw)]">
          <SearchBar />
        </div>
      )}

      {/* RIGHT */}
      <div className="flex items-center justify-self-end gap-3">
        {edit ? (
          <>
            <button
              type="button"
              onClick={edit.onCancel}
              disabled={edit.saving}
              className="rounded-full border border-neutral-700 bg-[#141414] px-6 py-2.5 text-sm text-white hover:bg-neutral-800 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={edit.onSave}
              disabled={edit.saving}
              className="rounded-full bg-lime-300 px-6 py-2.5 text-sm font-semibold text-black hover:bg-lime-200 disabled:opacity-60"
            >
              {edit.saving ? "Saving…" : "Save changes"}
            </button>
          </>
        ) : (
          <>
            {/* TODO: point this at your inbox page when it exists */}
            <button type="button" aria-label="Inbox" className="rounded-full p-2 text-neutral-300 hover:bg-neutral-800 hover:text-white">
              <InboxIcon />
            </button>

            {user && (
              <Link
                href="/profile"
                className="flex items-center gap-2 rounded-full border border-neutral-800 bg-[#141414] py-1.5 pl-1.5 pr-1.5 text-white hover:bg-neutral-800 sm:pr-5"
              >
                <Avatar src={user.avatar} size={36} alt="" />
                <span className="hidden text-sm sm:inline">@{user.username}</span>
              </Link>
            )}
          </>
        )}
      </div>
    </header>
  );
}