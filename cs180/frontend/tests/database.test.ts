import { FakeDatabase } from "@/services/database/FakeDatabase";

describe("Fake Database", () => {
    let db: FakeDatabase;

    beforeEach(() => {
        db = new FakeDatabase();
    });

    test("retrieves an existing profile", async () => {
        const profile = await db.getProfile("user-1");

        expect(profile).not.toBeNull();
    });

    test("returns null for a nonexistent profile", async () => {
        const profile = await db.getProfile("unknown-user");

        expect(profile).toBeNull();
    });

    test("retrieves all profiles", async () => {
        const profiles = await db.getAllProfiles();

        expect(profiles).toHaveLength(3);
    });

    test("creates a new profile", async () => {
        await db.createProfile({
            id: "user-4",
            email: "student4@ucr.edu",
            full_name: "Sam Student",
            avatar_url: null
            
        });

        const profile = await db.getProfile("user-4");

        expect(profile?.email).toBe("student4@ucr.edu");
    });

    test("prevents duplicate profile IDs", async () => {
        await expect(
            db.createProfile({
                avatar_url: null,
                id: "user-1",
                email: "another@ucr.edu",
                full_name: "Another Student",
                avatar_url: null
            })
        ).rejects.toThrow("Profile already exists");
    });

    test("searches for sections by course code", async () => {
        const results = await db.searchSections("CS010");

        expect(results).toHaveLength(2);
        expect(results[0].course_code).toBe("CS010");
        expect(results[0].courses?.title).toBe(
            "Introduction to Computer Science"
        );
    });

    test("includes meeting information in search results", async () => {
        const results = await db.searchSections("CS010");

        expect(results[0].meetings).toHaveLength(1);
        expect(results[0].meetings[0].building).toBe(
            "Winston Chung Hall"
        );
    });

    test("adds a section to a student's schedule", async () => {
        await db.addSection("user-2", "202640", "12345");

        const results = await db.getMySections("user-2");

        expect(results).toHaveLength(2);
    });

    test("does not add duplicate sections", async () => {
        await db.addSection("user-1", "202640", "12345");

        const results = await db.getMySections("user-1");

        expect(results).toHaveLength(2);
    });

    test("removes a section from a student's schedule", async () => {
        await db.removeSection("user-1", "202640", "12345");

        const results = await db.getMySections("user-1");

        expect(results).toHaveLength(1);
        expect(results[0].crn).toBe("23456");
    });

    test("returns a course when seacrching for specific class", async () => {
        const results = await db.searchSections("CS111");

        expect(results).toHaveLength(1);
    });

    test("returns courses when seacrching for classes", async () => {
        const results = await db.searchSections("CS");

        expect(results).toHaveLength(4);
    });

    test("returns an empty array when a course does not exist", async () => {
        const results = await db.searchSections("INVALID");

        expect(results).toHaveLength(0);
    });
    
    test("retrieves clubs", async () => {
        const clubs = await db.getAllClubs();

        expect(clubs.length).toBeGreaterThan(0);
        expect(clubs[0].name).toBe("Computer Science Club");
    });

    test("returns detached profile copies", async () => {
    const profile = await db.getProfile("user-1");
    profile!.full_name = "Changed";
    await expect(db.getProfile("user-1")).resolves.toMatchObject({ full_name: "Alex Smith" });
    const all = await db.getAllProfiles();
    all[0].full_name = "Changed again";
    await expect(db.getProfile("user-1")).resolves.toMatchObject({ full_name: "Alex Smith" });
  });

  test("sets avatar and rejects unknown profile", async () => {
    const url = await db.setAvatar("user-2", Buffer.from("image"));
    expect(url).toBe("fake://avatars/user-2.png");
    await expect(db.getProfile("user-2")).resolves.toMatchObject({ avatar_url: url });
    await expect(db.setAvatar("missing", Buffer.from("image"))).rejects.toThrow("Profile not found");
  });

  test("trims and case-folds section search; empty search returns all sections", async () => {
    await expect(db.searchSections(" cs010 ")).resolves.toHaveLength(2);
    await expect(db.searchSections("")).resolves.toHaveLength(5);
  });

  test("keeps schedules isolated by user and rejects unknown CRNs", async () => {
    await expect(db.getMySections("user-1")).resolves.toMatchObject([{ crn: "12345" }, { crn: "23456" }]);
    await expect(db.getMySections("user-2")).resolves.toMatchObject([{ crn: "34567" }]);
    await expect(db.addSection("user-1", "202640", "99999")).rejects.toThrow("Section does not exist");
  });

  test("does not duplicate a section and permits another user to save it", async () => {
    await db.addSection("user-1", "202640", "12345");
    await db.addSection("user-2", "202640", "12345");
    await expect(db.getMySections("user-1")).resolves.toHaveLength(2);
    await expect(db.getMySections("user-2")).resolves.toHaveLength(2);
  });

  test("removes only requested CRNs for the specified user", async () => {
    await db.removeSections("user-1", "202640", ["12345", "34567"]);
    await expect(db.getMySections("user-1")).resolves.toMatchObject([{ crn: "23456" }]);
    await expect(db.getMySections("user-2")).resolves.toMatchObject([{ crn: "34567" }]);
    await db.removeSections("user-2", "202640", []);
    await expect(db.getMySections("user-2")).resolves.toHaveLength(1);
  });

  test("returns cloned meeting day arrays", async () => {
    const first = await db.searchSections("CS010");
    first[0].meetings[0].days!.push("Sun");
    const second = await db.searchSections("CS010");
    expect(second[0].meetings[0].days).not.toContain("Sun");
  });

  test("returns cloned club categories and sorted options", async () => {
    const clubs = await db.getAllClubs();
    clubs[0].categories!.push("Injected");
    const fresh = await db.getAllClubs();
    expect(fresh[0].categories).not.toContain("Injected");
    const options = await db.getClubOptions();
    expect(options.map(x => x.name)).toEqual([...options.map(x => x.name)].sort((a,b) => a.localeCompare(b)));
  });

  test("replaces club selections, deduplicates IDs, and isolates users", async () => {
    await db.setMyClubs("user-1", [2, 1, 2]);
    await db.setMyClubs("user-2", [2]);
    await expect(db.getMyClubIds("user-1")).resolves.toEqual([2, 1]);
    await db.setMyClubs("user-1", [1]);
    await expect(db.getMyClubIds("user-1")).resolves.toEqual([1]);
    await expect(db.getMyClubIds("user-2")).resolves.toEqual([2]);
    await db.setMyClubs("user-1", []);
    await expect(db.getMyClubIds("user-1")).resolves.toEqual([]);
  });

  test("saves, retrieves, isolates, and overwrites contacts", async () => {
    const contacts = { instagram: "alex", discord: null, phone: null, snapchat: null };
    await expect(db.getContacts("user-1")).resolves.toBeNull();
    await db.saveContacts("user-1", contacts);
    await expect(db.getContacts("user-1")).resolves.toEqual(contacts);
    await expect(db.getContacts("user-2")).resolves.toBeNull();
    const changed = { instagram: null, discord: "new#1", phone: "555-123-4567", snapchat: null };
    await db.saveContacts("user-1", changed);
    await expect(db.getContacts("user-1")).resolves.toEqual(changed);
  });

  test("covers friend request lifecycle and directional statuses", async () => {
    await expect(db.getFriendStatus("user-1", "user-2")).resolves.toBe("none");
    await db.sendFriendRequest("user-1", "user-2");
    await expect(db.getFriendStatus("user-1", "user-2")).resolves.toBe("requested");
    await expect(db.getFriendStatus("user-2", "user-1")).resolves.toBe("incoming");
    await expect(db.getIncomingRequests("user-2")).resolves.toMatchObject([{ sender_id: "user-1", full_name: "Alex Smith" }]);
    await db.acceptFriendRequest("user-2", "user-1");
    await expect(db.getFriendStatus("user-1", "user-2")).resolves.toBe("friends");
    await expect(db.getFriends("user-1")).resolves.toMatchObject([{ id: "user-2", full_name: "Jordan Lee" }]);
    await db.removeFriendship("user-1", "user-2");
    await expect(db.getFriendStatus("user-1", "user-2")).resolves.toBe("none");
  });

  test("auto-accepts reverse requests and rejects self requests", async () => {
    await db.sendFriendRequest("user-2", "user-1");
    await db.sendFriendRequest("user-1", "user-2");
    await expect(db.getFriendStatus("user-1", "user-2")).resolves.toBe("friends");
    await expect(db.sendFriendRequest("user-1", "user-1")).rejects.toThrow("You can't friend yourself");
  });

  test("declines only pending requests", async () => {
    await db.sendFriendRequest("user-1", "user-2");
    await db.declineFriendRequest("user-2", "user-1");
    await expect(db.getFriendStatus("user-1", "user-2")).resolves.toBe("declined");
    await expect(db.getIncomingRequests("user-2")).resolves.toEqual([]);
    await db.sendFriendRequest("user-1", "user-3");
    await db.acceptFriendRequest("user-3", "user-1");
    await db.declineFriendRequest("user-3", "user-1");
    await expect(db.getFriendStatus("user-1", "user-3")).resolves.toBe("friends");
  });

  test("uses Unknown for deleted sender profiles and includes friend contacts", async () => {
    await db.sendFriendRequest("deleted-user", "user-2");
    await expect(db.getIncomingRequests("user-2")).resolves.toMatchObject([{ full_name: "Unknown", avatar_url: null }]);
    await db.saveContacts("user-2", { instagram: "jordan", discord: null, phone: null, snapchat: null });
    await db.acceptFriendRequest("user-2", "deleted-user");
    await expect(db.getFriends("deleted-user")).resolves.toMatchObject([{ id: "user-2", contacts: { instagram: "jordan" } }]);
  });
});