"use client";
import { useEffect, useRef, useState } from "react";
import { getMyContacts, saveMyContacts } from "@/app/contacts/actions";

export type FieldId = "discord" | "instagram" | "phone" | "snapchat";

export const connectionFields: {
  id: FieldId;
  label: string;
  placeholder: string;
  type: string;
  icon: string;
}[] = [
  { id: "discord", label: "Discord", placeholder: "Add discord code", type: "text", icon: "/connections/discord.svg" },
  { id: "instagram", label: "Instagram", placeholder: "Add @username", type: "text", icon: "/connections/instagram.png" },
  { id: "phone", label: "Phone number", placeholder: "Add phone number", type: "tel", icon: "/connections/phone.svg" },
  { id: "snapchat", label: "Snapchat", placeholder: "Add @username", type: "text", icon: "/connections/snapchat.svg" },
];

const empty: Record<FieldId, string> = { discord: "", instagram: "", phone: "", snapchat: "" };

export function useConnectionsForm(onSaved?: () => void, onSavingChange?: (saving: boolean) => void) {
  const [values, setValues] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const inFlight = useRef(false);

  // Pre-fill with anything this student saved before
  useEffect(() => {
    let cancelled = false;
    getMyContacts(true).then((saved) => {
      if (cancelled) return;
      setLoading(false);
      if (!saved) return;
      setValues({
        discord: saved.discord ?? "",
        instagram: saved.instagram ? `@${saved.instagram}` : "",
        phone: saved.phone ?? "",
        snapchat: saved.snapchat ? `@${saved.snapchat}` : "",
      });
    }, () => {
      if (!cancelled) setError("Couldn't load your connections. Reopen the form to try again.");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function setField(id: FieldId, value: string) {
    setValues((prev) => ({ ...prev, [id]: value }));
  }

  async function save() {
    if (loading || inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    onSavingChange?.(true);
    setError("");
    try {
      const result = await saveMyContacts(values);
      if (result.error) {
        setError(result.error);
        return;
      }
    } catch {
      setError("Couldn't save your connections. Please try again.");
      return;
    } finally {
      inFlight.current = false;
      setSaving(false);
      onSavingChange?.(false);
    }
    onSaved?.();
  }

  return { values, setField, save, saving, loading, error };
}
