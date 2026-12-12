"use client";

import { useState } from "react";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import LeftSide from "@/components/login/leftPanelLogin"
import InputBox from "@/components/ui/singleLineTextBox"
import Button from "@/components/ui/button";
import { useViewerData } from "@/components/viewerData/viewerData";

// login from .actions
import {login} from "./actions";

const Login = () => {
    const { beginSignIn } = useViewerData();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const handleLogin = async () => {
        if (submitting) return;
        setError("");
        setSubmitting(true);

        try {
            beginSignIn();
            const result = await login(email, password);

            if (result.error) {
                setError(result.error ?? "Something went wrong. Please try again.")
                setSubmitting(false);
            }
        } catch (error) {
            // Next.js has already started the navigation for this action.
            if (isRedirectError(error)) return;
            setError("Something went wrong. Please try again.");
            setSubmitting(false);
        }
    };

  return (
    <div className="mx-auto grid min-h-dvh w-full max-w-[108rem] items-center bg-background md:grid-cols-2">
        <div className="hidden w-full overflow-clip md:block">
            <LeftSide>
            </LeftSide>
        </div>
        <div className="flex min-w-0 flex-col items-center justify-center px-5 py-6">
            <h1 className="text-[#D4D4D4] text-center text-[20px] sm:text-[20px] md:text-[22px] lg:text-[25px] xl:text-[25px]">
                Log in with UCR email
            </h1>
            <form className="mt-5 flex w-full max-w-[clamp(21rem,32vw,34rem)] flex-col items-center gap-[clamp(12px,2.5dvh,28px)]" onSubmit={(event) => { event.preventDefault(); void handleLogin(); }}>
                <InputBox 
                    placeholder="Email" 
                    type="email"
                    value={email}
                    onChange={setEmail}
                    className="mx-auto block text-foreground placeholder:text-label text-[clamp(1.125rem,2vw,1.875rem)] bg-field
                    w-full h-[clamp(48px,9dvh,88px)] border-2 border-solid border-field-border rounded-xl">
                </InputBox>
                <InputBox 
                    placeholder="Password" 
                    type="password"
                    value={password}
                    onChange={setPassword}
                    className="mx-auto block text-foreground placeholder:text-label text-[clamp(1.125rem,2vw,1.875rem)] bg-field
                    w-full h-[clamp(48px,9dvh,88px)] border-2 border-solid border-field-border rounded-xl">
                </InputBox>
                {error && (
                    <p className="text-red-500 mt-2">{error}</p>
                )}

                <Button
                    type="submit"
                    text="Log in"
                    disabled={submitting}
                    className="bg-control-light text-control-ink px-6 py-3 hover:bg-control-light/90
                    w-full h-[clamp(48px,9dvh,88px)] text-[clamp(1rem,1.7vw,1.5rem)] rounded-full"
                />
                <Button
                    text="Sign up"
                    href="/sign_up"
                    className="bg-control-dark text-control-light px-6 py-3 hover:bg-field
                    border-control-border border-2 border-solid
                    w-full h-[clamp(48px,9dvh,88px)] text-[clamp(1rem,1.7vw,1.5rem)] rounded-full">
                </Button>
            </form>
        </div>
    </div>
  );
};

export default Login;
