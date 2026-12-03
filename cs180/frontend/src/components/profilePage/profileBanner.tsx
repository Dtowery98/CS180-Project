"use client";
// Banner + profile photo, styled like the discovery page's BannerCalendar
// (same cover image, left-side dark gradient, and Circular-visual fallback photo).
import { Pencil } from "lucide-react";
import EditOverlay from "./editOverlay";
import ProfileAvatar from "@/components/viewerData/profileAvatar";

type ProfileBannerProps = {
  banner: string | null | undefined;
  avatarUrl: string | null | undefined;
  name: string;
  editing: boolean;
  onBannerChange: (file: File) => void;
  onAvatarChange: (file: File) => void;
  onEditClick?: () => void;
};

const DEFAULT_BANNER = "/discovery/cover.png";
const DEFAULT_AVATAR = "/Circular-visual-03.svg";

export default function ProfileBanner({ banner, avatarUrl, name, editing, onBannerChange, onAvatarChange, onEditClick }: ProfileBannerProps) {
  return (
    <section className="relative h-56 w-full overflow-hidden rounded-3xl bg-calendar-surface sm:h-72">
      {banner !== undefined && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={banner ?? DEFAULT_BANNER} alt="" className="absolute inset-0 size-full object-cover" />
      )}
      {/* Same left-side fade the discovery banner uses, plus a light blur */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ backgroundImage: "linear-gradient(90deg, #000c 0%, #000a 30%, #0005 55%, transparent 80%)" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-[40%] backdrop-blur-[3px]"
        style={{
          maskImage: "linear-gradient(to right, black 0%, black 20%, rgb(0 0 0 / 0.5) 50%, transparent 100%)",
          WebkitMaskImage: "linear-gradient(to right, black 0%, black 20%, rgb(0 0 0 / 0.5) 50%, transparent 100%)",
        }}
      />

      {editing && <EditOverlay label="Change banner" onFileSelect={onBannerChange} rounded="rounded-3xl" />}

      {/* z-20 so the photo's pen sits above the banner's pen */}
      <div className="absolute left-6 top-1/2 z-20 size-36 -translate-y-1/2 sm:left-10 sm:size-44">
        <ProfileAvatar url={avatarUrl} fallback={DEFAULT_AVATAR} alt={name} className="size-full" />
        {editing && <EditOverlay label="Change profile photo" onFileSelect={onAvatarChange} rounded="rounded-full" />}
      </div>

      {!editing && onEditClick && (
        <button
          type="button"
          onClick={onEditClick}
          className="absolute bottom-4 right-4 z-20 flex items-center gap-2 rounded-full border border-control-border bg-control-dark px-4 py-2 text-sm font-medium text-[#fafafa] shadow-[0_3px_12px_#0005]"
        >
          <Pencil className="size-4" aria-hidden="true" /> Edit profile
        </button>
      )}
    </section>
  );
}
