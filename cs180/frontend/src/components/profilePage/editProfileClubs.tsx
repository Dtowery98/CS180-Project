"use client";

import ClubPicker from "@/components/onboardingNav/clubPicker";
import { useClubSelection } from "@/components/onboardingNav/useClubSelection";

type EditProfileClubsProps = {
  onSaved: () => void;
  onSavingChange: (saving: boolean) => void;
};

export default function EditProfileClubs({ onSaved, onSavingChange }: EditProfileClubsProps) {
  const { options, selectedIds, toggle, save, saving, saveError, loadError, retry } = useClubSelection(onSavingChange);

  return (
    <div className="mx-auto flex h-[min(580px,72dvh)] min-h-[300px] w-full max-w-[690px] flex-col items-center gap-3 text-center">
      {options ? (
        <ClubPicker options={options} selectedIds={selectedIds} onToggle={toggle} />
      ) : (
        <div className="grid flex-1 place-content-center gap-2">
          {loadError ? (
            <>
              <p role="alert">Couldn&apos;t load your clubs.</p>
              <button type="button" className="cursor-pointer underline" onClick={retry}>Retry</button>
            </>
          ) : <p role="status">Loading clubs…</p>}
        </div>
      )}
      {saveError && <p role="alert" className="text-sm text-red-400">{saveError}</p>}
      <button
        type="button"
        disabled={!options || saving}
        onClick={async () => { if (await save()) onSaved(); }}
        className="min-h-11 w-full max-w-[520px] shrink-0 cursor-pointer rounded-full border border-control-border bg-control-light px-4 font-medium text-control-ink disabled:opacity-50"
      >
        {saving ? "Saving…" : "Save clubs"}
      </button>
    </div>
  );
}
