"use client";

import { useState } from "react";
import DiscoveryCircle from "@/components/discovery/discoveryCircle";

const people = ["Silver", "Orange", "Yellow", "Red", "Purple", "Blue"].map((name, index) => ({
    id: name,
    name,
    avatarUrl: null,
    sharedCourses: ["CS 180"],
    sharedFreeHours: index,
}));

export default function CircleMotionCheck() {
    const [selected, setSelected] = useState("Silver");
    const [count, setCount] = useState(6);
    return (
        <main>
            <button type="button" onClick={() => setCount(3)}>Three matches</button>
            <output aria-label="Schedule selected">{selected}</output>
            <div className="h-[min(900px,calc(100dvh-40px))]">
                <DiscoveryCircle people={people.slice(0, count)} selectedId={selected} onSelect={setSelected} />
            </div>
        </main>
    );
}
