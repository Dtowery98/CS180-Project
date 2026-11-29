"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import CodeSlots from "@/components/base/input/CodeSlots";
import Button from "@/components/ui/button";
import "./verification.css";

export default function Verification() {
    const router = useRouter();

    return (
        <main className="verification-page">
            <header className="verification-brand">
                <Image
                    src="/rSpaceLogo.svg"
                    alt="R’Space logo"
                    width={215}
                    height={183}
                    className="verification-logo"
                />
                <p>Made by BARD</p>
            </header>

            <h1 className="verification-title">Enter the confirmation code</h1>
            <p className="verification-description">
                To verify you’re a UCR student, enter the 6-digit code
                <span> we sent to scotty@ucr.edu</span>
            </p>

            <div className="verification-pin">
                <CodeSlots
                    length={6}
                    slotSize={132}
                    gap={58}
                    radius={30}
                    slotColor="#252628"
                    ariaLabel="6-digit confirmation code"
                    className="verification-slots"
                />
            </div>

            <div className="verification-actions">
                <Button
                    text="Next"
                    onClick={() => router.push("/verification")}
                    className="verification-button rounded-full bg-[#F5F5F5] px-6 text-[#121212] hover:bg-gray-400"
                />
                <Button
                    text="I didn’t get the code"
                    href="/sign_up"
                    className="verification-button rounded-full border border-[#2A2A2A] bg-[#121212] px-6 text-[#F5F5F5] hover:bg-gray-400"
                />
            </div>
        </main>
    );
}
