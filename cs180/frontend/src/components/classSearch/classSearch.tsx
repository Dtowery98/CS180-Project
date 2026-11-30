"use client";

import { ConfigProvider, TreeSelect, theme } from "antd";
import type { TreeSelectProps } from "antd";
import { useEffect, useState } from "react";
import { searchSections } from "@/app/onboarding/step2/actions";
import type { SectionResult } from "@/services/types";
import styles from "@/app/onboarding/step2/schedule.module.css";

const { SHOW_PARENT } = TreeSelect;

export const sectionKey = (section: SectionResult) => `${section.term_code}-${section.crn}`;

function sectionType(section: SectionResult) {
  const type = section.class_type?.trim();
  switch (type?.toLowerCase()) {
    case "lec":
    case "lecture":
      return "Lecture";
    case "dis":
    case "discussion":
      return "Discussion";
    case "lab":
    case "laboratory":
      return "Lab";
    default:
      return type || "Section";
  }
}

function linkedSections(lecture: SectionResult, sections: SectionResult[]) {
  const course = sections.filter((section) =>
    section.term_code === lecture.term_code &&
    section.course_code === lecture.course_code
  );
  const onlyLecture = course.filter((section) => sectionType(section) === "Lecture").length === 1;
  const lectureLink = lecture.link_identifier?.trim().toUpperCase();
  const lectureGroup = lectureLink?.match(/^L(\d+)$/)?.[1];
  return course.filter((section) => {
    const type = sectionType(section);
    if (type !== "Discussion" && type !== "Lab") return false;
    const sectionLink = section.link_identifier?.trim().toUpperCase();
    if (!lectureLink || !sectionLink) return onlyLecture;

    // The catalog uses an activity prefix and a shared group number, e.g. L1, D1, B1.
    const sectionGroup = sectionLink.match(type === "Discussion" ? /^D(\d+)$/ : /^B(\d+)$/)?.[1];
    return lectureLink === sectionLink || (lectureGroup !== undefined && lectureGroup === sectionGroup);
  });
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
  onRemove: (sections: SectionResult[]) => Promise<void>;
};

