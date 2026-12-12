"use client";
// The app's top bar, shared by every signed-in page:
//   Logo | SearchBar | inbox button + account menu
// Pages can swap the middle (`center`) or right side (`actions`), e.g. the profile page in edit mode.
// The inbox button opens the FriendList modal, which this component owns.
import { useRef, useState, useTransition, type ReactNode, type RefObject } from "react";
import { Menu } from "@base-ui/react/menu";
import Link from "next/link";
import { Inbox, LogOutIcon, UserIcon } from "lucide-react";
import { logout } from "@/app/login/actions";
import Logo from "@/components/logo";
import SearchBar from "@/components/ui/searchBar";
import dynamic from "next/dynamic";
import ProfileAvatar from "@/components/viewerData/profileAvatar";
import { useViewerData } from "@/components/viewerData/viewerData";

const loadInboxDialog = () => import("@/components/friendList/friendList");
const loadEditor = () => import("@/components/profilePage/profileEditor");
const FriendList = dynamic(loadInboxDialog);
const ProfileEditor = dynamic(loadEditor);

type NavBarProps = {
  name: string;
  avatarUrl: string | null | undefined;
  discoveryCardRef?: RefObject<HTMLDivElement | null>;
    compact?: boolean;
  onSearch?: (query: string) => void;
  onQueryChange?: (query: string) => void;
  center?: ReactNode; // replaces the search bar, or hides it when null
  actions?: ReactNode; // replaces the inbox and account menu
};

const menuItemClassName = "flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none data-highlighted:bg-white/10 data-disabled:cursor-default data-disabled:opacity-50 [&_svg]:size-4";

function AccountMenu({ name, avatarUrl, onEdit }: Pick<NavBarProps, "name" | "avatarUrl"> & { onEdit: () => void }) {
  const { viewer, clearViewer } = useViewerData();
  const [isLoggingOut, startTransition] = useTransition();
  const trigger = useRef<HTMLButtonElement>(null);
  const editRequested = useRef(false);

  function handleLogout() {
    clearViewer();
    startTransition(async () => {
      await logout();
    });
  }

  return (
    <Menu.Root onOpenChangeComplete={(open) => {
      if (open || !editRequested.current) return;
      editRequested.current = false;
      trigger.current?.focus();
      onEdit();
    }}>
      <Menu.Trigger
        ref={trigger}
        aria-label="Open account menu"
        onPointerEnter={() => { void loadEditor(); }}
        onFocus={() => { void loadEditor(); }}
        className="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-popup-open:bg-white/10"
      >
        <ProfileAvatar url={avatarUrl} className="size-9" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={6} className="z-50">
          <Menu.Popup
            className="w-56 rounded-lg border border-white/10 p-1 text-foreground shadow-lg outline-none"
            style={{ backgroundColor: "var(--dropdown, #242424)" }}
          >
            <Menu.Group>
              <Menu.GroupLabel className="flex flex-col gap-1 px-2 py-1.5 font-normal">
                <p className="wrap-break-word text-sm leading-none font-medium">{name || "My account"}</p>
                {viewer?.email && <p className="wrap-break-word text-xs leading-none text-label">{viewer.email}</p>}
              </Menu.GroupLabel>
              <Menu.Separator className="my-1 h-px bg-white/10" />
              <Menu.Item
                disabled={!viewer || isLoggingOut}
                closeOnClick
                onClick={() => { editRequested.current = true; }}
                className={menuItemClassName}
              >
                <UserIcon aria-hidden="true" />
                Edit profile
              </Menu.Item>
            </Menu.Group>
            <Menu.Separator className="my-1 h-px bg-white/10" />
            <Menu.Item disabled={isLoggingOut} onClick={handleLogout} className={`${menuItemClassName} text-red-400`}>
              <LogOutIcon aria-hidden="true" />
              Log out
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

export default function NavBar({ name, avatarUrl, discoveryCardRef, onSearch, onQueryChange, center, actions, compact }: NavBarProps) {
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
            variant={compact ? "compact" : "full"}
            className="w-20 sm:w-[112px] md:w-[clamp(80px,calc(140*var(--frame-unit,0.8px)),112px)]"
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
                onPointerEnter={() => { void loadInboxDialog(); }}
                onFocus={() => { void loadInboxDialog(); }}
                onClick={() => setInboxOpen(true)}
                aria-label="Inbox: friends and requests"
                title="Inbox: friends and requests"
                className="grid size-11 cursor-pointer place-items-center rounded-full border border-white/10 bg-white/5 text-[#fafafa]"
              >
                <Inbox className="size-5" aria-hidden="true" />
              </button>
              <AccountMenu name={displayName} avatarUrl={avatarUrl} onEdit={() => setProfileFor(viewer?.id ?? null)} />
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
          discoveryCardRef={discoveryCardRef}
          onSaveName={(value) => setLocalName({ viewerId: viewer.id, value })}
          onClose={() => setProfileFor(null)}
        />
      )}
    </>
  );
}
