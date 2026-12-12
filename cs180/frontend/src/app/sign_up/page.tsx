"use client";
import { useState } from "react";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import LeftSide from "@/components/sign_up/leftPanelSignUp"
import InputBox from "@/components/ui/singleLineTextBox"
import Button from "@/components/ui/button";
import { useViewerData } from "@/components/viewerData/viewerData";
import {signup} from "./actions";
import { isUcrEmail, UCR_EMAIL_ERROR } from "@/services/auth/emailValidation";

const SignUp = () => {
    const { beginSignIn } = useViewerData();

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const handleSignup = async () => {
        if (submitting) return;
        setError("");

        // Instant feedback before calling the server (the server checks again).
        if (email.trim() && !isUcrEmail(email)) {
            setError(UCR_EMAIL_ERROR);
            return;
        }

        setSubmitting(true);
        try {
            beginSignIn();
            const result = await signup(email, password, name);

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
            <h1 className="text-foreground text-center text-[20px] sm:text-[20px] md:text-[22px] lg:text-[25px] xl:text-[25px]">
                Sign up with your UCR email
            </h1>
            <form className="mt-5 flex w-full max-w-[clamp(21rem,32vw,34rem)] flex-col items-center gap-[clamp(12px,2.5dvh,28px)]" onSubmit={(event) => {event.preventDefault(); handleSignup();}}>
                <InputBox 
                    placeholder="Name" 
                    type="name"
                    value={name}
                    onChange={setName}
                    className="mx-auto block text-foreground placeholder:text-label text-[clamp(1.125rem,2vw,1.875rem)] bg-field
                    w-full h-[clamp(48px,9dvh,88px)] border-2 border-solid border-field-border rounded-xl">
                </InputBox>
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
                    text="Sign Up"
                    disabled={submitting}
                    className="bg-control-light text-control-ink px-6 py-3 hover:bg-control-light/90
                    w-full h-[clamp(48px,9dvh,88px)] text-[clamp(1rem,1.7vw,1.5rem)] rounded-full">
                </Button>
                <Button
                    text="Already have an account?"
                    href="/login"
                    className="text-label hover:text-foreground text-[clamp(1rem,1.7vw,1.5rem)]">
                </Button>
            </form>
        </div>
    </div>
  );
};

export default SignUp;
