import { SupabaseDatabase } from "@/services/database/SupabaseDatabase";

const mockCreateClient = jest.fn();
jest.mock("../src/utils/supabase/server", () => ({ createClient: () => mockCreateClient() }));

function query(result: { data?: any; error?: any } = { data: null, error: null }) {
  const q: any = {};
  for (const method of ["select","eq","or","order","limit","insert","update","delete","in","not","upsert","ilike"]) q[method] = jest.fn(() => q);
  q.maybeSingle = jest.fn().mockResolvedValue(result);
  q.single = jest.fn().mockResolvedValue(result);
  q.then = (resolve: any, reject: any) => Promise.resolve(result).then(resolve, reject);
  return q;
}

describe("SupabaseDatabase core operations", () => {
  let db: SupabaseDatabase;
  beforeEach(() => { jest.clearAllMocks(); db = new SupabaseDatabase(); });

  test("gets a profile by ID and propagates read errors", async () => {
    const profile = { id: "u1", email: "a@ucr.edu", full_name: "Alex", avatar_url: null };
    const q = query({ data: profile, error: null });
    mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(q) });
    await expect(db.getProfile("u1")).resolves.toEqual(profile);
    expect(q.eq).toHaveBeenCalledWith("id", "u1");

    const failed = query({ data: null, error: new Error("read failed") });
    mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(failed) });
    await expect(db.getProfile("u1")).rejects.toThrow("read failed");
  });

  test("gets all profiles and creates a profile", async () => {
    const rows = [{ id: "u1" }];
    const listQuery = query({ data: rows, error: null });
    mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(listQuery) });
    await expect(db.getAllProfiles()).resolves.toEqual(rows);

    const profile = { id: "u2", email: "b@ucr.edu", full_name: "Jordan", avatar_url: null };
    const insertQuery = query({ data: profile, error: null });
    mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(insertQuery) });
    await expect(db.createProfile(profile)).resolves.toEqual(profile);
    expect(insertQuery.insert).toHaveBeenCalledWith(profile);
    expect(insertQuery.single).toHaveBeenCalled();
  });

  test("normalizes section query and limits result count", async () => {
    const q = query({ data: [], error: null });
    mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(q) });
    await expect(db.searchSections(" cs010 ")).resolves.toEqual([]);
    expect(q.eq).toHaveBeenCalledWith("term_code", "202710");
    expect(q.ilike).toHaveBeenCalledWith("course_code", "%cs 010%");
    expect(q.order).toHaveBeenCalledWith("course_code");
    expect(q.limit).toHaveBeenCalledWith(100);
  });

  test("inserts sections and ignores only duplicate-key errors", async () => {
    const q = query({ data: null, error: null });
    mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(q) });
    await db.addSection("u1", "202710", "12345");
    expect(q.insert).toHaveBeenCalledWith({ student_id: "u1", term_code: "202710", crn: "12345" });

    mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(query({ error: { code: "23505" } })) });
    await expect(db.addSection("u1", "202710", "12345")).resolves.toBeUndefined();
    mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(query({ error: { code: "42501" } })) });
    await expect(db.addSection("u1", "202710", "12345")).rejects.toMatchObject({ code: "42501" });
  });

  test("does not connect for empty removals and filters deletion by user, term, and CRNs", async () => {
    await db.removeSections("u1", "202710", []);
    expect(mockCreateClient).not.toHaveBeenCalled();

    const q = query();
    mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(q) });
    await db.removeSections("u1", "202710", ["12345", "23456"]);
    expect(q.eq).toHaveBeenNthCalledWith(1, "student_id", "u1");
    expect(q.eq).toHaveBeenNthCalledWith(2, "term_code", "202710");
    expect(q.in).toHaveBeenCalledWith("crn", ["12345", "23456"]);
  });

  test("loads saved sections for only the requested student", async () => {
    const q = query({ data: [{ sections: { crn: "12345" } }], error: null });
    mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(q) });
    await expect(db.getMySections("u1")).resolves.toEqual([{ crn: "12345" }]);
    expect(q.eq).toHaveBeenCalledWith("student_id", "u1");
  });

  test("gets clubs and trims names in club options", async () => {
    const clubsQuery = query({ data: [{ id: 1, name: "CS Club" }], error: null });
    mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(clubsQuery) });
    await expect(db.getAllClubs()).resolves.toEqual([{ id: 1, name: "CS Club" }]);

    const optionsQuery = query({ data: [{ id: 1, name: " CS Club " }], error: null });
    mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(optionsQuery) });
    await expect(db.getClubOptions()).resolves.toEqual([{ id: 1, name: "CS Club" }]);
  });

  test("gets club IDs and replaces selections with unique IDs", async () => {
    const idsQuery = query({ data: [{ club_id: 2 }, { club_id: 1 }], error: null });
    mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(idsQuery) });
    await expect(db.getMyClubIds("u1")).resolves.toEqual([2, 1]);
    expect(idsQuery.eq).toHaveBeenCalledWith("student_id", "u1");

    const del = query();
    const ins = query();
    mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValueOnce(ins).mockReturnValueOnce(del) });
    await db.setMyClubs("u1", [2, 1, 2]);
    expect(ins.upsert).toHaveBeenCalledWith(
      [{ student_id: "u1", club_id: 2 }, { student_id: "u1", club_id: 1 }],
      { onConflict: "student_id,club_id", ignoreDuplicates: true },
    );
    expect(del.not).toHaveBeenCalledWith("club_id", "in", "(2,1)");
  });

  test("clears clubs without inserting an empty array and propagates delete errors", async () => {
    const del = query();
    const from = jest.fn().mockReturnValue(del);
    mockCreateClient.mockResolvedValue({ from });
    await db.setMyClubs("u1", []);
    expect(from).toHaveBeenCalledTimes(1);

    mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(query({ error: new Error("delete failed") })) });
    await expect(db.setMyClubs("u1", [1])).rejects.toThrow("delete failed");
  });

  test("upserts and reads contacts; propagates write failures", async () => {
    const contacts = { instagram: "alex", discord: null, phone: null, snapchat: null };
    const upsert = query();
    mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(upsert) });
    await db.saveContacts("u1", contacts);
    expect(upsert.upsert).toHaveBeenCalledWith(expect.objectContaining({ id: "u1", ...contacts }));

    const read = query({ data: contacts, error: null });
    mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(read) });
    await expect(db.getContacts("u1")).resolves.toEqual(contacts);
    expect(read.eq).toHaveBeenCalledWith("id", "u1");

    mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(query({ error: new Error("upsert failed") })) });
    await expect(db.saveContacts("u1", contacts)).rejects.toThrow("upsert failed");
  });

    test("creates friend requests, tolerates duplicates, and checks reverse requests", async () => {
        // CASE 1: No reverse request exists, so insert a new request.
        const reverseLookup = query({ data: null, error: null });
        const insert = query({ data: null, error: null });

        mockCreateClient.mockResolvedValue({
        from: jest.fn()
            .mockReturnValueOnce(reverseLookup)
            .mockReturnValueOnce(insert),
        });

        await db.sendFriendRequest("u1", "u2");

        expect(reverseLookup.eq).toHaveBeenNthCalledWith(1, "sender_id", "u2");
        expect(reverseLookup.eq).toHaveBeenNthCalledWith(2, "receiver_id", "u1");
        expect(insert.insert).toHaveBeenCalledWith({
        sender_id: "u1",
        receiver_id: "u2",
        });

        // CASE 2: No reverse request exists, but the insert is a duplicate.
        const reverseLookupDuplicate = query({ data: null, error: null });
        const duplicateInsert = query({
        data: null,
        error: { code: "23505" },
        });

        mockCreateClient.mockResolvedValue({
        from: jest.fn()
            .mockReturnValueOnce(reverseLookupDuplicate)
            .mockReturnValueOnce(duplicateInsert),
        });

        await expect(
        db.sendFriendRequest("u1", "u2")
        ).resolves.toBeUndefined();

        // CASE 3: The other person already sent a pending request.
        // Sending a request back should accept their request.
        const reverse = query({
        data: { status: "pending" },
        error: null,
        });
        const accept = query();

        mockCreateClient.mockResolvedValue({
        from: jest.fn()
            .mockReturnValueOnce(reverse)
            .mockReturnValueOnce(accept),
        });

        await db.sendFriendRequest("u1", "u2");

        expect(accept.update).toHaveBeenCalledWith({
        status: "accepted",
        });
    });

  test("propagates errors from reverse-request lookup", async () => {
    mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(query({ error: new Error("lookup failed") })) });
    await expect(db.sendFriendRequest("u1", "u2")).rejects.toThrow("lookup failed");
  });

  test("accepts requests, removes pairs in either direction, and maps statuses", async () => {
    const accept = query();
    mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(accept) });
    await db.acceptFriendRequest("u2", "u1");
    expect(accept.update).toHaveBeenCalledWith({ status: "accepted" });

    const remove = query();
    mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(remove) });
    await db.removeFriendship("u1", "u2");
    expect(remove.or).toHaveBeenCalledWith("and(sender_id.eq.u1,receiver_id.eq.u2),and(sender_id.eq.u2,receiver_id.eq.u1)");

    for (const [data, expected] of [
      [null, "none"],
      [{ sender_id: "u1", status: "accepted" }, "friends"],
      [{ sender_id: "u1", status: "pending" }, "requested"],
      [{ sender_id: "u2", status: "pending" }, "incoming"],
    ] as const) {
      mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(query({ data, error: null })) });
      await expect(db.getFriendStatus("u1", "u2")).resolves.toBe(expected);
    }
  });

  test("maps incoming requests and missing sender joins", async () => {
    const q = query({ data: [{ sender_id: "u2", created_at: "2026-12-01", sender: null }], error: null });
    mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(q) });
    await expect(db.getIncomingRequests("u1")).resolves.toEqual([
      { sender_id: "u2", full_name: "Unknown", avatar_url: null, created_at: "2026-12-01" },
    ]);
  });

  test("returns no friends without extra queries when no accepted requests exist", async () => {
    const from = jest.fn().mockReturnValue(query({ data: [], error: null }));
    mockCreateClient.mockResolvedValue({ from });
    await expect(db.getFriends("u1")).resolves.toEqual([]);
    expect(from).toHaveBeenCalledTimes(1);
  });

  test("joins friend profiles with optional contact rows", async () => {
    const requests = query({ data: [{ sender_id: "u1", receiver_id: "u2" }], error: null });
    const profiles = query({ data: [{ id: "u2", full_name: "Jordan", avatar_url: null }], error: null });
    const contacts = query({ data: [{ id: "u2", instagram: "jordan", discord: null, phone: null, snapchat: null }], error: null });
    mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValueOnce(requests).mockReturnValueOnce(profiles).mockReturnValueOnce(contacts) });
    await expect(db.getFriends("u1")).resolves.toEqual([
      { id: "u2", full_name: "Jordan", avatar_url: null, contacts: { instagram: "jordan", discord: null, phone: null, snapchat: null } },
    ]);
  });

  test("uploads avatar then updates the profile URL", async () => {
    const upload = jest.fn().mockResolvedValue({ error: null });
    const getPublicUrl = jest.fn().mockReturnValue({ data: { publicUrl: "https://cdn.test/avatar.png" } });
    const update = query();
    mockCreateClient.mockResolvedValue({
      storage: { from: jest.fn().mockReturnValue({ upload, getPublicUrl }) },
      from: jest.fn().mockReturnValue(update),
    });
    const url = await db.setAvatar("u1", Buffer.from("image"));
    expect(upload).toHaveBeenCalledWith("u1/avatar.png", expect.any(Buffer), { contentType: "image/png", upsert: true });
    expect(url).toMatch(/^https:\/\/cdn\.test\/avatar\.png\?v=\d+$/);
    expect(update.update).toHaveBeenCalledWith({ avatar_url: url });
    expect(update.eq).toHaveBeenCalledWith("id", "u1");
  });

  test("does not update profile if avatar upload fails", async () => {
    const upload = jest.fn().mockResolvedValue({ error: new Error("upload failed") });
    const from = jest.fn();
    mockCreateClient.mockResolvedValue({ storage: { from: jest.fn().mockReturnValue({ upload }) }, from });
    await expect(db.setAvatar("u1", Buffer.from("image"))).rejects.toThrow("upload failed");
    expect(from).not.toHaveBeenCalled();
  });
});
