// The onboarding top bar: the app's shared NavBar with its middle and right swapped out,
// the same way the profile page swaps them in edit mode.
//   Logo | step progress bars | (nothing)
import NavBar from "@/components/navBar/navBar";

type OnboardingNavbarProps = {
  currentStep: number; // which step the user is on, starting at 1
  totalSteps?: number; // defaults to 5
};

export default function OnboardingNavbar({
  currentStep,
  totalSteps = 5,
}: OnboardingNavbarProps) {
  return (
    <NavBar
      // name/avatar only show in the default right side, which onboarding hides
      name=""
      avatarUrl={null}
      // MIDDLE: progress bars instead of the search bar
      center={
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
      }
      // RIGHT: hide inbox, profile chip and Log out
      actions={<></>}
    />
  );
}
