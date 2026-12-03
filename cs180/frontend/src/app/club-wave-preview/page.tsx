"use client";

import { useState } from "react";
import ClubsModal from "@/components/discovery/clubsModal";

const clubs = [
    "Chess Club", "Dance Club", "Film Club", "Music Club", "Book Club", "Design Club",
    "A. Gary Anderson Graduate School of Management Student Association", "Robotics Club",
];

export default function ClubWavePreview() {
    const [open, setOpen] = useState(true);
    return <><button onClick={() => setOpen(true)}>Open clubs</button><ClubsModal open={open} onClose={() => setOpen(false)} name="Jamie" clubs={clubs} loading={false} /></>;
}
