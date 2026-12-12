/** @jest-environment node */
import { NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { proxy } from "../src/proxy";

jest.mock("@supabase/ssr", () => ({ createServerClient: jest.fn() }));

const getClaims = jest.fn();
const originalBackend = process.env.USE_FAKE_BACKEND;

beforeEach(() => {
    process.env.USE_FAKE_BACKEND = "false";
    getClaims.mockResolvedValue({ data: { claims: { sub: "student" } }, error: null });
    (createServerClient as jest.Mock).mockImplementation((_url, _key, { cookies }) => ({
        auth: {
            getClaims: async () => {
                cookies.setAll(["session.0", "session.1"].map(name => ({
                    name, value: "fresh", options: { path: "/", maxAge: 3600 },
                })));
                return getClaims();
            },
        },
    }));
});

afterAll(() => {
    if (originalBackend === undefined) delete process.env.USE_FAKE_BACKEND;
    else process.env.USE_FAKE_BACKEND = originalBackend;
});

test.each(["/", "/login", "/sign_up"])("resumes a verified session from %s with refreshed cookies", async path => {
    const response = await proxy(new NextRequest("https://example.test" + path));
    expect(response.headers.get("location")).toBe("https://example.test/discovery");
    expect(response.cookies.getAll().map(cookie => cookie.name)).toEqual(["session.0", "session.1"]);
    expect(response.cookies.get("session.0")).toMatchObject({ value: "fresh", maxAge: 3600 });
});

test("an invalid session can still reach login", async () => {
    getClaims.mockResolvedValueOnce({ data: null, error: new Error("Expired") });
    const response = await proxy(new NextRequest("https://example.test/login"));
    expect(response.headers.has("location")).toBe(false);
});

test.each([["/login", "POST"], ["/discovery", "GET"], ["/onboarding/step2", "GET"]])(
    "leaves %s %s in place", async (path, method) => {
        const response = await proxy(new NextRequest("https://example.test" + path, { method }));
        expect(response.headers.has("location")).toBe(false);
    }
);
