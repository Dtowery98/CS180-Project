import { connection } from "next/server";
import { createAuthProvider, createDatabase } from "@/services/providers";
import { ViewerSeed, type Viewer } from "./viewerData";

async function readViewer(): Promise<Viewer | null> {
    try {
        const user = await createAuthProvider().getCurrentUser();
        if (!user) return null;
        const profile = await createDatabase().getProfile(user.id).catch((error) => {
            console.error("Couldn't load the signed-in profile:", error);
            return undefined;
        });
        return {
            id: user.id,
            name: profile?.full_name ?? "",
            email: user.email,
            avatarUrl: profile === undefined ? undefined : profile?.avatar_url ?? null,
            bannerUrl: profile === undefined ? undefined : profile?.banner_url ?? null,
        };
    } catch (error) {
        console.error("Couldn't load the signed-in user:", error);
        return null;
    }
}

export default async function ViewerBootstrap() {
    await connection();
    const viewer = await readViewer();
    return <ViewerSeed viewer={viewer} />;
}
