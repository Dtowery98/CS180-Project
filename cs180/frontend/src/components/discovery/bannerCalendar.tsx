"use client";

import { useEffect, useState, type ReactNode, type Ref } from "react";
import Image from "next/image";
import { AnimatePresence, motion, usePresence, useReducedMotion } from "motion/react";
import { UserRoundCheck } from "lucide-react";
import Calendar, { type CalendarEvent } from "@/components/ui/calendar";
import { ActionSwapCascadeText } from "@/components/ui/action-swap-cascade";
import type { FriendStatus } from "@/services/types";
import { DISCOVERY_AVATAR, DISCOVERY_BANNER, DISCOVERY_FADE_SECONDS } from "./useDiscoveryPanel";
import styles from "./bannerCalendar.module.css";

type BannerCalendarProps = {
    cardRef?: Ref<HTMLDivElement>;
    name: string | null;          // selected match's name (null = nobody yet)
    avatarUrl?: string | null;
    bannerUrl?: string | null;    // their banner 
    events: CalendarEvent[];      // their classes, ready for the calendar
    friendStatus?: FriendStatus;     // how you relate to this person
    loading?: boolean;
    busy?: boolean;
    onScheduleRetry?: () => void;
    hasSelection?: boolean;
    eventLayerKey: string | null;
    transitionScope?: string;
    onAdd?: () => void;              // clicked Add / Accept
    onClubsClick?: () => void;       // clicked Clubs (opens their clubs pop-up)
    editor?: {
        banner: ReactNode;
        avatar: ReactNode;
        details: ReactNode;
        calendar: ReactNode;
    };
};

function ImageLayer({ src, alt, fallback }: { src: string; alt: string; fallback: string }) {
    const [present, remove] = usePresence();
    const reduce = useReducedMotion();
    const [failed, setFailed] = useState(false);

    // Hold the outgoing image opaque until the incoming layer covers it.
    useEffect(() => {
        if (present || !remove) return;
        const timer = setTimeout(remove, reduce ? 0 : DISCOVERY_FADE_SECONDS * 1000);
        return () => clearTimeout(timer);
    }, [present, reduce, remove]);

    return (
        <motion.img
            src={failed ? fallback : src}
            onError={() => setFailed(true)}
            alt={alt}
            aria-hidden={!present || undefined}
            className="absolute inset-0 size-full bg-calendar-surface object-cover"
            style={{ zIndex: present ? 1 : 0 }}
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: reduce ? 0 : DISCOVERY_FADE_SECONDS }}
        />
    );
}

export default function BannerCalendar({ cardRef, name, avatarUrl, bannerUrl, events, eventLayerKey, transitionScope, friendStatus = "none", loading = false, busy = false, hasSelection = false, onAdd, onClubsClick, onScheduleRetry, editor }: BannerCalendarProps) {

    // What the Add button says and whether it can be clicked
    const addLabel =
        friendStatus === "friends" ? "Friends"
        : friendStatus === "requested" ? "Requested"
        : friendStatus === "incoming" ? "Accept"
        : "Add";
    const canClick = name !== null && onAdd !== undefined && (friendStatus === "none" || friendStatus === "incoming");
    return (
        <div ref={cardRef} className={`flex min-h-0 min-w-0 flex-col overflow-hidden rounded-3xl bg-calendar-surface lg:rounded-[calc(50*var(--frame-unit,0.9px))] ${editor ? "h-full" : ""}`}>
            <div className="relative h-[min(273px,45%)] shrink-0 overflow-hidden [container-type:size] lg:h-[calc(273*var(--frame-unit,0.9px))]">
                <div className="absolute inset-0 isolate">
                    <AnimatePresence key={transitionScope} initial={false}>
                        <ImageLayer key={bannerUrl ?? DISCOVERY_BANNER} src={bannerUrl ?? DISCOVERY_BANNER} fallback={DISCOVERY_BANNER} alt="" />
                    </AnimatePresence>
                    <div
                        className="absolute inset-0 z-10"
                        style={{ backgroundImage: "linear-gradient(90deg, #000c 0%, #000a 46.154%, #0005 76.923%, transparent 100%)" }}
                    />
                </div>
                {editor?.banner}
                <div className={`absolute left-[10px] top-[14%] isolate size-[55cqh] overflow-hidden rounded-full bg-white/10 ${editor ? "z-20 max-sm:size-[35cqh]" : ""}`}>
                    <AnimatePresence key={transitionScope} initial={false}>
                        {avatarUrl && <ImageLayer key={avatarUrl} src={avatarUrl} fallback={DISCOVERY_AVATAR} alt={name ?? ""} />}
                    </AnimatePresence>
                    {editor?.avatar}
                </div>
                {editor ? (
                    <div className="absolute bottom-[6%] left-[min(22px,8cqh)] right-3 z-20">{editor.details}</div>
                ) : (!loading || name) && (
                  <div className="absolute bottom-[6%] left-[min(22px,8cqh)]">
                    <button
                        type="button"
                        onClick={onAdd}
                        aria-label={addLabel}
                        disabled={!canClick}
                        className="flex h-[clamp(18px,17cqh,46px)] min-w-[clamp(52px,46cqh,126px)] items-center justify-center gap-1 whitespace-nowrap rounded-full border border-control-border bg-control-dark px-3 text-[clamp(10px,6.6cqh,18px)] font-medium text-[#fafafa] shadow-[0_3px_12px_#0005] disabled:cursor-default disabled:opacity-60"
                    >
                        {canClick && <Image src="/discovery/add.svg" alt="" width={24} height={24} className="size-[clamp(12px,9cqh,24px)]" />}
                        <ActionSwapCascadeText value={friendStatus}>{addLabel}</ActionSwapCascadeText>
                        {friendStatus === "friends" && (
                            <UserRoundCheck aria-hidden="true" className="size-[1em] shrink-0" />
                        )}
                    </button>
                    <div className="mt-0.5 flex items-center gap-2">
                        <p className="text-[clamp(14px,13.2cqh,36px)] font-semibold leading-none text-white">
                            {name ?? (hasSelection ? null : "No matches yet")}
                        </p>
                        <button
                            type="button"
                            onClick={onClubsClick}
                            disabled={name === null || !onClubsClick}
                            className="h-[clamp(26px,16cqh,44px)] w-[clamp(68px,43cqh,116px)] shrink-0 cursor-pointer rounded-full border border-control-border bg-control-dark text-[clamp(11px,6cqh,16px)] font-semibold text-[#fafafa] disabled:cursor-default disabled:opacity-60"
                        >
                            Clubs
                        </button>
                    </div>
                  </div>
                )}
            </div>
            <div className="relative min-h-0 flex-1 [color-scheme:dark]" role="region" aria-label="Schedule" aria-busy={busy}>
                <Calendar fillHeight hideScrollbar={Boolean(editor)} extraEvents={events} eventLayerKey={eventLayerKey} eventLayerScope={transitionScope} />
                {busy && (
                    <div key={transitionScope} className={styles.scheduleSkeleton} aria-hidden="true">
                        <span /><span /><span /><span />
                    </div>
                )}
                {onScheduleRetry && (
                    <div className="absolute inset-x-3 bottom-3 z-20 mx-auto flex w-fit items-center gap-3 rounded-xl border border-field-border bg-control-dark px-4 py-2 text-sm text-foreground">
                        <p role="alert">Couldn’t load the schedule.</p>
                        <button type="button" onClick={onScheduleRetry} className="cursor-pointer font-semibold underline">Retry</button>
                    </div>
                )}
                {editor?.calendar}
            </div>
        </div>
    );
}
