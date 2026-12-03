"use client";

import { ConfigProvider, TreeSelect, theme } from "antd";
import type { TreeSelectProps } from "antd";
import { useCallback, useEffect, useId, useMemo, useState } from "react";
import Lenis from "lenis";
import { searchSections } from "@/app/onboarding/step2/actions";
import type { SectionResult } from "@/services/types";
import { filterSectionCatalog, loadSectionCatalog } from "@/utils/catalog";
import { hasScheduleConflict, linkedSections, sectionKey, sectionType } from "@/utils/schedule";
import styles from "@/app/onboarding/step2/schedule.module.css";

const { SHOW_PARENT } = TreeSelect;

function formatTime(section: SectionResult) {
  const time = section.meetings.find((meeting) => meeting.start_time)?.start_time;
  if (!time) return "TBA";
  const [hour, minute] = time.split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

type ClassSearchProps = {
  saved: SectionResult[];
  busy: boolean;
  useCatalog?: boolean;
  onAdd: (sections: SectionResult[]) => Promise<boolean>;
  onRemove: (section: SectionResult) => Promise<void>;
};

export default function ClassSearch({ saved, busy, useCatalog = false, onAdd, onRemove }: ClassSearchProps) {
  const [query, setQuery] = useState("");
  const [searchResult, setSearchResult] = useState<{ query: string; sections: SectionResult[]; error?: boolean } | null>(null);
  const [pending, setPending] = useState<SectionResult[]>([]);
  const [expanded, setExpanded] = useState<{ query: string; keys: string[] }>();
  const [catalog, setCatalog] = useState<Awaited<ReturnType<typeof loadSectionCatalog>>>();
  const [open, setOpen] = useState(false);
  const [timeConflict, setTimeConflict] = useState(false);
  const conflictId = useId();
  const searchTerm = query.trim();

  useEffect(() => {
    if (!useCatalog) return;
    let current = true;
    loadSectionCatalog().then((rows) => {
      if (current) setCatalog(rows);
    }, () => { /* Server-side search stays available if the catalog fails. */ });
    return () => { current = false; };
  }, [useCatalog]);

  useEffect(() => {
    if (!searchTerm || catalog) return;

    let current = true;
    const timeout = window.setTimeout(async () => {
      try {
        const sections = await searchSections(searchTerm);
        if (current) {
          setSearchResult({ query: searchTerm, sections });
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
  }, [catalog, searchTerm]);

  const localResult = useMemo(() => catalog && searchTerm
    ? { sections: filterSectionCatalog(catalog, searchTerm), error: false }
    : null, [catalog, searchTerm]);
  const result = localResult ?? (searchResult?.query === searchTerm ? searchResult : null);
  const results = result?.sections ?? [];
  const expandedKeys = expanded?.query === searchTerm
    ? expanded.keys
    : results.filter((section) => sectionType(section) === "Lecture").map(sectionKey);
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

  const hasOptions = treeData.length > 0;
  const setMenuRef = useCallback((container: HTMLDivElement | null) => {
    if (!open || !hasOptions) return;
    const wrapper = container?.querySelector<HTMLElement>(".ant-select-tree-list-holder");
    if (!wrapper) return;
    wrapper.classList.add("panel-scrollbar", "overscroll-y-contain");
    const scroll = new Lenis({
      wrapper,
      content: wrapper.firstElementChild ?? wrapper,
      autoRaf: true,
      respectReducedMotion: true,
    });
    return () => scroll.destroy();
  }, [open, hasOptions]);

  const onChange: NonNullable<TreeSelectProps<string[]>["onChange"]> = async (_, _labels, change) => {
    if (busy) return;
    const [key, childKey] = String(change.triggerValue).split("/");
    const section = sections.find((item) => sectionKey(item) === key);
    if (!section) return;
    const children = groups.get(key) ?? [];
    const child = children.find((item) => sectionKey(item) === childKey);
    const isPending = pending[0] && sectionKey(pending[0]) === key;

    const savedSection = saved.find((item) => sectionKey(item) === sectionKey(child ?? section));

    // A saved lecture can be half-checked if only some of its child options are selected.
    if (!change.checked || (!childKey && savedSection)) {
      setTimeConflict(false);
      if (isPending) setPending(child ? pending.filter((item) => item !== child) : []);
      if (savedSection) await onRemove(savedSection);
      return;
    }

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
    if (hasScheduleConflict(saved, bundle)) {
      setTimeConflict(true);
      setOpen(false);
      return;
    }

    setTimeConflict(false);
    if (children.length && !expandedKeys.includes(key)) {
      setExpanded({ query: searchTerm, keys: [...expandedKeys, key] });
    }
    if (selected.length === types.size) {
      if (await onAdd(bundle)) {
        setPending([]);
        setQuery("");
      } else if (children.length) {
        setPending(bundle);
      }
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
        colorBgContainer: "#222222",
        colorText: "#faf9ff",
        colorTextPlaceholder: "#ffffff",
        colorBorder: "#282828",
        borderRadius: 14,
        borderRadiusLG: 24,
        controlHeight: 52,
      },
    }}>
      <TreeSelect<string[]>
        {...tProps}
        getPopupContainer={(trigger) => trigger.closest("dialog") ?? document.body}
        aria-label="Search classes"
        aria-describedby={timeConflict ? conflictId : undefined}
        aria-invalid={timeConflict || undefined}
        status={timeConflict ? "error" : undefined}
        className={styles.classSearch}
        classNames={{ popup: { root: styles.searchPopup } }}
        prefix={<span className={styles.searchIcon} aria-hidden="true" />}
        suffix={null}
        treeNodeLabelProp="label"
        maxTagCount="responsive"
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setPending([]);
        }}
        showSearch={{
          searchValue: query,
          onSearch: (value) => {
            setQuery(value);
            setTimeConflict(false);
            setOpen(Boolean(value.trim()));
            if (!value.trim()) setPending([]);
          },
          filterTreeNode: false,
          autoClearSearchValue: false,
        }}
        treeExpandedKeys={expandedKeys}
        onTreeExpand={(keys) => setExpanded({ query: searchTerm, keys: keys.map(String) })}
        popupRender={(menu) => (
          <>
            <div className={styles.searchHead}><span>Class</span><span>Time</span></div>
            <div ref={setMenuRef}>{menu}</div>
          </>
        )}
        notFoundContent={!searchTerm ? "Type to search classes" : !result ? "Searching…" : result.error ? "Couldn’t load classes" : "No classes found"}
        virtual={false}
      />
      {timeConflict && <p id={conflictId} className={styles.error} role="alert">Time conflict</p>}
    </ConfigProvider>
  );
}
