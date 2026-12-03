"use client";
import Image from "next/image";
import Logo from "@/components/logo";
import Button from "@/components/ui/button";
import { connectionFields, useConnectionsForm } from "./addConnection";

const artwork = "/connections";

type AddConnectionProps = {
  onSaved?: () => void;
  onClose?: () => void;
  onSavingChange?: (saving: boolean) => void;
};

export default function AddConnection({ onSaved, onClose, onSavingChange }: AddConnectionProps) {
  const { values, setField, save, saving, loading, error } = useConnectionsForm(onSaved, onSavingChange);
  return (   
    <div className="flex w-full overflow-x-auto">
      <section
        aria-label="Connections"
        className="relative mx-auto h-[842px] w-[876px] shrink-0 overflow-hidden rounded-[48px] bg-background font-sans"
        style={{ zoom: "min(1, (100dvw - 32px) / 876px, (100dvh - 48px) / 842px)" }}
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute left-[311px] top-[-104px] h-[240.74px] w-[311px]">
            <Image src={artwork + "/discord-edge.svg"} alt="" fill unoptimized />
          </div>
          <div className="absolute left-[-129px] top-[626px] h-[247.15px] w-[257px]">
            <Image src={artwork + "/snapchat-edge.svg"} alt="" fill unoptimized />
          </div>
          <div className="absolute left-[-135px] top-[145px] h-[215px] w-[286px]">
            <div className="absolute inset-0 opacity-30">
              <Image src={artwork + "/instagram.png"} alt="" fill unoptimized className="object-cover" />
              <Image src={artwork + "/instagram.png"} alt="" fill unoptimized className="object-cover" />
            </div>
            <div
              className="absolute inset-0"
              style={{
                backgroundImage:
                  "linear-gradient(90deg, transparent 0% 47%, color-mix(in srgb, var(--background) 55%, transparent) 72%, var(--background) 90% 100%)",
              }}
            />
          </div>
          <div className="absolute left-[732px] top-[559px] size-[273px] overflow-hidden">
            <div className="absolute left-[29.04px] top-0 h-[273px] w-[244.51px]">
              <Image src={artwork + "/phone-edge.svg"} alt="" fill unoptimized />
            </div>
          </div>
        </div>

        <header className="absolute inset-x-0 top-[37px] h-[57px]">
          <Logo
            variant="symbol"
            className="absolute left-[238px] top-[9px] h-[38.615px] w-[35.019px]"
            decorative
          />
          <h1 className="absolute left-[283px] text-[48px] leading-[57px] font-semibold text-[#fafafa]">
            Connections
          </h1>
          <button
            type="button"
            aria-label="Close connections"
            onClick={onClose}
            disabled={saving}
            className="absolute left-[766px] top-[6px] grid size-[55px] cursor-pointer place-items-center rounded-full border border-control-border bg-control-dark"          >
            <Image src={artwork + "/close.svg"} alt="" width={23} height={23} unoptimized />
          </button>
        </header>

        <div
          role="region"
          aria-label="Connection fields"
          tabIndex={0}
          className="panel-scrollbar absolute left-0 right-[24px] top-[164px] max-h-[502px] overflow-x-hidden overflow-y-auto overscroll-y-contain"
        >
          <div className="relative flex flex-col gap-[44px] pt-[10px] pb-[12px]">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
              <div className="absolute left-[125.29px] top-[67px] h-[46px] w-[59.42px]">
                <Image src={artwork + "/discord.svg"} alt="" fill unoptimized />
              </div>
              <div className="absolute left-[111px] top-[194.5px] h-[67px] w-[88px]">
                <Image src={artwork + "/instagram.png"} alt="" fill unoptimized className="object-cover" />
                <Image src={artwork + "/instagram.png"} alt="" fill unoptimized className="object-cover" />
              </div>
              <div className="absolute left-[136.5px] top-[342.5px] h-[47px] w-[42.1px]">
                <Image src={artwork + "/phone.svg"} alt="" fill unoptimized />
              </div>
              <div className="absolute left-[129.56px] top-[479.52px] h-[48.99px] w-[50.9px]">
                <Image src={artwork + "/snapchat.svg"} alt="" fill unoptimized />
              </div>
            </div>

            {connectionFields.map(({ id, label, placeholder, type }) => (
              
              <label
                key={id}
                className="relative ml-[204px] flex w-[520px] flex-col text-[20px] leading-[28px] font-medium text-[#9ca3af]"
              >
                <span>{label}</span>
                {id === "discord" && (
                  <span id="connection-discord-help" className="absolute left-0 top-[25px] text-[13px] leading-[18px]">
                    *Creating a link (only works on mobile)
                  </span>
                )}
                <input
                  type={type}
                  disabled={loading || saving}
                                    value={values[id]}
                  onChange={(e) => setField(id, e.target.value)}
                  aria-label={label}
                  aria-describedby={id === "discord" ? "connection-discord-help" : undefined}
                  placeholder={placeholder}
                  className="h-[56px] w-full rounded-[12px] border border-field-border bg-field pl-[21px] pr-[18px] text-[#fafafa] placeholder:text-[#9ca3af]"
                  style={{ marginTop: id === "discord" ? 24 : 10 }}
                />
              </label>
            ))}
          </div>
        </div>

                {error && (
          <p className="absolute inset-x-0 top-[690px] text-center text-[20px] text-red-500">{error}</p>
        )}
        <Button
          text={saving ? "Saving..." : "Save"}
          onClick={save}
          disabled={loading || saving}
          className="absolute left-[130px] top-[730px] grid h-[72px] w-[618px] place-items-center rounded-[36px] border border-[#d4d4d4] bg-[#f5f5f5] text-[28] leading-normal font-medium text-[#121212]"
        />
      </section>
    </div>
  );
}
