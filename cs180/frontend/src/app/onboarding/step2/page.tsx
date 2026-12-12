"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import NumberFlow from "@number-flow/react";
import Lenis from "lenis";
import ProfileAvatar from "@/components/viewerData/profileAvatar";
import { useViewerData } from "@/components/viewerData/viewerData";
import Logo from "@/components/logo";
import Button from "@/components/ui/button";
import ClassSchedule from "@/components/classSearch/classSchedule";
import ClassSearch from "@/components/classSearch/lazyClassSearch";
import { useSavedSchedule } from "@/components/classSearch/useSavedSchedule";
import { getFreeTimeSlots, sectionsToEvents } from "@/utils/schedule";
import { loadClubCatalog } from "@/utils/catalog";
import styles from "./schedule.module.css";

const assets = "/onboarding/schedule";

export default function OnboardingPage() {
  const scrollRef = useRef<HTMLElement>(null);
  const { savedSections, saving, loadError, error, retry, addSections, removeSavedSection } = useSavedSchedule();
  const { viewer } = useViewerData();
  const sections = savedSections ?? [];

  useEffect(() => {
    void loadClubCatalog().catch(() => {});
    const wrapper = scrollRef.current;
    if (!wrapper) return;
    const scroll = new Lenis({
      wrapper,
      content: wrapper.firstElementChild ?? wrapper,
      autoRaf: true,
      respectReducedMotion: true,
      allowNestedScroll: true,
    });
    return () => scroll.destroy();
  }, []);

  const freeHours = savedSections ? getFreeTimeSlots(sections.flatMap((section) => section.meetings)).size / 60 : 0;
  const events = sections.flatMap((section, index) =>
    sectionsToEvents([section], index).map((event) => ({
      ...event,
      title: section.course_code,
      onRemove: () => { void removeSavedSection(section); },
    }))
  );

  return (
    <main ref={scrollRef} className={`${styles.page} panel-scrollbar`}>
      <div className="max-md:flex max-md:h-full max-md:flex-col">
      <header className={styles.header}>
        <div className={styles.headerTitleRow}>
          <Logo variant="schedule" className={styles.brand} />
          <h1>Add your schedule</h1>
          <ol className={styles.progress} aria-label="Step 2 of 5">
            {[1, 2, 3, 4, 5].map((step) => (
              <li key={step} aria-current={step === 2 ? "step" : undefined} />
            ))}
          </ol>
        </div>
        <div className={styles.headerControls}>
          <div className={styles.freeTimeGuide}>
            <div className={styles.freeTimeLabel}>
              <strong className={savedSections === null ? "invisible" : undefined}>
                <NumberFlow value={freeHours} className="tabular-nums" />
                {freeHours === 1 ? " free hour this week" : " free hours this week"}
              </strong>
              <span className={styles.freeTimeBadge}>
                <Image src={`${assets}/free-time.svg`} alt="" width={15} height={15} />
                Free time
                <span className={styles.pointer} aria-hidden="true">
                  <Image src={`${assets}/pointer.svg`} alt="" width={18} height={18} />
                  <ProfileAvatar url={viewer?.avatarUrl} className={`${styles.avatar} size-[25px]`} />
                </span>
              </span>
            </div>
            <p>Empty cells show others when you’re free.</p>
          </div>
          <div className={styles.search}>
            <ClassSearch
              saved={sections}
              busy={!savedSections || saving}
              useCatalog
              onAdd={addSections}
              onRemove={removeSavedSection}
            />
            {error && <p className={styles.error} role="alert">{error}</p>}
            {loadError && (
              <p className={styles.error} role="alert">
                Couldn&apos;t load your classes. <button type="button" className="cursor-pointer underline" onClick={retry}>Retry</button>
              </p>
            )}
          </div>
        </div>
      </header>
      <ClassSchedule events={events} />
      <footer className={styles.footer}>
        <Button text="Continue" href="/onboarding/step3" className={styles.continue} />
      </footer>
      </div>
    </main>
  );
}
