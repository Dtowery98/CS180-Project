import { Blend } from "lucide-react";
import Image from "next/image";
import { highlightMatch } from "@/utils/search-highlight";

export type FollowCardProps = {
  id: string;
  name: string;
  avatar: string;
  banner: string;
  courses: readonly string[];
};

export default function FollowCard({ name, avatar, banner, courses, query }: FollowCardProps & { query: string }) {
  return (
    <article className="relative h-[257px] min-w-0 overflow-hidden rounded-[24.583px] border-[1.117px] border-[#363639] bg-[#1b1b1c] text-center">
      <div aria-hidden="true" className="pointer-events-none absolute -inset-x-px -top-px h-[163px]">
        <Image src={banner} alt="" fill unoptimized className="object-cover" />
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute -inset-x-px -top-px h-[175px] bg-[linear-gradient(180deg,rgb(13_13_15/0)_0%,rgb(13_13_15/0.1)_42%,rgb(27_27_28/0.74)_72%,#1b1b1c_100%)]" />
      <Image src={avatar} alt="" width={94} height={94} unoptimized className="absolute top-[21px] left-1/2 size-[94px] -translate-x-1/2 rounded-full object-cover" />
      <h2 className="absolute inset-x-3 top-[137px] truncate text-[19px] leading-[28px] font-normal">
        {highlightMatch(name, query)}
      </h2>
      {courses.length > 0 && (
        <p className="absolute inset-x-3 top-[161px] flex items-center justify-center gap-1.5 text-[14.5px] leading-[24px] text-[#a8adb5]">
          <Blend aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="truncate"><span className="sr-only">Shared classes </span>{courses.join(" · ")}</span>
        </p>
      )}
      <button type="button" disabled className="absolute bottom-[11px] left-1/2 h-[40px] w-[106px] -translate-x-1/2 rounded-full bg-[#fafafa] text-[13.4px] font-semibold text-[#131314]">Add friend</button>
    </article>
  );
}
