import { SupabaseAuthProvider } from "@/services/auth/SupabaseAuthProvider";

const mockCreateClient = jest.fn();
jest.mock("../src/utils/supabase/server", () => ({ createClient: () => mockCreateClient() }));

describe("SupabaseAuthProvider", () => {
  let provider: SupabaseAuthProvider;
  beforeEach(() => { jest.clearAllMocks(); provider = new SupabaseAuthProvider(); });

  test("logs in and maps the returned user", async () => {
    const signInWithPassword = jest.fn().mockResolvedValue({ data: { user: { id: "u1", email: "a@ucr.edu" } }, error: null });
    mockCreateClient.mockResolvedValue({ auth: { signInWithPassword } });
    await expect(provider.login("a@ucr.edu", "pw")).resolves.toEqual({ user: { id: "u1", email: "a@ucr.edu" }, error: null });
    expect(signInWithPassword).toHaveBeenCalledWith({ email: "a@ucr.edu", password: "pw" });
  });

  test("returns generic login failure for error or missing user", async () => {
    mockCreateClient.mockResolvedValue({ auth: { signInWithPassword: jest.fn().mockResolvedValue({ data: { user: null }, error: new Error("bad credentials") }) } });
    await expect(provider.login("a@ucr.edu", "bad")).resolves.toEqual({ user: null, error: "Incorrect email or password" });
    mockCreateClient.mockResolvedValue({ auth: { signInWithPassword: jest.fn().mockResolvedValue({ data: { user: null }, error: null }) } });
    await expect(provider.login("a@ucr.edu", "bad")).resolves.toEqual({ user: null, error: "Incorrect email or password" });
  });

  test("uses the supplied email if login response email is null", async () => {
    mockCreateClient.mockResolvedValue({ auth: { signInWithPassword: jest.fn().mockResolvedValue({ data: { user: { id: "u1", email: null } }, error: null }) } });
    await expect(provider.login("fallback@ucr.edu", "pw")).resolves.toMatchObject({ user: { id: "u1", email: "fallback@ucr.edu" } });
  });

  test("signs up and maps the created user", async () => {
    const signUp = jest.fn().mockResolvedValue({ data: { user: { id: "u2", email: "new@ucr.edu" } }, error: null });
    mockCreateClient.mockResolvedValue({ auth: { signUp } });
    await expect(provider.signup("new@ucr.edu", "pw")).resolves.toEqual({ user: { id: "u2", email: "new@ucr.edu" }, error: null });
    expect(signUp).toHaveBeenCalledWith({ email: "new@ucr.edu", password: "pw" });
  });

  test("returns signup error message or fallback when no user is returned", async () => {
    mockCreateClient.mockResolvedValue({ auth: { signUp: jest.fn().mockResolvedValue({ data: { user: null }, error: { message: "Password too weak" } }) } });
    await expect(provider.signup("new@ucr.edu", "weak")).resolves.toEqual({ user: null, error: "Password too weak" });
    mockCreateClient.mockResolvedValue({ auth: { signUp: jest.fn().mockResolvedValue({ data: { user: null }, error: null }) } });
    await expect(provider.signup("new@ucr.edu", "pw")).resolves.toEqual({ user: null, error: "Unable to create account" });
  });

  test("returns current user, with empty email fallback", async () => {
    mockCreateClient.mockResolvedValue({ auth: { getUser: jest.fn().mockResolvedValue({ data: { user: { id: "u3", email: null } }, error: null }) } });
    await expect(provider.getCurrentUser()).resolves.toEqual({ id: "u3", email: "" });
  });

  test("returns null when current user lookup errors or has no user", async () => {
    mockCreateClient.mockResolvedValue({ auth: { getUser: jest.fn().mockResolvedValue({ data: { user: null }, error: null }) } });
    await expect(provider.getCurrentUser()).resolves.toBeNull();
    mockCreateClient.mockResolvedValue({ auth: { getUser: jest.fn().mockResolvedValue({ data: { user: { id: "u3" } }, error: new Error("session expired") }) } });
    await expect(provider.getCurrentUser()).resolves.toBeNull();
  });

  test("logs out and propagates sign-out errors", async () => {
    const signOut = jest.fn().mockResolvedValue({ error: null });
    mockCreateClient.mockResolvedValue({ auth: { signOut } });
    await expect(provider.logout()).resolves.toBeUndefined();
    expect(signOut).toHaveBeenCalledTimes(1);
    const error = new Error("sign out failed");
    mockCreateClient.mockResolvedValue({ auth: { signOut: jest.fn().mockResolvedValue({ error }) } });
    await expect(provider.logout()).rejects.toThrow("sign out failed");
  });
});
