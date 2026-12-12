"use client";

import { memo, useState, type ReactNode, type Ref } from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "motion/react";
import { UserRoundCheck } from "lucide-react";
import Calendar, { type CalendarEvent } from "@/components/ui/calendar";
import { ActionSwapCascadeText } from "@/components/ui/action-swap-cascade";
import type { FriendStatus } from "@/services/types";
import { DISCOVERY_AVATAR, DISCOVERY_BANNER, DISCOVERY_FADE_SECONDS } from "./useDiscoveryPanel";
import styles from "./bannerCalendar.module.css";
import mobileStyles from "./mobileDiscovery.module.css";
import MobileSchedule from "./mobileSchedule";

type BannerCalendarProps = {
    mobile?: boolean;
    cardRef?: Ref<HTMLDivElement>;
    name: string | null;          // selected match's name (null = nobody yet)
    avatarUrl?: string | null;
    bannerUrl?: string | null;    // their banner 
    events: CalendarEvent[];      // their classes, ready for the calendar
    friendStatus?: FriendStatus;     // how you relate to this person
    busy?: boolean;
    onScheduleRetry?: () => void;
    eventLayerKey: string | null;
    transitionScope?: string;
    imageScope?: string;
    onAdd?: () => void;              // clicked Add / Accept
    warmClubs?: () => void;
    onClubsClick?: () => void;       // clicked Clubs (opens their clubs pop-up)
    editor?: {
        banner: ReactNode;
        avatar: ReactNode;
        details: ReactNode;
        calendar: ReactNode;
    };
};

const ScheduleCalendar = memo(Calendar);

function ImageLayer({ src, alt, fallback }: { src: string; alt: string; fallback: string }) {
    const reduce = useReducedMotion();
    const [shown, setShown] = useState<string | null>(null);
    const [failed, setFailed] = useState<string | null>(null);
    const target = failed === src ? fallback : src;

    // Keep the last fully painted image mounted while its replacement decodes.
    return (
        <>
            {shown && <DecodedImage key={shown} src={shown} alt={shown === target ? alt : ""} duration={0} />}
            {shown !== target && (
                <DecodedImage key={target} src={target} alt={alt}
                    duration={reduce || !shown ? 0 : DISCOVERY_FADE_SECONDS}
                    onReady={() => setShown(target)}
                    onError={() => setFailed(src)} />
            )}
        </>
    );
}

function DecodedImage({ src, alt, duration, onReady, onError }: {
    src: string; alt: string; duration: number; onReady?: () => void; onError?: () => void;
}) {
    const [ready, setReady] = useState(false);
    return (
        <motion.img
            src={src}
            alt={alt}
            onLoad={async ({ currentTarget }) => {
                try {
                    await currentTarget.decode?.();
                } catch {
                    if (!currentTarget.naturalWidth) return onError?.();
                }
                setReady(true);
            }}
            onError={onError}
            className="absolute inset-0 size-full bg-calendar-surface object-cover"
            initial={false}
            animate={{ opacity: ready ? 1 : 0 }}
            transition={{ duration }}
            onAnimationComplete={() => { if (ready) onReady?.(); }}
        />
    );
}

export default function BannerCalendar({ mobile, cardRef, name, avatarUrl, bannerUrl, events, eventLayerKey, transitionScope, imageScope = transitionScope, friendStatus = "none", busy = false, onAdd, warmClubs, onClubsClick, onScheduleRetry, editor }: BannerCalendarProps) {

    // What the Add button says and whether it can be clicked
    const addLabel =
        friendStatus === "friends" ? "Friends"
        : friendStatus === "requested" ? "Requested"
        : friendStatus === "incoming" ? "Accept"
        : "Add";
    const canClick = name !== null && onAdd !== undefined && (friendStatus === "none" || friendStatus === "incoming");
    return (
        <div ref={cardRef} className={mobile ? mobileStyles.card : `flex min-h-0 min-w-0 flex-col overflow-hidden rounded-3xl bg-calendar-surface md:rounded-[clamp(24px,calc(50*var(--frame-unit,0.9px)),56px)] ${editor ? "h-full" : ""}`}>
            <div className={mobile ? mobileStyles.cover : "relative h-[min(273px,45%)] shrink-0 overflow-hidden [container-type:size] md:h-[min(38%,calc(273*var(--frame-unit,0.9px)))]"}>
                <div className="absolute inset-0 isolate">
                    <ImageLayer key={imageScope} src={bannerUrl ?? DISCOVERY_BANNER} fallback={DISCOVERY_BANNER} alt="" />
                    <div
                        className="absolute inset-0 z-10"
                        style={{ backgroundImage: "linear-gradient(90deg, #000c 0%, #000a 46.154%, #0005 76.923%, transparent 100%)" }}
                    />
                </div>
                {editor?.banner}
                <div className={mobile ? mobileStyles.avatar : `absolute left-[10px] top-[14%] isolate size-[55cqh] overflow-hidden rounded-full bg-white/10 ${editor ? "z-20 max-sm:size-[35cqh]" : ""}`}>
                    {avatarUrl && <ImageLayer key={imageScope} src={avatarUrl} fallback={DISCOVERY_AVATAR} alt={name ?? ""} />}
                    {editor?.avatar}
                </div>
                {editor ? (
                    <div className="absolute bottom-[6%] left-[min(22px,8cqh)] right-3 z-20">{editor.details}</div>
                ) : name && (
                  <div className={mobile ? mobileStyles.details : "absolute bottom-[6%] left-[min(22px,8cqh)] right-3"}>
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
                        <p className="truncate text-[clamp(14px,13.2cqh,36px)] font-semibold leading-none text-white">
                            {name}
                        </p>
                        <button
                            type="button"
                            onPointerEnter={warmClubs}
                            onFocus={warmClubs}
                            onClick={onClubsClick}
                            disabled={name === null || !onClubsClick}
                            className="h-[clamp(26px,16cqh,44px)] w-[clamp(68px,43cqh,116px)] shrink-0 cursor-pointer rounded-full border border-control-border bg-control-dark text-[clamp(11px,6cqh,16px)] font-semibold text-[#fafafa] disabled:cursor-default disabled:opacity-60"
                        >
                            {mobile ? "View club" : "Clubs"}
                        </button>
                    </div>
                  </div>
                )}
            </div>
            <div className="relative min-h-0 flex-1 [color-scheme:dark]" role="region" aria-label="Schedule" aria-busy={busy}>
                {mobile ? <MobileSchedule events={events} /> :
                    <ScheduleCalendar fillHeight hideScrollbar={Boolean(editor)} extraEvents={events} eventLayerKey={eventLayerKey} eventLayerScope={transitionScope} />}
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
