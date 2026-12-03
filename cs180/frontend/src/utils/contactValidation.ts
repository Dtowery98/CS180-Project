export function isValidContactPhone(phone: string) {
    const trimmed = phone.trim().slice(0, 50);
    return !trimmed || /^[0-9+()\-.\s]{7,20}$/.test(trimmed);
}

export const CONTACT_PHONE_ERROR = "That phone number doesn't look right.";
