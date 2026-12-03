import { login, logout } from "@/app/login/actions";
import { loginService } from "@/services/auth/authService";
import { createAuthProvider } from "@/services/providers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

jest.mock("../src/services/auth/authService", () => ({ loginService: jest.fn() }));
jest.mock("../src/services/providers", () => ({ createAuthProvider: jest.fn() }));
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));
jest.mock("next/navigation", () => ({ redirect: jest.fn() }));

const mockLogout = jest.fn();

describe("login and logout server actions", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        (createAuthProvider as jest.Mock).mockReturnValue({ logout: mockLogout });
        mockLogout.mockResolvedValue(undefined);
    });

    test("returns login validation/auth errors without revalidating", async () => {
        (loginService as jest.Mock).mockResolvedValue({
            user: null,
            error: "Incorrect email or password",
        });

        await expect(login("bad@ucr.edu", "bad")).resolves.toEqual({
            user: null,
            error: "Incorrect email or password",
        });
        expect(revalidatePath).not.toHaveBeenCalled();
    });

    test("redirects to discovery after a successful login", async () => {
        const result = { user: { id: "user-1", email: "student1@ucr.edu" }, error: null };
        (loginService as jest.Mock).mockResolvedValue(result);

        await login("student1@ucr.edu", "password123");
        expect(loginService).toHaveBeenCalled();
        expect(redirect).toHaveBeenCalledWith("/discovery");
        expect(revalidatePath).not.toHaveBeenCalled();
    });

    test("logs out, revalidates, and redirects to login", async () => {
        await logout();

        expect(mockLogout).toHaveBeenCalledTimes(1);
        expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
        expect(redirect).toHaveBeenCalledWith("/login");
    });
});
