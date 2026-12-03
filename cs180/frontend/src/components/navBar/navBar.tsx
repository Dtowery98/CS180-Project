"use client";
// The app's top bar, shared by every signed-in page:
//   Logo | SearchBar | inbox button + your photo/name chip + Log out
// Pages can swap the middle (`center`) or right side (`actions`), e.g. the profile page in edit mode.
// The inbox button opens the FriendList modal, which this component owns.
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Inbox } from "lucide-react";
import Logo from "@/components/logo";
import SearchBar from "@/components/ui/searchBar";
import LogoutButton from "@/components/logoutButton";
import FriendList from "@/components/friendList/friendList";
import ProfileEditor from "@/components/profilePage/profileEditor";
import ProfileAvatar from "@/components/viewerData/profileAvatar";
import { useViewerData } from "@/components/viewerData/viewerData";

type NavBarProps = {
  name: string;
  avatarUrl: string | null | undefined;
  onSearch?: (query: string) => void;
  onQueryChange?: (query: string) => void;
  center?: ReactNode; // replaces the search bar, or hides it when null
  actions?: ReactNode; // replaces inbox + profile chip + Log out
};

export default function NavBar({ name, avatarUrl, onSearch, onQueryChange, center, actions }: NavBarProps) {
  const { viewer } = useViewerData();
  const [inboxOpen, setInboxOpen] = useState(false);
  const [profileFor, setProfileFor] = useState<string | null>(null);
  const [localName, setLocalName] = useState<{ viewerId: string; value: string } | null>(null);
  const displayName = localName && localName.viewerId === viewer?.id ? localName.value : name;
  const profileOpen = Boolean(viewer && profileFor === viewer.id);

  return (
    <>
      <header className="grid shrink-0 grid-cols-[1fr_auto] items-center gap-x-4 gap-y-3 md:grid-cols-[minmax(max-content,1fr)_minmax(0,520px)_minmax(max-content,1fr)]">
        <Link href="/discovery" aria-label="Go to discovery" className="justify-self-start">
          {/* --frame-unit is set by the discovery page; the fallbacks keep the size right elsewhere */}
          <Logo
            className="w-20 sm:w-[112px] lg:w-[clamp(80px,calc(140*var(--frame-unit,0.8px)),112px)]"
            captionClassName="text-[11px] font-normal text-label"
          />
        </Link>

        {/* MIDDLE */}
        {center === undefined ? (
          <SearchBar
            onSearch={onSearch}
            onQueryChange={onQueryChange}
            className="col-span-2 row-start-2 mx-auto max-w-md md:col-span-1 md:col-start-2 md:row-start-1 lg:max-w-[min(520px,calc(520*var(--frame-unit,1px)))]"
          />
        ) : center && (
          <div className="col-span-2 row-start-2 md:col-span-1 md:col-start-2 md:row-start-1">{center}</div>
        )}

        {/* RIGHT */}
        <div className="col-start-2 row-start-1 flex items-center gap-3 justify-self-end md:col-start-3">
          {actions || (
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
              <button
                type="button"
                aria-label="Edit profile"
                aria-haspopup="dialog"
                aria-expanded={profileOpen}
                title="Edit profile"
                disabled={!viewer}
                onClick={(event) => {
                  event.currentTarget.focus();
                  setProfileFor(viewer?.id ?? null);
                }}
                className="inline-flex cursor-pointer items-center gap-2.5 rounded-full border border-white/10 bg-white/5 py-1.5 pl-1.5 pr-3.5 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.40)] disabled:cursor-default"
              >
                <ProfileAvatar url={avatarUrl} className="size-9 shrink-0 sm:size-11" />
                <span className="whitespace-nowrap text-sm font-medium leading-none text-foreground sm:text-base">
                  {displayName || <span aria-hidden="true" className="block h-3 w-16 rounded bg-white/10" />}
                </span>
              </button>
              <LogoutButton />
            </>
          )}
        </div>
      </header>

      {inboxOpen && <FriendList onClose={() => setInboxOpen(false)} />}
      {profileOpen && viewer && (
        <ProfileEditor
          key={viewer.id}
          viewer={viewer}
          name={displayName}
          onSaveName={(value) => setLocalName({ viewerId: viewer.id, value })}
          onClose={() => setProfileFor(null)}
        />
      )}
    </>
  );
}
