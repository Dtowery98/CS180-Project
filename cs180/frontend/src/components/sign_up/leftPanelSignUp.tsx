import Logo from "@/components/logo";
import { PublicProfileIllustration } from "@/components/profile-illustration/public-profile-illustration";

const LeftPanelSignUp = () => {
  return (
    <div className="relative flex min-h-dvh w-full flex-col bg-background px-5 py-5 text-foreground md:px-8">
        <Logo />

        {/* Heading and people */}
        <div className="mx-auto my-auto pt-2 flex w-full max-w-md flex-col items-center">
            <h1 className="text-center text-[clamp(1.75rem,min(4vw,5.5dvh),3rem)] font-normal leading-tight tracking-tight">
                sign up for your
                <br />
                R’Space Circle
            </h1>
            <div className="mt-4 flex w-full justify-center -translate-y-1">
                <PublicProfileIllustration loop />
            </div>
        </div>
        <h1 className="text-shine mt-4 text-[#D4D4D4] text-center text-[20px] sm:text-[20px] md:text-[22px] lg:text-[25px] xl:text-[25px]">
            your circle is waiting
        </h1>
    </div>
  );
};

export default LeftPanelSignUp;
