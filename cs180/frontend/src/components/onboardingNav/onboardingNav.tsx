import Logo from "@/components/logo";

type OnboardingNavbarProps = {
  currentStep: number; // which step the user is on, starting at 1
  totalSteps?: number; // defaults to 5
};

export default function OnboardingNavbar({
  currentStep,
  totalSteps = 5,
}: OnboardingNavbarProps) {
  return (
    <header className="grid shrink-0 grid-cols-[56px_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[1fr_minmax(0,520px)_1fr]">
      <Logo className="w-14 sm:w-16" captionClassName="whitespace-nowrap text-[9px] text-label" />
      <ol
          aria-label={`Step ${currentStep} of ${totalSteps}`}
          className="mx-auto flex w-full max-w-[740px] gap-2 sm:gap-[15px]"
        >
          {Array.from({ length: totalSteps }, (_, i) => (
            <li
              key={i}
              aria-current={i + 1 === currentStep ? "step" : undefined}
              className={`h-[5px] flex-1 rounded-full ${
                i < currentStep ? "bg-[#F5F7FA]" : "bg-[#303033]"
              }`}
            />
          ))}
      </ol>
    </header>
  );
}
