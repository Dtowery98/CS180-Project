// Only UCR students can sign up, so emails must end in "@ucr.edu".
// One quick text check: something before the @ (no spaces, no second @),
// then exactly "ucr.edu" at the end. Case and surrounding spaces are ignored.
const UCR_EMAIL = /^[^\s@]+@ucr\.edu$/;

export const UCR_EMAIL_ERROR = "Please use your UCR email (ending in @ucr.edu)";

export function isUcrEmail(email: string): boolean {
    return UCR_EMAIL.test(email.trim().toLowerCase());
}
