"use server";

import { createAuthProvider, createDatabase } from "@/services/providers";
import type { Contacts } from "@/services/types";
import { CONTACT_PHONE_ERROR, isValidContactPhone } from "@/utils/contactValidation";

type ContactsInput = { instagram?: string; discord?: string; phone?: string; snapchat?: string};

// Blank -> null, trim spaces, cap the length
function clean(value?: string): string | null {
    const trimmed = (value ?? "").trim();
    return trimmed === "" ? null : trimmed.slice(0, 50);
}

// Save the logged-in student's contact info (any field can be left blank)
export async function saveMyContacts(input: ContactsInput): Promise<{ error?: string }> {
    const user = await createAuthProvider().getCurrentUser();
    if (!user) return { error: "Please log in first." };

    const instagram = clean(input.instagram)?.replace(/^@/, "") ?? null; // store "derrason", not "@derrason"
    const discord = clean(input.discord);
    const phone = clean(input.phone);
    const snapchat = clean(input.snapchat)?.replace(/^@/, "") ?? null;

    if (phone && !isValidContactPhone(phone)) {
        return { error: CONTACT_PHONE_ERROR };
    }

    try {
        await createDatabase().saveContacts(user.id, { instagram, discord, phone, snapchat});
        return {};
    } catch (error) {
        console.error("saveMyContacts error:", error);
        return { error: "Couldn't save your info. Please try again." };
    }
}

// The logged-in student's saved contact info (to pre-fill the form)
export async function getMyContacts(requireLoaded = false): Promise<Contacts | null> {
    const user = await createAuthProvider().getCurrentUser();
    if (!user) return null;
    try {
        return await createDatabase().getContacts(user.id);
    } catch (error) {
        console.error("getMyContacts error:", error);
        if (requireLoaded) throw new Error("Couldn't load your connections.");
        return null;
    }
}
