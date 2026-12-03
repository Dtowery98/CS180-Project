import { act, fireEvent, render, screen } from "@testing-library/react";
import { getRedirectError } from "next/dist/client/components/redirect";
import Login from "@/app/login/page";
import SignUp from "@/app/sign_up/page";
import { login } from "@/app/login/actions";
import { signup } from "@/app/sign_up/actions";

jest.mock("../src/app/login/actions", () => ({ login: jest.fn() }));
jest.mock("../src/app/sign_up/actions", () => ({ signup: jest.fn() }));
jest.mock("../src/components/login/leftPanelLogin", () => () => null);
jest.mock("../src/components/sign_up/leftPanelSignUp", () => () => null);
jest.mock("../src/components/viewerData/viewerData", () => ({
    useViewerData: () => ({ beginSignIn: jest.fn() }),
}));

describe.each([
    { Form: Login, action: login, label: "Log in", destination: "/discovery" },
    { Form: SignUp, action: signup, label: "Sign Up", destination: "/onboarding/step1" },
])("$label form", ({ Form, action, label, destination }) => {
    async function submit() {
        render(<Form />);
        const name = screen.queryByPlaceholderText("Name");
        if (name) fireEvent.change(name, { target: { value: "Test Student" } });
        fireEvent.change(screen.getByPlaceholderText("Email"), { target: { value: "student@ucr.edu" } });
        fireEvent.change(screen.getByPlaceholderText("Password"), { target: { value: "password123" } });
        const button = screen.getByRole("button", { name: label });
        await act(async () => { fireEvent.click(button); });
        return button;
    }

    test("keeps the original label and shows no error during a successful redirect", async () => {
        (action as jest.Mock).mockRejectedValueOnce(getRedirectError(destination, "push"));
        const button = await submit();
        expect(button).toBeDisabled();
        expect(button).toHaveTextContent(label);
        expect(screen.queryByText("Something went wrong. Please try again.")).toBeNull();
    });

    test("shows unexpected request errors and lets the user retry", async () => {
        (action as jest.Mock).mockRejectedValueOnce(new Error("Request failed"));
        const button = await submit();
        expect(screen.getByText("Something went wrong. Please try again.")).toBeVisible();
        expect(button).toBeEnabled();
    });
});