export default function ClassSearch({ saved, busy, onAdd, onRemove }: ClassSearchProps) {
  const [query, setQuery] = useState("");
  const [searchResult, setSearchResult] = useState<{ query: string; sections: SectionResult[]; error?: boolean } | null>(null);
  const [pending, setPending] = useState<SectionResult[]>([]);
  const [expanded, setExpanded] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const searchTerm = query.trim();

  useEffect(() => {
    if (!searchTerm) return;

    let current = true;
    const timeout = window.setTimeout(async () => {
      try {
        const sections = await searchSections(searchTerm);
        if (current) {
          setSearchResult({ query: searchTerm, sections });
          setExpanded(sections.filter((section) => sectionType(section) === "Lecture").map(sectionKey));
        }
      } catch {
        if (current) {
          setSearchResult({ query: searchTerm, sections: [], error: true });
        }
      }
    }, 200);
    return () => {
      current = false;
      window.clearTimeout(timeout);
    };
  }, [searchTerm]);

  const result = searchResult?.query === searchTerm ? searchResult : null;
  const results = result?.sections ?? [];
  const sections = [...new Map([...saved, ...results].map((section) => [sectionKey(section), section])).values()];
  const lectures = sections.filter((section) => sectionType(section) === "Lecture");
  const groups = new Map(lectures.map((lecture) => [sectionKey(lecture), linkedSections(lecture, sections)]));
  const chosen = pending.slice(1);
  const requiredTypes = new Set(groups.get(pending[0] ? sectionKey(pending[0]) : "")?.map(sectionType));
  chosen.forEach((section) => requiredTypes.delete(sectionType(section)));
  const nextRequired = [...requiredTypes].map((type) => type.toLowerCase()).join(" and ");

  function row(section: SectionResult, nested = false) {
    const type = sectionType(section);
    return (
      <span className={styles.resultRow}>
        <span>{nested ? `${type} ${section.section}` : `${section.course_code} · ${type} ${section.section}`}</span>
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
        key,
        value: key,
        title: row(section),
        label: section.course_code,
        children: children.length ? [
          ...(isPending && nextRequired ? [{
            key: `${key}-instruction`,
            value: `${key}-instruction`,
            title: <span className={styles.searchHint}>Choose a {nextRequired} for {section.course_code} to continue adding.</span>,
            selectable: false,
            checkable: false,
          }] : []),
          ...children.map((child) => ({
            key: `${key}/${sectionKey(child)}`,
            value: `${key}/${sectionKey(child)}`,
            title: row(child, true),
            label: `${child.course_code} · ${sectionType(child)} ${child.section}`,
          })),
        ] : undefined,
      };
    });

  const onChange: NonNullable<TreeSelectProps<string[]>["onChange"]> = async (_, _labels, change) => {
    if (busy) return;
    const [key, childKey] = String(change.triggerValue).split("/");
    const section = sections.find((item) => sectionKey(item) === key);
    if (!section) return;
    const children = groups.get(key) ?? [];
    const child = children.find((item) => sectionKey(item) === childKey);
    const isPending = pending[0] && sectionKey(pending[0]) === key;

    if (!change.checked) {
      if (isPending) setPending(child ? pending.filter((item) => item !== child) : []);
      const keys = new Set((child ? [child] : [section, ...children]).map(sectionKey));
      const toRemove = saved.filter((item) => keys.has(sectionKey(item)));
      if (toRemove.length) await onRemove(toRemove);
      return;
    }

    if (!children.length) {
      await onAdd([section]);
      return;
    }

    setExpanded((keys) => keys.includes(key) ? keys : [...keys, key]);
    const existing = isPending ? chosen : [];
    const types = new Set(children.map(sectionType));
    const selected = [...types].flatMap((type) => {
      const options = children.filter((item) => sectionType(item) === type);
      const choice = (child && sectionType(child) === type ? child : undefined)
        ?? existing.find((item) => sectionType(item) === type)
        ?? options.find((item) => saved.some((savedSection) => sectionKey(savedSection) === sectionKey(item)))
        ?? (options.length === 1 ? options[0] : undefined);
      return choice ? [choice] : [];
    });
    const bundle = [section, ...selected];
    if (selected.length === types.size) {
      if (await onAdd(bundle)) setPending([]);
      else setPending(bundle);
    } else {
      setPending(bundle);
    }
  };

  const selectedValues = saved.map(sectionKey).filter((key) =>
    !groups.get(key)?.length &&
    ![...groups.values()].some((children) => children.some((child) => sectionKey(child) === key))
  );
  for (const [key, children] of groups) {
    for (const child of children) {
      if ([...saved, ...chosen].some((item) => sectionKey(item) === sectionKey(child))) {
        selectedValues.push(`${key}/${sectionKey(child)}`);
      }
    }
  }

  const tProps: TreeSelectProps<string[]> = {
    treeData,
    value: selectedValues,
    onChange,
    treeCheckable: true,
    showCheckedStrategy: SHOW_PARENT,
    placeholder: "Search classes",
    style: { width: "100%" },
  };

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
        {...tProps}
        aria-label="Search classes"
        className={styles.classSearch}
        classNames={{ popup: { root: styles.searchPopup } }}
        prefix={<span className={styles.searchIcon} aria-hidden="true" />}
        suffix={null}
        treeNodeLabelProp="label"
        maxTagCount="responsive"
        open={open && Boolean(searchTerm)}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setPending([]);
        }}
        showSearch={{
          searchValue: query,
          onSearch: (value) => {
            setQuery(value);
            setOpen(Boolean(value.trim()));
            if (!value.trim()) setPending([]);
          },
          filterTreeNode: false,
          autoClearSearchValue: false,
        }}
        treeExpandedKeys={expanded}
        onTreeExpand={(keys) => setExpanded(keys.map(String))}
        popupRender={(menu) => (
          <>
            <div className={styles.searchHead}><span>Class</span><span>Time</span></div>
            {menu}
          </>
        )}
        notFoundContent={!result ? "Searching…" : result.error ? "Couldn’t load classes" : "No classes found"}
        virtual={false}
      />
    </ConfigProvider>
  );
}
