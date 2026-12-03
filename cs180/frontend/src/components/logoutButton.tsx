"use client";

import { logout } from "@/app/login/actions";
import { useViewerData } from "@/components/viewerData/viewerData";

export default function LogoutButton({ className = "" }: { className?: string }) {
    const { clearViewer } = useViewerData();
    return (
        <form action={logout} onSubmit={clearViewer} className={className}>
            <button
                type="submit"
                className="rounded-full border border-control-border bg-control-dark px-4 py-2 text-sm font-medium text-[#fafafa] shadow-[0_3px_12px_#0005]"
            >
                Log out
            </button>
        </form>
    );
}
