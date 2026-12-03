// Creates fake students for LOCAL testing: accounts, profiles (with photos), classes, clubs and contacts.
//
// Usage, from cs180/frontend, with `npx supabase start` running:
//   SUPABASE_SERVICE_ROLE_KEY=<key> node scripts/seedFakeUsers.mjs [count]
//
// <key> = the "service_role key" (older CLI) or "Secret key" (newer CLI) from `npx supabase status`.
// Every fake user logs in with fakeN@ucr.edu / password123. Safe to re-run: existing fake users are reused.
//
// HOSTED (demo only): pass the hosted URL and secret key on the command line, plus --hosted:
//   SUPABASE_URL=https://<project>.supabase.co SUPABASE_SERVICE_ROLE_KEY=<hosted secret key> node scripts/seedFakeUsers.mjs 30 --hosted
// Never save the secret key in a file or commit it.

import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const args = process.argv.slice(2);
const HOSTED = args.includes("--hosted");
const COUNT = Number(args.find((a) => /^\d+$/.test(a)) ?? 30);
const PASSWORD = "password123";

// ---- Connect (local database only) ------------------------------------------
const env = Object.fromEntries(
    readFileSync(".env.local", "utf8")
        .split("\n")
        .filter((line) => line.includes("="))
        .map((line) => [line.slice(0, line.indexOf("=")).trim(), line.slice(line.indexOf("=") + 1).trim()])
);
const url = process.env.SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!serviceKey) {
    console.error("Missing SUPABASE_SERVICE_ROLE_KEY. Copy it from `npx supabase status`.");
    process.exit(1);
}
if (!HOSTED && !/^http:\/\/(127\.0\.0\.1|localhost)/.test(url ?? "")) {
    console.error(`Refusing to run: ${url} is not your local database. Add --hosted if you really mean it.`);
    process.exit(1);
}

// The service role key is an admin key: it can create users and it skips RLS.
const supabase = createClient(url, serviceKey, { auth: { persistSession: false } });

// ---- Fake data ingredients ----------------------------------------------------
const FIRST_NAMES = ["Alex", "Jordan", "Maya", "Diego", "Priya", "Ethan", "Sofia", "Kevin", "Hana", "Marcus",
    "Lena", "Omar", "Grace", "Tyler", "Aisha", "Daniel", "Nina", "Ryan", "Chloe", "Victor"];
const LAST_NAMES = ["Nguyen", "Garcia", "Patel", "Kim", "Johnson", "Lopez", "Chen", "Williams", "Singh", "Martinez",
    "Park", "Brown", "Hernandez", "Tran", "Davis", "Rivera", "Wong", "Ali", "Lee", "Torres"];

// Popular courses, so fake students share classes and free time with each other
const COURSE_POOL = ["CS 010A", "CS 010B", "CS 010C", "CS 061", "CS 100", "CS 111", "CS 141", "CS 150", "CS 153",
    "CS 180", "MATH 009A", "MATH 009B", "MATH 009C", "MATH 010A", "PHYS 040A", "STAT 010", "PSYC 001", "ECON 002"];

// A tiny seeded random generator, so every run creates the same people
let seed = 180;
const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const pick = (list) => list[Math.floor(random() * list.length)];
const pickSome = (list, n) => {
    const copy = [...list];
    const out = [];
    while (out.length < n && copy.length) out.push(copy.splice(Math.floor(random() * copy.length), 1)[0]);
    return out;
};

async function main() {
    // 1. Sections from the course pool that actually have meeting times (skip online/TBA)
    const { data: sections, error: sectionsError } = await supabase
        .from("sections")
        .select("term_code, crn, course_code, class_type, meetings ( days, start_time )")
        .in("course_code", COURSE_POOL);
    if (sectionsError) throw sectionsError;

    const sectionsByCourse = new Map();
    for (const s of sections) {
        if (!s.meetings.some((m) => m.days && m.start_time)) continue;
        if (!sectionsByCourse.has(s.course_code)) sectionsByCourse.set(s.course_code, []);
        sectionsByCourse.get(s.course_code).push(s);
    }
    const courses = [...sectionsByCourse.keys()];

    // 2. All club ids
    const { data: clubs, error: clubsError } = await supabase.from("clubs").select("id");
    if (clubsError) throw clubsError;

    // 3. Fake users that already exist (so re-running doesn't create duplicates)
    const { data: existing } = await supabase.from("profiles").select("id, email").like("email", "fake%@ucr.edu");
    const idByEmail = new Map((existing ?? []).map((p) => [p.email, p.id]));

    for (let i = 1; i <= COUNT; i++) {
        const email = `fake${i}@ucr.edu`;
        const fullName = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;

        // Account (already confirmed, so you can log in as them)
        let id = idByEmail.get(email);
        if (!id) {
            const { data, error } = await supabase.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
            if (error) {
                console.error(`✗ ${email}: ${error.message}`);
                continue;
            }
            id = data.user.id;
        }

        // Profile, with one of the placeholder portraits as their photo
        const { error: profileError } = await supabase
            .from("profiles")
            .upsert({ id, email, full_name: fullName, avatar_url: `/Circular-visual-0${1 + (i % 6)}.svg` });
        if (profileError) throw profileError;

        // Classes: 3–5 courses; for each, a lecture plus a lab/discussion when the course has one
        const picks = [];
        for (const course of pickSome(courses, 3 + Math.floor(random() * 3))) {
            const options = sectionsByCourse.get(course);
            const lectures = options.filter((s) => s.class_type === "Lecture");
            const others = options.filter((s) => s.class_type !== "Lecture");
            if (lectures.length) picks.push(pick(lectures));
            if (others.length) picks.push(pick(others));
        }
        await supabase.from("student_sections").delete().eq("student_id", id);
        const { error: sectionsInsertError } = await supabase
            .from("student_sections")
            .insert(picks.map((s) => ({ student_id: id, term_code: s.term_code, crn: s.crn })));
        if (sectionsInsertError) throw sectionsInsertError;

        // Clubs: 2–4 random ones
        await supabase.from("student_clubs").delete().eq("student_id", id);
        const { error: clubsInsertError } = await supabase
            .from("student_clubs")
            .insert(pickSome(clubs, 2 + Math.floor(random() * 3)).map((c) => ({ student_id: id, club_id: c.id })));
        if (clubsInsertError) throw clubsInsertError;

        // Contacts: each one filled in about 70% of the time, so some friends have fewer cards
        const handle = `${fullName.toLowerCase().replace(" ", ".")}${i}`;
        const maybe = (value) => (random() < 0.7 ? value : null);
        const { error: contactsError } = await supabase.from("profile_contacts").upsert({
            id,
            instagram: maybe(handle),
            snapchat: maybe(handle.replace(".", "_")),
            discord: maybe(handle.replace(".", "")),
            phone: maybe(`951-555-${String(1000 + i).padStart(4, "0")}`),
        });
        if (contactsError) throw contactsError;

        console.log(`✓ ${email.padEnd(16)} ${fullName.padEnd(18)} ${picks.length} sections`);
    }

    console.log(`\nDone. Log in as fake1@ucr.edu … fake${COUNT}@ucr.edu with password "${PASSWORD}".`);
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
