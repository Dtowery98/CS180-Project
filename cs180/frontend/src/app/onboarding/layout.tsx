import { OnboardingSavesProvider } from "@/components/onboardingNav/onboardingSaves";

export default function OnboardingLayout({ children }: LayoutProps<"/onboarding">) {
    return <OnboardingSavesProvider>{children}</OnboardingSavesProvider>;
}
