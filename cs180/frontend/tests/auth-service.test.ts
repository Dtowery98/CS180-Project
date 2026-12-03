import { FakeAuthProvider } from "@/services/auth/FakeAuthProvider";
import { FakeDatabase } from "@/services/database/FakeDatabase";
import { loginService, signupService } from "@/services/auth/authService";

jest.mock("next/headers", () => ({
    cookies: jest.fn(),
}));

import { cookies } from "next/headers";

const mockedCookies = jest.mocked(cookies);

function createMockCookieStore() {
    const cookieMap = new Map<string, string>();

    return {
        get: (name: string) => {
            const value = cookieMap.get(name);
            return value === undefined ? undefined : { name, value };
        },
        set: (name: string, value: string) => {
            cookieMap.set(name, value);
        },
        delete: (name: string) => {
            cookieMap.delete(name);
        },
    };
}

describe("Authentication services", () => {
    let auth: FakeAuthProvider;
    let db: FakeDatabase;

    beforeEach(() => {
        auth = new FakeAuthProvider();
        db = new FakeDatabase();

        const cookieStore = createMockCookieStore();
        mockedCookies.mockResolvedValue(
            cookieStore as unknown as Awaited<ReturnType<typeof cookies>>
        );
    });

    describe("loginService", () => {
        test("logs in with correct credentials", async () => {
            const result = await loginService(auth, "student1@ucr.edu", "password123");

            expect(result.error).toBeNull();
            expect(result.user?.id).toBe("user-1");
            await expect(auth.getCurrentUser()).resolves.toMatchObject({ id: "user-1" });
        });

        test("rejects an incorrect password", async () => {
            const result = await loginService(auth, "student1@ucr.edu", "wrongpassword");
            expect(result.user).toBeNull();
            expect(result.error).toBe("Incorrect email or password");
        });

        test("rejects an unknown email", async () => {
            const result = await loginService(auth, "unknown@ucr.edu", "password123");
            expect(result.user).toBeNull();
            expect(result.error).toBe("Incorrect email or password");
        });

        test("rejects empty input", async () => {
            const result = await loginService(auth, "", "password123");
            expect(result.user).toBeNull();
            expect(result.error).toBe("Please fill all fields");
        });

        test("normalizes email capitalization and whitespace", async () => {
            const result = await loginService(auth, "  STUDENT1@UCR.EDU  ", "password123");
            expect(result.error).toBeNull();
            expect(result.user?.id).toBe("user-1");
        });

        test("logs out the current user", async () => {
            await auth.login("student1@ucr.edu", "password123");
            await auth.logout();
            await expect(auth.getCurrentUser()).resolves.toBeNull();
        });
    });

    describe("signupService", () => {
        test("creates a new account and profile and logs in the new user", async () => {
            const result = await signupService(
                auth, db, "newstudent@ucr.edu", "newpassword123", "New Student"
            );

            expect(result.error).toBeNull();
            expect(result.user).not.toBeNull();

            const profile = await db.getProfile(result.user!.id);
            expect(profile).toMatchObject({
                email: "newstudent@ucr.edu",
                full_name: "New Student",
            });
            await expect(auth.getCurrentUser()).resolves.toMatchObject({ id: result.user!.id });
        });

        test("rejects an email that already exists", async () => {
            const result = await signupService(
                auth, db, "student1@ucr.edu", "newpassword123", "Another Student"
            );
            expect(result.user).toBeNull();
            expect(result.error).toBe("An account with this email already exists");
        });

        test.each([
            "student@gmail.com",
            "student@ucr.edu.com",
            "student@notucr.edu",
            "@ucr.edu",
            "two words@ucr.edu",
        ])("rejects the non-UCR email %s", async (email) => {
            const result = await signupService(auth, db, email, "newpassword123", "New Student");
            expect(result.user).toBeNull();
            expect(result.error).toBe("Please use your UCR email (ending in @ucr.edu)");
        });

        test("accepts a UCR email with capitals and spaces", async () => {
            const result = await signupService(
                auth, db, "  NewStudent2@UCR.EDU ", "newpassword123", "New Student"
            );
            expect(result.error).toBeNull();
            expect(result.user).not.toBeNull();
        });

        test("rejects a password shorter than 8 characters", async () => {
            const result = await signupService(
                auth, db, "newstudent@ucr.edu", "short", "New Student"
            );
            expect(result.user).toBeNull();
            expect(result.error).toBe("Password must be at least 8 characters");
        });
    });
});
