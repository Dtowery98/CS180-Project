"use client";

import Image from "next/image";
import { type PointerEvent, type ReactNode, useEffect, useRef, useState } from "react";
import Lenis from "lenis";
import Logo from "@/components/logo";
import ConnectionGrid from "@/components/connections/view/ConnectionGrid";
import { acceptFriendRequest, removeFriend } from "@/app/friends/actions";
import { useInboxData, useViewerData } from "@/components/viewerData/viewerData";
import { contactsToCards } from "@/utils/contactCards";
import { matchesSearch, normalizeSearch } from "@/utils/search-highlight";
import type { FollowCardProps } from "./FollowCard";
import FollowGrid from "./FollowGrid";

const BANNER = "/discovery/cover.png";
const avatarOr = (url: string | null, i: number) => url ?? `/Circular-visual-0${(i % 6) + 1}.svg`;

// The inbox modal: your friends, incoming friend requests and each friend's contacts,
// shown over a dimmed black backdrop so the modal stays in focus.
export default function FriendList({ onClose }: { onClose: () => void }) {
  const { viewer, loadInbox, invalidateInbox } = useViewerData();
  const { inbox, inboxError } = useInboxData();
  const viewerId = viewer?.id;
  const [tab, setTab] = useState<"friends" | "requests">("friends");
  const [openFriendId, setOpenFriendId] = useState<string | null>(null);
  const openFriend = inbox?.friends.find((friend) => friend.id === openFriendId);

  useEffect(() => {
    if (viewerId) loadInbox();
  }, [loadInbox, viewerId]);

  function refresh() {
    invalidateInbox();
    loadInbox();
  }

  // Keep the page behind the modal from scrolling while it's open
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  // Esc closes the contact popup first, then the modal
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (openFriend) setOpenFriendId(null);
      else onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openFriend, onClose]);

  async function accept(senderId: string) {
    const result = await acceptFriendRequest(senderId);
    if (result.error) {
      alert(result.error);
      return;
    }
    refresh();
  }

  async function decline(senderId: string) {
    const result = await removeFriend(senderId);
    if (result.error) {
      alert(result.error);
      return;
    }
    refresh();
  }

  const friendCards: FollowCardProps[] = (inbox?.friends ?? []).map((friend, i) => ({
    id: friend.id,
    name: friend.full_name,
    avatar: avatarOr(friend.avatar_url, i),
    banner: friend.banner_url ?? BANNER,
    courses: [],
    onOpen: () => setOpenFriendId(friend.id),
    actions: [{ label: "Contact info", onClick: () => setOpenFriendId(friend.id) }],
  }));

  const requestCards: FollowCardProps[] = (inbox?.requests ?? []).map((request, i) => ({
    id: request.sender_id,
    name: request.full_name,
    avatar: avatarOr(request.avatar_url, i),
    banner: BANNER,
    courses: [],
    actions: [
      { label: "Accept", onClick: () => accept(request.sender_id) },
      { label: "Decline", variant: "secondary", onClick: () => decline(request.sender_id) },
    ],
  }));

  const contactCards = contactsToCards(openFriend?.contacts ?? null);
  let status: ReactNode;
  if (!inbox) {
    if (inboxError) {
      status = <div role="alert">{inboxError} <button type="button" className="underline" onClick={() => loadInbox()}>Retry</button></div>;
    } else {
      status = <p role="status">{viewer === null ? "Sign in to view your circle." : "Loading your circle…"}</p>;
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="panel-scrollbar mx-auto max-h-[calc(100dvh-48px)] w-full max-w-[876px] overflow-y-auto overscroll-y-contain rounded-[48px]"
      >
        <FollowListPanel
          title={viewer?.name ? `${viewer.name}'s circle` : "Your circle"}
          tabs={[
            { id: "friends", label: inbox ? `${inbox.friends.length} Friends` : "Friends" },
            { id: "requests", label: inbox ? `${inbox.requests.length} Requests` : "Requests" },
          ]}
          activeTab={tab}
          onTabChange={(id) => setTab(id as "friends" | "requests")}
          onClose={onClose}
          cards={tab === "friends" ? friendCards : requestCards}
          status={status}
        />
      </div>

      {/* A friend's contact info, shown on top of the modal */}
      {openFriend && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4"
          onClick={(e) => {
            e.stopPropagation();
            setOpenFriendId(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="max-h-[90dvh] w-full max-w-[820px] overflow-y-auto rounded-[32px] bg-background p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-2xl font-semibold text-[#fafafa]">{openFriend.full_name}</h2>
              <button
                type="button"
                onClick={() => setOpenFriendId(null)}
                className="rounded-full border border-control-border bg-control-dark px-4 py-2 text-[#fafafa]"
              >
                Close
              </button>
            </div>
            {contactCards.length > 0 ? (
              <ConnectionGrid cards={contactCards} />
            ) : (
              <p className="text-[#a8adb5]">{openFriend.full_name} hasn&apos;t added any contact info yet.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

type FollowTab = { id: string; label: string };

type FollowListProps = {
  cards: readonly FollowCardProps[];
  title?: string;
  tabs?: readonly FollowTab[];
  activeTab?: string;
  onTabChange?: (id: string) => void;
  onClose?: () => void;
  status?: ReactNode;
};

// The panel itself (title, tabs, search, card grid). FriendList wraps it as a modal;
// exported on its own for the static /follow-list-preview page.
export function FollowListPanel({
  cards,
  title = "@joe circle",
  tabs = [{ id: "friends", label: "27 Friends" }, { id: "following", label: "16 Following" }],
  activeTab = "friends",
  onTabChange,
  onClose,
  status,
}: FollowListProps) {
  const [search, setSearch] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollAnimation = useRef<Lenis | null>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const topFadeRef = useRef<HTMLDivElement>(null);
  const dragY = useRef(0);
  const query = normalizeSearch(search);
  const matches = cards.filter(({ name, courses }) =>
    matchesSearch(name, query) || courses.some((course) => matchesSearch(course, query)),
  );

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const scroll = new Lenis({
      wrapper: el,
      content: el.firstElementChild ?? el,
      autoRaf: true,
      respectReducedMotion: true,
    });
    scrollAnimation.current = scroll;
    return () => {
      scrollAnimation.current = null;
      scroll.destroy();
    };
  }, []);

  function updateScrollEffects() {
    const el = scrollRef.current;
    const thumb = thumbRef.current;
    if (!el || !thumb) return;
    const distance = el.scrollHeight - el.clientHeight;
    const travel = (thumb.parentElement?.clientHeight ?? 0) - thumb.offsetHeight;
    thumb.style.top = distance > 0 ? `${travel * el.scrollTop / distance}px` : "0px";
    const topFade = topFadeRef.current;
    if (topFade) topFade.style.opacity = String(Math.min(1, Math.max(0, el.scrollTop / topFade.offsetHeight)));
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragY.current = event.clientY;
  }

  function dragScrollbar(event: PointerEvent<HTMLDivElement>) {
    const el = scrollRef.current;
    const thumb = event.currentTarget;
    if (!el || !thumb.hasPointerCapture(event.pointerId)) return;
    // Pointer coordinates and the track must both include the panel's zoom.
    const travel = (thumb.parentElement?.getBoundingClientRect().height ?? 0) - thumb.getBoundingClientRect().height;
    if (travel <= 0) return;
    const top = el.scrollTop + (event.clientY - dragY.current) * (el.scrollHeight - el.clientHeight) / travel;
    dragY.current = event.clientY;
    if (scrollAnimation.current) scrollAnimation.current.scrollTo(top, { immediate: true });
    else el.scrollTop = top;
  }

  return (
    <div className="flex w-full overflow-x-auto">
      <section
        aria-labelledby="follow-list-title"
        className="relative mx-auto flex h-[974px] w-[876px] shrink-0 flex-col overflow-hidden rounded-[48px] bg-background pt-[39px] font-sans text-[#fafafa] [--follow-list-fade:84px]"
        style={{ zoom: "min(1, (100dvw - 32px) / 876px, (100dvh - 48px) / 974px)" }}
      >
        <Logo
          variant="watermark"
          className="pointer-events-none absolute -top-[91px] -left-[74px] h-[344px] w-[312px] rotate-180"
          decorative
        />

        <header className="relative shrink-0 text-center">
          <h1 id="follow-list-title" className="grid h-[57px] -translate-x-[13px] place-items-center text-[48px] leading-none font-semibold">{title}</h1>
          <button type="button" disabled={!onClose} onClick={onClose} aria-label="Close" className="absolute top-[2px] right-[50px] grid size-[55px] place-items-center rounded-full border border-control-border bg-control-dark">
            <Image src="/follow-list/close.svg" alt="" width={23} height={23} unoptimized />
          </button>
                    <div className="mt-6 flex justify-center gap-[69px] pl-5 text-[17px] font-semibold">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange?.(tab.id)}
                disabled={!onTabChange}
                className={`h-[53px] min-w-[176px] rounded-full px-6 ${
                  tab.id === activeTab
                    ? "bg-[#fafafa] text-[#121213]"
                    : "border border-[#38383b] bg-[#1c1c1d]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          
            
          
        </header>

        <label className="relative mt-7 ml-[52px] flex h-[59px] w-[778px] shrink-0 items-center gap-[13px] rounded-[17px] border border-field-border bg-field px-[18px] focus-within:border-[var(--dropdown-border)]">
          <Image src="/follow-list/search.svg" alt="" width={22} height={22} unoptimized />
          <input type="search" aria-label="Search by name or class" placeholder="Search" value={search} onChange={(event) => setSearch(event.target.value)} className="h-full min-w-0 flex-1 outline-none placeholder:text-white placeholder:opacity-100" />
        </label>

        <div
          ref={scrollRef}
          role="region"
          aria-label="People"
          tabIndex={0}
          onScroll={updateScrollEffects}
          className="scrollbar-hide absolute top-[260px] right-[24px] bottom-0 left-0 overflow-x-hidden overflow-y-auto overscroll-y-contain pt-7 pb-[var(--follow-list-fade)] pl-[53px]"
        >
          {status ?? <FollowGrid cards={matches} query={query} />}
        </div>
        <div ref={topFadeRef} aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[260px] h-7 bg-linear-to-b from-background to-transparent opacity-0" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[var(--follow-list-fade)] bg-linear-to-b from-transparent to-background" />
        <div aria-hidden="true" hidden={matches.length <= 6} className="pointer-events-none absolute top-[288px] right-[18px] bottom-6 w-4">
          <div
            ref={thumbRef}
            onPointerDown={startDrag}
            onPointerMove={dragScrollbar}
            className="group pointer-events-auto absolute top-0 flex h-[107px] w-full cursor-grab touch-none justify-center select-none active:cursor-grabbing"
          >
            <div className="w-1.5 rounded-full bg-[#3d3b40] group-hover:bg-control-border" />
          </div>
        </div>
        {!status && <p role="status" className="sr-only">{matches.length} results</p>}
      </section>
    </div>
  );
}
