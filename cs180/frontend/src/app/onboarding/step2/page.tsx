"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Button from "@/components/ui/button";
import Calendar from "@/components/ui/calendar";
import type { SectionResult } from "@/services/types";
import { sectionKey, sectionsToEvents } from "@/utils/schedule";
import { addSection, getMySections, removeSection } from "./actions";
import styles from "./schedule.module.css";

const assets = "/onboarding/schedule";

// Ant Design's portal reads the current time when its module loads.
const ClassSearch = dynamic(() => import("@/components/classSearch/classSearch"), { ssr: false });

export default function OnboardingPage() {
  const [sections, setSections] = useState<SectionResult[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getMySections()
      .then(setSections)
      .catch(() => setError("Couldn’t load your classes."))
      .finally(() => setBusy(false));
  }, []);

  async function updateSections(items: SectionResult[], removing = false) {
    if (busy) return false;
    setBusy(true);
    setError("");
    try {
      for (const section of items) {
        const key = sectionKey(section);
        if (!removing && sections.some((item) => sectionKey(item) === key)) continue;
        const action = removing ? removeSection : addSection;
        const result = await action(section.term_code, section.crn);
        if (result.error) {
          setError(result.error);
          return false;
        }
        setSections((current) => removing
          ? current.filter((item) => sectionKey(item) !== key)
          : [...current, section]);
      }
      return true;
    } catch {
      setError("Couldn’t update your schedule.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  const events = sections.flatMap((section, index) =>
    sectionsToEvents([section], index).map((event) => ({
      ...event,
      title: section.course_code,
      onRemove: () => { void updateSections([section], true); },
    }))
  );

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerTitleRow}>
          <div className={styles.brand} aria-label="R’Space" role="img">
            <Image src={`${assets}/brand-mark.svg`} alt="" width={50} height={49} />
            <Image src={`${assets}/brand-symbol.svg`} alt="" width={30} height={33} />
          </div>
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
              <strong>Mark your free time</strong>
              <span className={styles.freeTimeBadge}>
                <Image src={`${assets}/free-time.svg`} alt="" width={15} height={15} />
                Free time
                <span className={styles.pointer} aria-hidden="true">
                  <Image src={`${assets}/pointer.svg`} alt="" width={18} height={18} />
                  <Image src={`${assets}/profile.png`} alt="" width={25} height={23} />
                </span>
              </span>
            </div>
            <p>Click any empty cell to mark it as free.</p>
          </div>
          <div className={styles.search}>
            <ClassSearch
              saved={sections}
              busy={busy}
              onAdd={updateSections}
              onRemove={async (sections) => { await updateSections(sections, true); }}
            />
            {error && <p className={styles.error} role="alert">{error}</p>}
          </div>
        </div>
      </header>
      <Calendar extraEvents={events} scheduleMode />
      <footer className={styles.footer}>
        <Button text="Continue" href="/onboarding/step3" className={styles.continue} />
      </footer>
    </main>
  );
}
