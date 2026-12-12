import { ACTIVE_TERM } from "@/utils/term";
import { createClient } from "@/utils/supabase/server";
import type { IDatabase } from "./IDatabase";

import type {
    Profile,
    Club,
    SectionResult,
    ClubOption,
    Contacts,
    FriendStatus,
    FriendRequest,
    Friend
} from "../types";
// A filter matching the request between two students, in either direction
const pairFilter = (a: string, b: string) =>
    `and(sender_id.eq.${a},receiver_id.eq.${b}),and(sender_id.eq.${b},receiver_id.eq.${a})`;

const sectionColumns = `
    term_code, crn, course_code, section, class_type, instructors, link_identifier,
    courses(title), meetings(days, start_time, end_time, building, room)
`;

export class SupabaseDatabase implements IDatabase {
    async getProfile(userId: string): Promise<Profile | null> {
        const supabase = await createClient();

        const { data, error } = await supabase
            .from("profiles")
            .select("*")
            .eq("id", userId)
            .maybeSingle();

        if (error) throw error;

        return data as Profile | null;
    }


    //friend Functionality
        async sendFriendRequest(senderId: string, receiverId: string): Promise<void> {
        const supabase = await createClient();

        // If they already sent YOU a request, "adding them back" accepts it
        const { data: reverse, error: reverseError } = await supabase
            .from("friend_requests")
            .select("status")
            .eq("sender_id", receiverId)
            .eq("receiver_id", senderId)
            .maybeSingle();
        if (reverseError) throw reverseError;
        if (reverse) {
            if (reverse.status === "pending") await this.acceptFriendRequest(senderId, receiverId);
            return;
        }

        const { error } = await supabase
            .from("friend_requests")
            .insert({ sender_id: senderId, receiver_id: receiverId });
        // 23505 = already sent: clicking Add twice isn't an error
        if (error && error.code !== "23505") throw error;
    }

    async acceptFriendRequest(receiverId: string, senderId: string): Promise<void> {
        const supabase = await createClient();
        const { error } = await supabase
            .from("friend_requests")
            .update({ status: "accepted" })
            .eq("sender_id", senderId)
            .eq("receiver_id", receiverId);
        if (error) throw error;
    }

    async removeFriendship(userId: string, otherId: string): Promise<void> {
        const supabase = await createClient();
        const { error } = await supabase
            .from("friend_requests")
            .delete()
            .or(pairFilter(userId, otherId));
        if (error) throw error;
    }

    async getFriendStatus(userId: string, otherId: string): Promise<FriendStatus> {
        const supabase = await createClient();
        const { data, error } = await supabase
            .from("friend_requests")
            .select("sender_id, status")
            .or(pairFilter(userId, otherId))
            .maybeSingle();
        if (error) throw error;
        if (!data) return "none";
        if (data.status === "accepted") return "friends";
        return data.sender_id === userId ? "requested" : "incoming";
    }

    async getIncomingRequests(userId: string): Promise<FriendRequest[]> {
        const supabase = await createClient();
        const { data, error } = await supabase
            .from("friend_requests")
            .select("sender_id, created_at, sender:profiles!friend_requests_sender_id_fkey ( full_name, avatar_url )")
            .eq("receiver_id", userId)
            .eq("status", "pending")
            .order("created_at", { ascending: false });
        if (error) throw error;

        type Row = {
            sender_id: string;
            created_at: string;
            sender: { full_name: string; avatar_url: string | null } | null;
        };
        return (data as unknown as Row[]).map((row) => ({
            sender_id: row.sender_id,
            full_name: row.sender?.full_name ?? "Unknown",
            avatar_url: row.sender?.avatar_url ?? null,
            created_at: row.created_at,
        }));
    }

