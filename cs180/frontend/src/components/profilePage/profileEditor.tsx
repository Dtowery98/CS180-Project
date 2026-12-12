"use client";

import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type RefObject } from "react";
import { Check, X } from "lucide-react";
import ClassSearch from "@/components/classSearch/lazyClassSearch";
import { useSavedSchedule } from "@/components/classSearch/useSavedSchedule";
import AddConnection from "@/components/connections/connectionsModal";
import BannerCalendar from "@/components/discovery/bannerCalendar";
import PictureUpload from "@/components/pictureUpload/pictureUpload";
import { usePictureUploads } from "@/components/pictureUpload/usePictureUploads";
import ClassSchedule from "@/components/classSearch/classSchedule";
import type { Viewer } from "@/components/viewerData/viewerData";
import { sectionsToEvents } from "@/utils/schedule";
import EditOverlay from "./editOverlay";
import EditProfileClubs from "./editProfileClubs";
import ProfileInfo from "./profileInfo";

type Panel = "profile" | "clubs" | "classes" | "connections";

type ProfileEditorProps = {
  viewer: Viewer;
  name: string;
  discoveryCardRef?: RefObject<HTMLDivElement | null>;
  onSaveName?: (name: string) => void;
  initialPanel?: "profile" | "classes";
  onClose: () => void;
};

const titles: Record<Panel, string> = {
  profile: "Edit profile",
  clubs: "Add clubs",
  classes: "Edit your classes",
  connections: "Connections",
};

const action = "inline-flex min-h-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-control-border bg-control-dark px-3 text-sm font-semibold text-foreground disabled:opacity-50";

