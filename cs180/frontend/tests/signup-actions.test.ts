import { signup } from "@/app/sign_up/actions";
import { signupService } from "@/services/auth/authService";
import { createAuthProvider, createDatabase } from "@/services/providers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

jest.mock("../src/services/auth/authService", () => ({ signupService: jest.fn() }));
jest.mock("../src/services/providers", () => ({
    createAuthProvider: jest.fn(),
    createDatabase: jest.fn(),
}));
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));
jest.mock("next/navigation", () => ({ redirect: jest.fn() }));

describe("signup server action", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        (createAuthProvider as jest.Mock).mockReturnValue({});
        (createDatabase as jest.Mock).mockReturnValue({});
    });

    test("redirects to onboarding after signupService creates the account and profile", async () => {
        const result = { user: { id: "user-4", email: "new@ucr.edu" }, error: null };
        (signupService as jest.Mock).mockResolvedValue(result);

        await signup("new@ucr.edu", "password123", "New Student");
        expect(signupService).toHaveBeenCalledWith({}, {}, "new@ucr.edu", "password123", "New Student");
        expect(redirect).toHaveBeenCalledWith("/onboarding/step1");
        expect(revalidatePath).not.toHaveBeenCalled();
    });

    test("returns signup errors without revalidating", async () => {
        const result = { user: null, error: "Password must be at least 8 characters" };
        (signupService as jest.Mock).mockResolvedValue(result);

        await expect(signup("new@ucr.edu", "short", "New Student")).resolves.toEqual(result);
        expect(revalidatePath).not.toHaveBeenCalled();
        expect(redirect).not.toHaveBeenCalled();
    });
});
