import { signup } from "@/app/sign_up/actions";
import { signupService } from "@/services/auth/authService";
import { createAuthProvider, createDatabase } from "@/services/providers";
import { revalidatePath } from "next/cache";

jest.mock("../src/services/auth/authService", () => ({ signupService: jest.fn() }));
jest.mock("../src/services/providers", () => ({
    createAuthProvider: jest.fn(),
    createDatabase: jest.fn(),
}));
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));

describe("signup server action", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        (createAuthProvider as jest.Mock).mockReturnValue({});
        (createDatabase as jest.Mock).mockReturnValue({});
    });

    test("creates providers and delegates signup to signupService", async () => {
        const result = { user: { id: "user-4", email: "new@ucr.edu" }, error: null };
        (signupService as jest.Mock).mockResolvedValue(result);

        await expect(signup("new@ucr.edu", "password123", "New Student")).resolves.toEqual(result);
        expect(signupService).toHaveBeenCalledWith({}, {}, "new@ucr.edu", "password123", "New Student");
        expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
    });

    test("returns signup errors without revalidating", async () => {
        const result = { user: null, error: "Password must be at least 8 characters" };
        (signupService as jest.Mock).mockResolvedValue(result);

        await expect(signup("new@ucr.edu", "short", "New Student")).resolves.toEqual(result);
        expect(revalidatePath).not.toHaveBeenCalled();
    });
});