    async getFriends(userId: string): Promise<Friend[]> {
        const supabase = await createClient();

        // 1. Accepted requests you're part of -> the other person's id
        const { data: rows, error } = await supabase
            .from("friend_requests")
            .select("sender_id, receiver_id")
            .eq("status", "accepted")
            .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`);
        if (error) throw error;

        const friendIds = rows.map((r) => (r.sender_id === userId ? r.receiver_id : r.sender_id));
        if (friendIds.length === 0) return [];

        // 2. Their profiles and contacts, fetched at the same time
        const [profilesResult, contactsResult] = await Promise.all([
            supabase.from("profiles").select("id, full_name, avatar_url, banner_url").in("id", friendIds),
            supabase.from("profile_contacts").select("id, instagram, discord, phone, snapchat").in("id", friendIds),
        ]);
        if (profilesResult.error) throw profilesResult.error;
        if (contactsResult.error) throw contactsResult.error;

        return profilesResult.data.map((p) => {
            const c = contactsResult.data.find((row) => row.id === p.id);
            return {
                id: p.id,
                full_name: p.full_name,
                avatar_url: p.avatar_url,
                banner_url: p.banner_url,
                contacts: c
                    ? { instagram: c.instagram, discord: c.discord, phone: c.phone, snapchat: c.snapchat }
                    : null,
            };
        });
    }

    // not implemented, need to add "declined" to constraint
    async declineFriendRequest(receiverId: string, senderId: string): Promise<void> {
        return;
    }
    
    async getContacts(userId: string): Promise<Contacts | null> {
        const supabase = await createClient();
        const { data, error } = await supabase
            .from("profile_contacts")
            .select("instagram, discord, phone, snapchat")
            .eq("id", userId)
            .maybeSingle();
        if (error) throw error;
        return data;
    }

    async saveContacts(userId: string, contacts: Contacts): Promise<void> {
        const supabase = await createClient();
        const { error } = await supabase
            .from("profile_contacts")
            .upsert({ id: userId, ...contacts, updated_at: new Date().toISOString() });
        if (error) throw error;
    }

    async getAllProfiles(): Promise<Profile[]> {
        const supabase = await createClient();

        const { data, error } = await supabase
            .from("profiles")
            .select("*");

        if (error) throw error;

        return data as Profile[];
    }

    async createProfile(profile: Profile): Promise<Profile> {
        const supabase = await createClient();

        const { data, error } = await supabase
            .from("profiles")
            .insert(profile)
            .select()
            .single();

        if (error) throw error;

        return data as Profile;
    }

    async searchSections(query: string): Promise<SectionResult[]> {
       const search = query.trim().replace(/^([A-Za-z]+)\s*(\d)/, "$1 $2");
        const supabase = await createClient();

        const { data, error } = await supabase
            .from("sections")
            .select(sectionColumns)
            .eq("term_code", ACTIVE_TERM)
            .ilike("course_code", `%${search}%`)
            .order("course_code")
            .limit(100);

        if (error) throw error;

        return data as unknown as SectionResult[];
    }

    async getSectionCatalog(): Promise<SectionResult[]> {
        const supabase = await createClient();
        const pageSize = 1000;
        async function readPage(offset: number, count?: "exact") {
            const result = await supabase.from("sections").select(sectionColumns, { count })
                .eq("term_code", ACTIVE_TERM)
                .order("course_code").order("term_code").order("crn")
                .range(offset, offset + pageSize - 1);
            if (result.error) throw result.error;
            return { rows: result.data as unknown as SectionResult[], count: result.count };
        }
        const first = await readPage(0, "exact");
        const sections = first.rows;
        const stride = sections.length;
        const total = first.count;
        if (!stride || total === null) return sections;

        // Keep the cold download moving without making all catalog queries at once.
        for (let offset = stride; offset < total; offset += stride * 4) {
            const offsets = [0, 1, 2, 3].map((page) => offset + page * stride)
                .filter((start) => start < total);
            const pages = await Promise.all(offsets.map((start) => readPage(start)));
            sections.push(...pages.flatMap((page) => page.rows.slice(0, stride)));
        }
        return sections;
    }

    async addSections(userId: string, sections: Pick<SectionResult, "term_code" | "crn">[]): Promise<void> {
        if (!sections.length) return;
        const supabase = await createClient();
        const { error } = await supabase.from("student_sections").upsert(
            sections.map(({ term_code, crn }) => ({ student_id: userId, term_code, crn })),
            { onConflict: "student_id,term_code,crn", ignoreDuplicates: true },
        );
        if (error) throw error;
    }

    async addSection(
        userId: string,
        termCode: string,
        crn: string
    ): Promise<void> {
        const supabase = await createClient();

        const { error } = await supabase
            .from("student_sections")
            .insert({
                student_id: userId,
                term_code: termCode,
                crn: crn
            });

        // Match the behavior of the fake database:
        // adding an existing section does nothing.
        if (error && error.code !== "23505") {
            throw error;
        }
    }

    async removeSection(
        userId: string,
        termCode: string,
        crn: string
    ): Promise<void> {
        await this.removeSections(userId, termCode, [crn]);
    }

    async removeSections(userId: string, termCode: string, crns: string[]): Promise<void> {
        if (!crns.length) return;
        const supabase = await createClient();

        const { error } = await supabase
            .from("student_sections")
            .delete()
            .eq("student_id", userId)
            .eq("term_code", termCode)
            .in("crn", crns);

        if (error) throw error;
    }

    async getMySections(userId: string): Promise<SectionResult[]> {
        const supabase = await createClient();

        const { data, error } = await supabase
            .from("student_sections")
            .select(`
                sections (${sectionColumns})
            `)
            .eq("term_code", ACTIVE_TERM)
            .eq("student_id", userId);

        if (error) throw error;

        return (data as unknown as { sections: SectionResult }[])
            .map(row => row.sections);
    }

    async getAllClubs(): Promise<Club[]> {
        const supabase = await createClient();

        const { data, error } = await supabase
            .from("clubs")
            .select("*");

        if (error) throw error;

        return data as Club[];
    }
          // Uploads a profile image to avatars/<userId>/<kind>.png and saves i ts address on the profile
    private async uploadProfileImage(userId: string, image: Buffer, kind: "avatar" | "banner"): Promise<string> {
        const supabase = await createClient();
        const path = `${userId}/${kind}.png`;

        // Upload picture and replacing the old one if there is one
        const { error: uploadError } = await supabase.storage
            .from("avatars")
            .upload(path, image, { contentType: "image/png", upsert: true });
        if (uploadError) throw uploadError;

        // A new address per upload so browsers don't show the old cached image
        const { data } = supabase.storage.from("avatars").getPublicUrl(path);
        const url = `${data.publicUrl}?v=${Date.now()}`;

        // Remember the address on the profile avatar_url or banner_url
        const { error: updateError } = await supabase
            .from("profiles")
            .update({ [`${kind}_url`]: url })
            .eq("id", userId);
        if (updateError) throw updateError;

        return url;
    }

    async setAvatar(userId: string, image: Buffer): Promise<string> {
        return this.uploadProfileImage(userId, image, "avatar");
    }

    async setBanner(userId: string, image: Buffer): Promise<string> {
        return this.uploadProfileImage(userId, image, "banner");
    }
     // Every clubs id + name alphabetical
    async getClubOptions(): Promise<ClubOption[]> {
        const supabase = await createClient();
        const { data, error } = await supabase
            .from("clubs")
            .select("id, name")
            .order("name");
        if (error) throw error;
        // a few names in the data have stray spaces
        return data.map(club => ({ id: club.id, name: club.name.trim() }));
    }

    // Everyone taking this course (any section of it)
    async getStudentIdsInCourse(courseCode: string): Promise<string[]> {
        const supabase = await createClient();
        const { data, error } = await supabase
            .from("student_sections")
            .select("student_id, sections!inner ( course_code )")
            .eq("term_code", ACTIVE_TERM)
            .eq("sections.course_code", courseCode);
        if (error) throw error;
        // A student with a lecture + lab shows up twice, so remove duplicates
        return [...new Set(data.map((row) => row.student_id))];
    }

    // Everyone in this club
    async getStudentIdsInClub(clubId: number): Promise<string[]> {
        const supabase = await createClient();
        const { data, error } = await supabase
            .from("student_clubs")
            .select("student_id")
            .eq("club_id", clubId);
        if (error) throw error;
        return data.map((row) => row.student_id);
    }

    // Ids of the clubs this student picked
    async getMyClubIds(userId: string): Promise<number[]> {
        const supabase = await createClient();
        const { data, error } = await supabase
            .from("student_clubs")
            .select("club_id")
            .eq("student_id", userId);
        if (error) throw error;
        return data.map(row => row.club_id);
    }

    // Replace this students clubs with exactly this list
    async setMyClubs(userId: string, clubIds: number[]): Promise<void> {
        const supabase = await createClient();
        const uniqueIds = [...new Set(clubIds)];

        // Preserve the previous picks if adding a new one fails.
        if (uniqueIds.length) {
            const { error } = await supabase.from("student_clubs").upsert(
                uniqueIds.map((club_id) => ({ student_id: userId, club_id })),
                { onConflict: "student_id,club_id", ignoreDuplicates: true },
            );
            if (error) throw error;
        }

        const remove = supabase.from("student_clubs").delete().eq("student_id", userId);
        const { error } = uniqueIds.length ? await remove.not("club_id", "in", `(${uniqueIds.join(",")})`) : await remove;
        if (error) throw error;
    }
}
