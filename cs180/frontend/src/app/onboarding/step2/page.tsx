"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import NumberFlow from "@number-flow/react";
import Lenis from "lenis";
import { getMyProfile } from "@/app/matches/actions";
import Logo from "@/components/logo";
import Button from "@/components/ui/button";
import Calendar from "@/components/ui/calendar";
import type { SectionResult } from "@/services/types";
import { getFreeTimeSlots, sectionKey, sectionsToEvents } from "@/utils/schedule";
import { addSection, getMySections, removeSection } from "./actions";
import styles from "./schedule.module.css";

const assets = "/onboarding/schedule";

// Ant Design's portal reads the current time when its module loads.
const ClassSearch = dynamic(() => import("@/components/classSearch/classSearch"), { ssr: false });

export default function OnboardingPage() {
  const scrollRef = useRef<HTMLElement>(null);
  const [savedSections, setSections] = useState<SectionResult[] | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const sections = savedSections ?? [];

  useEffect(() => {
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

  useEffect(() => {
    getMySections()
      .then(setSections)
      .catch(() => setError("Couldn’t load your classes."))
      .finally(() => setBusy(false));

    getMyProfile()
      .then((profile) => setAvatarUrl(profile?.avatar_url ?? null))
      .catch(() => setAvatarUrl(null));
  }, []);

  async function addSections(items: SectionResult[]) {
    if (busy) return false;
    setBusy(true);
    setError("");
    try {
      for (const section of items) {
        const key = sectionKey(section);
        if (sections.some((item) => sectionKey(item) === key)) continue;
        const result = await addSection(section.term_code, section.crn);
        if (result.error) {
          setError(result.error);
          return false;
        }
        setSections((current) => [...(current ?? []), section]);
      }
      return true;
    } catch {
      setError("Couldn’t update your schedule.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function removeSavedSection(section: SectionResult) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await removeSection(section.term_code, section.crn);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      const removedCrns = new Set(result.removedCrns);
      setSections((current) => current?.filter((item) =>
        item.term_code !== section.term_code || !removedCrns.has(item.crn)
      ) ?? null);
    } catch {
      setError("Couldn’t update your schedule.");
    } finally {
      setBusy(false);
    }
  }

  const freeHours = savedSections ? getFreeTimeSlots(sections.flatMap((section) => section.meetings)).size : 0;
  const events = sections.flatMap((section, index) =>
    sectionsToEvents([section], index).map((event) => ({
      ...event,
      title: section.course_code,
      onRemove: () => { void removeSavedSection(section); },
    }))
  );

  return (
    <main ref={scrollRef} className={`${styles.page} panel-scrollbar`}>
      <div>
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
                  <Image
                    src={avatarUrl ?? "/Circular-visual-01.svg"}
                    alt=""
                    width={25}
                    height={25}
                    unoptimized
                    className={styles.avatar}
                  />
                </span>
              </span>
            </div>
            <p>Empty cells show others when you’re free.</p>
          </div>
          <div className={styles.search}>
            <ClassSearch
              saved={sections}
              busy={busy}
              onAdd={addSections}
              onRemove={removeSavedSection}
            />
            {error && <p className={styles.error} role="alert">{error}</p>}
          </div>
        </div>
      </header>
      <Calendar extraEvents={events} scheduleMode />
      <footer className={styles.footer}>
        <Button text="Continue" href="/onboarding/step3" className={styles.continue} />
      </footer>
      </div>
    </main>
  );
}
