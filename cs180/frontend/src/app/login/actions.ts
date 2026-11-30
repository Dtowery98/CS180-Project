"use server";

import { revalidatePath } from "next/cache";

import { createAuthProvider } from "@/services/providers";
import { loginService } from "@/services/auth/authService";

import type { AuthResult } from "@/services/types";

import { redirect } from "next/navigation";

export async function login(
    email: string,
    password: string
): Promise<AuthResult> {

    const auth = createAuthProvider();

    const result = await loginService(auth, email, password);

    if (result.error) {
        return result;
    }

    revalidatePath("/", "layout");

    return result;
}
// ends the session (clears the auth cookies) and sends the user back to the login page
export async function logout() {
    await createAuthProvider().logout();
    revalidatePath("/", "layout");
    redirect("/login");
}