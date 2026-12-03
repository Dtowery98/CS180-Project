import { UserRoundCheck } from "lucide-react";
import Calendar, { type CalendarEvent } from "@/components/ui/calendar";
import { ActionSwapCascadeText } from "@/components/ui/action-swap-cascade";
import type { FriendStatus } from "@/services/types";
import ProfileAvatar from "@/components/viewerData/profileAvatar";

type BannerCalendarProps = {
    name: string | null;          // selected match's name (null = nobody yet)
    avatarUrl?: string | null;
    bannerUrl?: string | null;    // their banner 
    events: CalendarEvent[];      // their classes, ready for the calendar
    friendStatus?: FriendStatus;     // how you relate to this person
    loading?: boolean;
    onAdd?: () => void;              // clicked Add / Accept
    onClubsClick?: () => void;       // clicked Clubs (opens their clubs pop-up)
};

export default function BannerCalendar({ name, avatarUrl, bannerUrl, events, friendStatus = "none", loading = false, onAdd, onClubsClick }: BannerCalendarProps) {

        // What the Add button says and whether it can be clicked
    const addLabel =
        friendStatus === "friends" ? "Friends"
        : friendStatus === "requested" ? "Requested"
        : friendStatus === "incoming" ? "Accept"
        : "Add";
    const canClick = name !== null && onAdd !== undefined && (friendStatus === "none" || friendStatus === "incoming");
    return (
        <div className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-3xl bg-calendar-surface lg:rounded-[calc(50*var(--frame-unit))]">
            <div className="relative h-[min(273px,45%)] shrink-0 overflow-hidden [container-type:size] lg:h-[calc(273*var(--frame-unit))]">
                <div className="absolute inset-0">
                                        <img src={bannerUrl ?? "/discovery/cover.png"} alt="" className="size-full object-cover" />
                    <div
                        className="absolute inset-0"
                        style={{ backgroundImage: "linear-gradient(90deg, #000c 0%, #000a 46.154%, #0005 76.923%, transparent 100%)" }}
                    />
                </div>
                <div className="absolute left-[10px] top-[14%] size-[55cqh]">
                    <ProfileAvatar url={avatarUrl} alt={name ?? ""} fallback="/Circular-visual-03.svg" className="size-full" />
                </div>
                <div className="absolute bottom-[6%] left-[min(22px,8cqh)]">
                                        <button
                        type="button"
                        onClick={onAdd}
                        aria-label={addLabel}
                        disabled={!canClick}
                        className="flex h-[clamp(18px,17cqh,46px)] min-w-[clamp(52px,46cqh,126px)] items-center justify-center gap-1 whitespace-nowrap rounded-full border border-control-border bg-control-dark px-3 text-[clamp(10px,6.6cqh,18px)] font-medium text-[#fafafa] shadow-[0_3px_12px_#0005] disabled:cursor-default disabled:opacity-60"
                    >
                        {canClick && <img src="/discovery/add.svg" alt="" className="size-[clamp(12px,9cqh,24px)]" />}
                        <ActionSwapCascadeText value={friendStatus}>{addLabel}</ActionSwapCascadeText>
                        {friendStatus === "friends" && (
                            <UserRoundCheck aria-hidden="true" className="size-[1em] shrink-0" />
                        )}
                    </button>
                    <div className="mt-0.5 flex items-center gap-2">
                                                <p className="text-[clamp(14px,13.2cqh,36px)] font-semibold leading-none text-white">
                            {name ?? (loading ? "Loading matches…" : "No matches yet")}
                        </p>
                        <button
                            type="button"
                            onClick={onClubsClick}
                            disabled={name === null}
                            className="h-[clamp(26px,16cqh,44px)] w-[clamp(68px,43cqh,116px)] shrink-0 cursor-pointer rounded-full border border-control-border bg-control-dark text-[clamp(11px,6cqh,16px)] font-semibold text-[#fafafa] disabled:cursor-default disabled:opacity-60"
                        >
                            Clubs
                        </button>
                    </div>
                </div>
            </div>
            <div className="min-h-0 flex-1 [color-scheme:dark]">
                <Calendar fillHeight extraEvents={events} />
            </div>
        </div>
    );
}
