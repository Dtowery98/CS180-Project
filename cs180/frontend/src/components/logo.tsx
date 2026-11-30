import { logoArtwork } from "./logo-artwork";
import styles from "./logo.module.css";

type LogoProps = {
  variant?: keyof typeof logoArtwork;
  className?: string;
  captionClassName?: string;
  decorative?: boolean;
};

export default function Logo({
  variant = "full",
  className = "w-24",
  captionClassName = "whitespace-nowrap text-label",
  decorative = false,
}: LogoProps) {
  const { viewBox, content } = logoArtwork[variant];

  return (
    <div className={className} aria-hidden={decorative || undefined}>
      <svg
        className={styles.mark}
        viewBox={viewBox}
        focusable="false"
        role={decorative ? undefined : "img"}
        aria-label={decorative ? undefined : "R'Space logo"}
      >
        {content}
      </svg>
      {variant === "full" && <p className={captionClassName}>Made by BARD</p>}
    </div>
  );
}
