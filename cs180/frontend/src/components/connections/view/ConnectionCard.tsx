import Image from "next/image";
import Button from "@/components/ui/button";

type ConnectionIcon = {
  src: string;
  width: number;
  height: number;
  top: number;
  offsetX?: number;
  doubleLayer?: boolean;
};

export type ConnectionCardProps = {
  platform: string;
  gradient: string;
  icon: ConnectionIcon;
  value: string;
} & ({ showButton: true; href: string } | { showButton: false; href?: never });

export default function ConnectionCard({
  platform,
  gradient,
  icon,
  value,
  showButton,
  href,
}: ConnectionCardProps) {
  return (
    <article className="relative h-[257px] min-w-0 overflow-hidden rounded-[24.583px] border-[1.117px] border-[#363639] bg-[#1b1b1c] text-center font-sans">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[174px]"
        style={{
          backgroundImage: `linear-gradient(180deg, transparent 43%, rgb(27 27 28 / 61%) 72%, #1b1b1c), ${gradient}`,
        }}
      />

      <div
        className="pointer-events-none absolute -translate-x-1/2"
        style={{
          top: icon.top,
          left: `calc(50% + ${icon.offsetX ?? 0}px)`,
          width: icon.width,
          height: icon.height,
        }}
      >
        <Image src={icon.src} alt="" fill unoptimized className="object-cover" />
        {icon.doubleLayer && (
          <Image src={icon.src} alt="" fill unoptimized className="object-cover" />
        )}
      </div>

      <h2
        className={`absolute inset-x-3 grid h-[28px] place-items-center text-[19px] leading-normal font-semibold text-[#fafafa] ${showButton ? "top-[145px]" : "top-[153px]"}`}
      >
        {platform}
      </h2>
      <p
        className={`absolute inset-x-3 flex items-center justify-center text-[#a8adb5] ${showButton ? "top-[172px] h-[23px] text-[13px]" : "top-[188px] h-[30px] text-[16px]"}`}
      >
        <span className="min-w-0 truncate">{value}</span>
      </p>
      {showButton && (
        <Button
          href={href}
          text={<>Open<span className="sr-only"> {platform}</span></>}
          className="absolute top-[206px] left-1/2 h-[40px] w-[106px] -translate-x-1/2 rounded-full bg-[#fafafa] text-[13.4px] font-semibold text-[#131314] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        />
      )}
    </article>
  );
}
