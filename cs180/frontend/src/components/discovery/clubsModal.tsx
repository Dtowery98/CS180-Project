"use client";
// Pop-up listing a student's clubs in the same circle layout as onboarding step 3.
import ClubPages from "@/components/onboardingNav/clubPages";
import ProfileModal from "@/components/profilePage/profileModal";

type ClubsModalProps = {
    open: boolean;
    onClose: () => void;
    name: string | null;   // whose clubs these are
    clubs: string[];       // club names
    loading: boolean;
};

export default function ClubsModal({ open, onClose, name, clubs, loading }: ClubsModalProps) {
    return (
        <ProfileModal
            open={open}
            onClose={onClose}
            title={name ? `${name}'s clubs` : "Clubs"}
            className="max-w-[690px]"
        >
            <div className="flex h-[min(62dvh,560px)] flex-col items-center gap-3 text-center">
                {loading ? (
                    <p className="m-auto text-[#B0B2B8]">Loading…</p>
                ) : clubs.length === 0 ? (
                    <p className="m-auto text-[#B0B2B8]">No clubs yet</p>
                ) : (
                    // ProfileModal only renders this while open, so the page starts at 1 on every open
                    <ClubPages clubs={clubs} modal />
                )}
            </div>
        </ProfileModal>
    );
}
