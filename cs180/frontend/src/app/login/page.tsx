"use client";

import { useState } from "react";
import LeftSide from "@/components/login/leftPanelLogin"
import InputBox from "@/components/ui/singleLineTextBox"
import Button from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { useViewerData } from "@/components/viewerData/viewerData";

// login from .actions
import {login} from "./actions";

const Login = () => {
    const router = useRouter();
    const { beginSignIn } = useViewerData();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");

    const handleLogin = async () => {
        setError("");

        try {
            beginSignIn();
            const result = await login(email, password);

            if (result.error) {
                setError(result.error ?? "Something went wrong. Please try again.")
            } else {
                router.push("/discovery")
            }
        } catch {
            setError("Something went wrong. Please try again.");
        }
    };

  return (
    <div className="flex h-screen shrink-0 w-full bg-background overflow-hidden">
        <div className="w-[50vw]">
            <LeftSide>
            </LeftSide>
        </div>
        <div className="flex flex-col items-center justify-center -translate-x-4 w-1/2">
            <h1 className="text-[#D4D4D4] text-center text-[20px] sm:text-[20px] md:text-[22px] lg:text-[25px] xl:text-[25px]">
                Log in with UCR email
            </h1>
            <form className="flex flex-col items-center justify-center mt-4">
                <InputBox 
                    placeholder="Email" 
                    type="email"
                    value={email}
                    onChange={setEmail}
                    className="mx-auto block text-foreground placeholder:text-label text-3xl bg-field
                    w-[30vw] h-[10vh] border-2 border-solid border-field-border rounded-xl">
                </InputBox>
                <InputBox 
                    placeholder="Password" 
                    type="password"
                    value={password}
                    onChange={setPassword}
                    className="mx-auto block text-foreground placeholder:text-label text-3xl bg-field
                    w-[30vw] h-[10vh] border-2 border-solid border-field-border rounded-xl">
                </InputBox>
                {error && (
                    <p className="text-red-500 mt-2">{error}</p>
                )}

                <Button
                    text="Log in"
                    onClick={handleLogin}
                    className="bg-control-light text-control-ink px-6 py-3 hover:bg-control-light/90
                    w-[30vw] h-[10vh] text-2xl rounded-full"
                />
                <Button
                    text="Forgot password?"
                    onClick={() => router.push("/")}
                    className="text-label hover:text-foreground text-2xl mt-3">
                </Button>
                <Button
                    text="Sign up"
                    onClick={() => router.push("/sign_up")}
                    className="bg-control-dark text-control-light px-6 py-3 hover:bg-field
                    border-control-border border-2 border-solid
                    w-[30vw] h-[10vh] text-2xl rounded-full mt-4">
                </Button>
            </form>
        </div>
    </div>
  );
};

export default Login;
