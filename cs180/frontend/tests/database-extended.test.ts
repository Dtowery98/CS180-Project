import { FakeDatabase } from "@/services/database/FakeDatabase";

describe("FakeDatabase - important behavior and edge cases", () => {
    let db: FakeDatabase;

    beforeEach(() => {
        db = new FakeDatabase();
    });

    describe("profile behavior", () => {
        test("returns copies so changing a returned profile does not change stored data", async () => {
            const profile = await db.getProfile("user-1");
            profile!.full_name = "Changed Name";

            await expect(db.getProfile("user-1")).resolves.toMatchObject({
                full_name: "Alex Smith",
            });
        });

        test("returns copies of the profile list", async () => {
            const profiles = await db.getAllProfiles();
            profiles[0].full_name = "Changed Name";

            await expect(db.getProfile("user-1")).resolves.toMatchObject({
                full_name: "Alex Smith",
            });
        });

        test("sets an avatar URL for an existing profile", async () => {
            const url = await db.setAvatar("user-1", Buffer.from("image"));
            expect(url).toBe("fake://avatars/user-1.png");
            await expect(db.getProfile("user-1")).resolves.toMatchObject({ avatar_url: url });
        });

        test("throws when setting an avatar for a nonexistent profile", async () => {
            await expect(db.setAvatar("missing-user", Buffer.from("image"))).rejects.toThrow("Profile not found");
        });
    });

    describe("section search and schedules", () => {
        test("search is case-insensitive and ignores surrounding spaces", async () => {
            const results = await db.searchSections("  cs010 ");
            expect(results).toHaveLength(2);
        });

        test("returns all sections for an empty search", async () => {
            const results = await db.searchSections("");
            expect(results.length).toBeGreaterThan(0);
        });

        test("does not let a user see another user's saved sections", async () => {
            const sections = await db.getMySections("user-2");
            expect(sections.map((item) => item.crn)).toEqual(["34567"]);
        });

        test("rejects adding a CRN that does not exist for the term", async () => {
            await expect(db.addSection("user-1", "202640", "not-a-crn")).rejects.toThrow("Section does not exist");
        });

        test("removing multiple CRNs only changes the selected user and term", async () => {
            await db.removeSections("user-1", "202640", ["12345", "23456"]);

            await expect(db.getMySections("user-1")).resolves.toEqual([]);
            await expect(db.getMySections("user-2")).resolves.toHaveLength(1);
        });

        test("returns meeting data and a separate days array", async () => {
            const results = await db.searchSections("CS010");
            results[0].meetings[0].days?.push("Sun");

            const freshResults = await db.searchSections("CS010");
            expect(freshResults[0].meetings[0].days).not.toContain("Sun");
        });
    });

    describe("clubs", () => {
        test("returns club options sorted alphabetically", async () => {
            const options = await db.getClubOptions();
            expect(options.map((club) => club.name)).toEqual(
                [...options.map((club) => club.name)].sort((a, b) => a.localeCompare(b))
            );
        });

        test("replaces a user's club selections and removes duplicate IDs", async () => {
            await db.setMyClubs("user-1", [2, 1, 2]);
            await expect(db.getMyClubIds("user-1")).resolves.toEqual([2, 1]);

            await db.setMyClubs("user-1", [1]);
            await expect(db.getMyClubIds("user-1")).resolves.toEqual([1]);
        });

        test("keeps club selections separate between users", async () => {
            await db.setMyClubs("user-1", [1]);
            await db.setMyClubs("user-2", [2]);

            await expect(db.getMyClubIds("user-1")).resolves.toEqual([1]);
            await expect(db.getMyClubIds("user-2")).resolves.toEqual([2]);
        });
    });

    describe("contacts", () => {
        test("returns null when a user has not saved contacts", async () => {
            await expect(db.getContacts("user-1")).resolves.toBeNull();
        });

        test("saves and retrieves contacts for the correct user", async () => {
            await db.saveContacts("user-1", {
                instagram: "alex",
                discord: null,
                phone: "555-123-4567",
                snapchat: null,
            });

            await expect(db.getContacts("user-1")).resolves.toEqual({
                instagram: "alex",
                discord: null,
                phone: "555-123-4567",
                snapchat: null,
            });
            await expect(db.getContacts("user-2")).resolves.toBeNull();
        });

        test("replaces previous contact values when saved again", async () => {
            await db.saveContacts("user-1", {
                instagram: "old",
                discord: null,
                phone: null,
                snapchat: null,
            });
            await db.saveContacts("user-1", {
                instagram: "new",
                discord: "alex#1",
                phone: null,
                snapchat: null,
            });

            await expect(db.getContacts("user-1")).resolves.toMatchObject({
                instagram: "new",
                discord: "alex#1",
            });
        });
    });

    describe("friend requests and friendships", () => {
        test("starts with no friend relationship", async () => {
            await expect(db.getFriendStatus("user-1", "user-2")).resolves.toBe("none");
        });

        test("creates an outgoing request and reports requested/incoming correctly", async () => {
            await db.sendFriendRequest("user-1", "user-2");

            await expect(db.getFriendStatus("user-1", "user-2")).resolves.toBe("requested");
            await expect(db.getFriendStatus("user-2", "user-1")).resolves.toBe("incoming");
            await expect(db.getIncomingRequests("user-2")).resolves.toMatchObject([
                { sender_id: "user-1", full_name: "Alex Smith" },
            ]);
        });

        test("automatically accepts when the other person already requested you", async () => {
            await db.sendFriendRequest("user-2", "user-1");
            await db.sendFriendRequest("user-1", "user-2");

            await expect(db.getFriendStatus("user-1", "user-2")).resolves.toBe("friends");
            await expect(db.getFriends("user-1")).resolves.toMatchObject([
                { id: "user-2", full_name: "Jordan Lee" },
            ]);
        });

        test("accepts an incoming request", async () => {
            await db.sendFriendRequest("user-2", "user-1");
            await db.acceptFriendRequest("user-1", "user-2");

            await expect(db.getFriendStatus("user-1", "user-2")).resolves.toBe("friends");
        });

        test("declines a pending request", async () => {
            await db.sendFriendRequest("user-2", "user-1");
            await db.declineFriendRequest("user-1", "user-2");

            await expect(db.getFriendStatus("user-1", "user-2")).resolves.toBe("declined");
            await expect(db.getIncomingRequests("user-1")).resolves.toEqual([]);
        });

        test("does not create a self-friend request", async () => {
            await expect(db.sendFriendRequest("user-1", "user-1")).rejects.toThrow("You can't friend yourself");
        });

        test("removes a pending request or accepted friendship", async () => {
            await db.sendFriendRequest("user-1", "user-2");
            await db.removeFriendship("user-1", "user-2");
            await expect(db.getFriendStatus("user-1", "user-2")).resolves.toBe("none");

            await db.sendFriendRequest("user-1", "user-2");
            await db.acceptFriendRequest("user-2", "user-1");
            await db.removeFriendship("user-2", "user-1");
            await expect(db.getFriendStatus("user-1", "user-2")).resolves.toBe("none");
        });

        test("includes the friend's saved contact information", async () => {
            await db.saveContacts("user-2", {
                instagram: "jordan",
                discord: null,
                phone: null,
                snapchat: null,
            });
            await db.sendFriendRequest("user-1", "user-2");
            await db.acceptFriendRequest("user-2", "user-1");

            await expect(db.getFriends("user-1")).resolves.toMatchObject([
                { id: "user-2", contacts: { instagram: "jordan" } },
            ]);
        });
    });
});
