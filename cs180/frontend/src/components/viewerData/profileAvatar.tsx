"use client";

import { Avatar } from "@base-ui/react/avatar";

type ProfileAvatarProps = {
    url: string | null | undefined;
    fallback?: string;
    className?: string;
    alt?: string;
};

export default function ProfileAvatar({ url, fallback = "/Circular-visual-01.svg", className = "", alt = "" }: ProfileAvatarProps) {
    return (
        <Avatar.Root key={url} className={`relative block overflow-hidden rounded-full bg-white/10 ${className}`}>
            <Avatar.Fallback render={(props, { imageLoadingStatus }) => (
                <span {...props} className="absolute inset-0">
                    {(url === null || imageLoadingStatus === "error") && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={fallback} alt={alt} className="size-full object-cover" />
                    )}
                </span>
            )} />
            {url && (
                <Avatar.Image
                    keepMounted
                    src={url}
                    alt={alt}
                    className="absolute inset-0 size-full object-cover data-error:invisible"
                />
            )}
        </Avatar.Root>
    );
}