export default function ProfileEditor({ viewer, name, discoveryCardRef, onSaveName, initialPanel = "profile", onClose }: ProfileEditorProps) {
  const [panel, setPanel] = useState<Panel>(initialPanel);
  const [draftName, setDraftName] = useState(name);
  const [panelSaving, setPanelSaving] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const activePanel = useRef<HTMLDivElement>(null);
  const panelTrigger = useRef<HTMLButtonElement>(null);
  const pictures = usePictureUploads();
  const schedule = useSavedSchedule();
  const events = sectionsToEvents(schedule.savedSections ?? []);
  const saving = pictures.saving || schedule.saving || panelSaving;
  const editingClasses = panel === "classes";
  const dialogLayout = editingClasses
    ? "inset-0 m-0 h-dvh w-full max-w-none overflow-y-auto overscroll-contain bg-background panel-scrollbar"
    : `max-w-[calc(100%-2rem)] overflow-visible bg-transparent ${panel === "profile" ? "inset-x-0 bottom-0 top-auto mx-auto my-0 w-[var(--profile-card-width,700px)]" : "inset-0 m-auto w-[876px]"}`;

  useLayoutEffect(() => {
    const source = discoveryCardRef?.current;
    const modal = dialog.current;
    if (!source || !modal) return;

    const syncCardSize = () => {
      const { width, height } = source.getBoundingClientRect();
      if (!width || !height) return;
      modal.style.setProperty("--profile-card-width", `${width}px`);
      modal.style.setProperty("--profile-card-height", `${height}px`);
    };

    syncCardSize();
    const observer = new ResizeObserver(syncCardSize);
    observer.observe(source);
    return () => observer.disconnect();
  }, [discoveryCardRef]);

  useEffect(() => {
    const modal = dialog.current;
    if (!modal) return;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overflow = document.body.style.overflow;
    modal.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      modal.close();
      document.body.style.overflow = overflow;
      trigger?.focus();
    };
  }, []);

  useLayoutEffect(() => {
    if (panel === "profile") {
      panelTrigger.current?.focus();
      panelTrigger.current = null;
    } else {
      activePanel.current?.querySelector<HTMLElement>("button")?.focus();
    }
  }, [panel]);

  function openPanel(next: Panel, event: MouseEvent<HTMLButtonElement>) {
    panelTrigger.current = event.currentTarget;
    setPanel(next);
  }

  function dismiss() {
    if (saving) return;
    if (panel === initialPanel) onClose();
    else setPanel("profile");
  }

  return (
    <dialog
      ref={dialog}
      aria-label={titles[panel]}
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) dismiss();
      }}
      className={`fixed max-h-none text-foreground backdrop:bg-black/70 ${dialogLayout}`}
    >
      <div
        ref={activePanel}
        className={panel === "clubs" || panel === "connections" ? "panel-scrollbar max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-y-contain rounded-3xl bg-background sm:rounded-[36px]" : editingClasses ? "max-md:flex max-md:h-full max-md:flex-col" : undefined}
      >
        {(panel === "clubs" || panel === "classes") && (
          <header className={`flex items-center justify-between gap-3 px-4 pb-3 pt-4 ${editingClasses ? "sm:px-10 sm:pt-6" : "sm:px-6 sm:pt-5"}`}>
            <h2 className="text-xl font-semibold sm:text-2xl">{titles[panel]}</h2>
            <button type="button" onClick={dismiss} disabled={saving} className={action}>
              {panel === initialPanel ? "Done" : "Back to profile"}
            </button>
          </header>
        )}
        <div hidden={panel !== "profile"} className={panel === "profile" ? "flex max-h-[calc(100dvh-2rem)] flex-col" : undefined}>
          <div className="relative h-[var(--profile-card-height,80dvh)] min-h-0 shrink">
            <button
              type="button"
              aria-label="Close"
              onClick={dismiss}
              disabled={saving}
              className="absolute right-3 top-3 z-30 grid size-10 cursor-pointer place-items-center rounded-full bg-black/70 text-white hover:bg-black/90 focus-visible:outline-2 disabled:opacity-50 sm:right-4"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
            <BannerCalendar
              name={name}
              avatarUrl={viewer.avatarUrl ?? "/Circular-visual-01.svg"}
              bannerUrl={viewer.bannerUrl}
              events={events}
              eventLayerKey={viewer.id}
              transitionScope={viewer.id}
              busy={!schedule.savedSections && !schedule.loadError}
              editor={{
                banner: <PictureUpload kind="banner" overImage disabled={pictures.saving} onApply={pictures.setBanner} />,
                avatar: <PictureUpload kind="photo" overImage disabled={pictures.saving} onApply={pictures.setPhoto} />,
                details: (
                  <div className="flex flex-wrap items-center gap-2">
                    <form
                      className="flex min-w-0 max-w-[min(100%,280px)] items-center gap-2"
                      onSubmit={(event) => {
                        event.preventDefault();
                        const next = draftName.trim() || name;
                        setDraftName(next);
                        onSaveName?.(next);
                      }}
                    >
                      <ProfileInfo name={draftName} editing compact onChange={({ name }) => setDraftName(name)} />
                      <button type="submit" aria-label="Save name" title="Save name" className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border border-control-border bg-control-dark text-foreground hover:bg-field focus-visible:outline-2">
                        <Check className="size-5" aria-hidden="true" />
                      </button>
                    </form>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={(event) => openPanel("clubs", event)} className={action}>Add clubs</button>
                      <button type="button" onClick={(event) => openPanel("connections", event)} className={action}>Add connection</button>
                    </div>
                  </div>
                ),
                calendar: (
                  <EditOverlay label="Edit your classes" onClick={(event) => openPanel("classes", event)} />
                ),
              }}
            />
          </div>
          {pictures.pending && (
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-3 pt-3">
              {pictures.error && <p role="alert" className="mr-auto text-sm text-red-400">{pictures.error}</p>}
              <button
                type="button"
                onClick={pictures.save}
                disabled={pictures.saving}
                className="min-h-10 cursor-pointer rounded-full bg-control-light px-5 font-semibold text-control-ink disabled:opacity-50"
              >
                {pictures.saving ? "Saving photos…" : "Save photos"}
              </button>
            </div>
          )}
        </div>
        {panel === "clubs" && (
          <section className="px-4 pb-4 sm:px-6 sm:pb-5">
            <EditProfileClubs onSaved={() => setPanel("profile")} onSavingChange={setPanelSaving} />
          </section>
        )}
        {editingClasses && (
          <section className="max-md:flex max-md:min-h-56 max-md:flex-1 max-md:flex-col">
            <div className="max-w-[532px] px-4 pb-4 sm:px-10">
              {schedule.savedSections ? (
                <ClassSearch
                  saved={schedule.savedSections}
                  busy={schedule.saving}
                  onAdd={schedule.addSections}
                  onRemove={schedule.removeSavedSection}
                />
              ) : schedule.loadError ? (
                <p role="alert">
                  Couldn&apos;t load your classes. <button type="button" className="cursor-pointer underline" onClick={schedule.retry}>Retry</button>
                </p>
              ) : <p role="status">Loading classes…</p>}
              {schedule.error && <p role="alert" className="text-sm text-red-400">{schedule.error}</p>}
            </div>
            <ClassSchedule events={events} />
          </section>
        )}
        {panel === "connections" && (
          <AddConnection onClose={dismiss} onSaved={() => setPanel("profile")} onSavingChange={setPanelSaving} />
        )}
      </div>
    </dialog>
  );
}
