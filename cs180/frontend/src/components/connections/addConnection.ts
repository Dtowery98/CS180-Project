"use client";
import { useEffect, useState } from "react";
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

export function useConnectionsForm(onSaved?: () => void) {
  const [values, setValues] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Pre-fill with anything this student saved before
  useEffect(() => {
    let cancelled = false;
    getMyContacts().then((saved) => {
      if (cancelled || !saved) return;
      setValues({
        discord: saved.discord ?? "",
        instagram: saved.instagram ? `@${saved.instagram}` : "",
        phone: saved.phone ?? "",
        snapchat: saved.snapchat ? `@${saved.snapchat}` : "",
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function setField(id: FieldId, value: string) {
    setValues((prev) => ({ ...prev, [id]: value }));
  }

  async function save() {
    setSaving(true);
    setError("");
    const result = await saveMyContacts(values);
    setSaving(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    onSaved?.();
  }

  return { values, setField, save, saving, error };
}