"use client";

import dynamic from "next/dynamic";

// Ant Design's portal reads the current time when its module loads.
const ClassSearch = dynamic(() => import("./classSearch"), { ssr: false });

export default ClassSearch;
