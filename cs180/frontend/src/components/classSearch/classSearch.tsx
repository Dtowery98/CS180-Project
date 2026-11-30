"use client";

import { ConfigProvider, TreeSelect, theme } from "antd";
import type { TreeSelectProps } from "antd";
import { useEffect, useState } from "react";
import { searchSections } from "@/app/onboarding/step2/actions";
import type { SectionResult } from "@/services/types";
import styles from "@/app/onboarding/step2/schedule.module.css";

export const sectionKey = (section: SectionResult) => `${section.term_code}-${section.crn}`;

function linkedSections(lecture: SectionResult, sections: SectionResult[]) {
  if (!lecture.link_identifier || lecture.class_type !== "Lecture") return [];
  return sections.filter((section) =>
    section.class_type !== "Lecture" &&
    section.term_code === lecture.term_code &&
    section.course_code === lecture.course_code &&
    section.link_identifier === lecture.link_identifier
  );
}

function formatTime(section: SectionResult) {
  const time = section.meetings.find((meeting) => meeting.start_time)?.start_time;
  if (!time) return "TBA";
  const [hour, minute] = time.split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

type ClassSearchProps = {
  saved: SectionResult[];
  busy: boolean;
  onAdd: (sections: SectionResult[]) => Promise<boolean>;
  onRemove: (section: SectionResult) => Promise<void>;
};

export default function ClassSearch({ saved, busy, onAdd, onRemove }: ClassSearchProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SectionResult[]>([]);
  const [searchError, setSearchError] = useState(false);
  const [pending, setPending] = useState<SectionResult[]>([]);
  const [expanded, setExpanded] = useState<string[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let current = true;
    const timeout = window.setTimeout(async () => {
      try {
        const sections = await searchSections(query);
        if (current) {
          setResults(sections);
          setSearchError(false);
        }
      } catch {
        if (current) {
          setResults([]);
          setSearchError(true);
        }
      }
    }, query ? 200 : 0);
    return () => {
      current = false;
      window.clearTimeout(timeout);
    };
  }, [query]);

  const sections = [...new Map([...saved, ...results].map((section) => [sectionKey(section), section])).values()];
  const lectures = sections.filter((section) => section.class_type === "Lecture");
  const groups = new Map(lectures.map((lecture) => [sectionKey(lecture), linkedSections(lecture, sections)]));
  const chosen = pending.slice(1);
  const requiredTypes = new Set(groups.get(pending[0] ? sectionKey(pending[0]) : "")?.map((section) => section.class_type));
  chosen.forEach((section) => requiredTypes.delete(section.class_type));
  const nextRequired = [...requiredTypes].map((type) => type?.toLowerCase()).filter(Boolean).join(" or ");

  function row(section: SectionResult, nested = false) {
    return (
      <span className={styles.resultRow}>
        <span>{nested ? section.class_type : `${section.course_code} · ${section.class_type ?? "Section"}`}</span>
        <span>{formatTime(section)}</span>
      </span>
    );
  }

  const treeData: NonNullable<TreeSelectProps["treeData"]> = sections
    .filter((section) => ![...groups.values()].some((children) => children.includes(section)))
    .map((section) => {
      const key = sectionKey(section);
      const children = groups.get(key) ?? [];
      const isPending = pending[0] && sectionKey(pending[0]) === key;
      return {
        value: key,
        title: row(section),
        children: children.length ? [
          ...(isPending && nextRequired ? [{
            value: `${key}-instruction`,
            title: <span className={styles.searchHint}>Choose a {nextRequired} for {section.course_code} to continue adding.</span>,
            selectable: false,
          }] : []),
          ...children.map((child) => ({
            value: `${key}/${sectionKey(child)}`,
            title: row(child, true),
          })),
        ] : undefined,
      };
    });

  async function select(value: string) {
    if (busy) return;
    const [key, childKey] = value.split("/");
    const section = sections.find((item) => sectionKey(item) === key);
    if (!section) return;
    const children = groups.get(key) ?? [];
    if (!children.length) {
      await onAdd([section]);
      return;
    }
    setExpanded((keys) => keys.includes(key) ? keys : [...keys, key]);
    const existing = pending[0] && sectionKey(pending[0]) === key ? chosen : [];
    const child = children.find((item) => sectionKey(item) === childKey);
    const selected = child ? [...existing.filter((item) => item.class_type !== child.class_type), child] : existing;
    const bundle = [section, ...selected];
    if (children.every((item) => selected.some((selection) => selection.class_type === item.class_type))) {
      if (await onAdd(bundle)) setPending([]);
      else setPending(bundle);
    } else {
      setPending(bundle);
    }
  }

  const selectedValues = saved.map(sectionKey).filter((key) =>
    ![...groups.values()].some((children) => children.some((child) => sectionKey(child) === key))
  );
  for (const [key, children] of groups) {
    for (const child of children) {
      if ([...saved, ...chosen].some((item) => sectionKey(item) === sectionKey(child))) {
        selectedValues.push(`${key}/${sectionKey(child)}`);
      }
    }
  }

  return (
    <ConfigProvider theme={{
      algorithm: theme.darkAlgorithm,
      token: {
        fontFamily: "var(--font-plus-jakarta-sans), sans-serif",
        colorBgElevated: "#121212",
        colorBgContainer: "#121212",
        colorText: "#faf9ff",
        colorTextPlaceholder: "#e7e2f3",
        colorBorder: "#514a62",
        borderRadius: 14,
        borderRadiusLG: 24,
        controlHeight: 52,
      },
    }}>
      <TreeSelect<string[]>
        aria-label="Search classes"
        className={styles.classSearch}
        classNames={{ popup: { root: styles.searchPopup } }}
        placeholder="Search classes"
        prefix={<span className={styles.searchIcon} aria-hidden="true" />}
        suffix={null}
        multiple
        treeLine
        treeExpandAction="click"
        maxTagCount={0}
        maxTagPlaceholder={() => null}
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setPending([]);
        }}
        showSearch={{ searchValue: query, onSearch: setQuery, filterTreeNode: false, autoClearSearchValue: false }}
        value={selectedValues}
        treeData={treeData}
        treeExpandedKeys={expanded}
        onTreeExpand={(keys) => setExpanded(keys.map(String))}
        onSelect={(_, node) => { void select(String(node.value)); }}
        onDeselect={(_, node) => {
          const key = String(node.value).split("/").at(-1);
          const section = saved.find((item) => sectionKey(item) === key);
          if (section && !busy) void onRemove(section);
          else setPending((items) => items.filter((item) => sectionKey(item) !== key));
        }}
        popupRender={(menu) => (
          <>
            <div className={styles.searchHead}><span>Class</span><span>Time</span></div>
            {menu}
          </>
        )}
        notFoundContent={searchError ? "Couldn’t load classes" : "No classes found"}
        virtual={false}
      />
    </ConfigProvider>
  );
}
