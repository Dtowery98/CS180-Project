import { SupabaseDatabase } from "@/services/database/SupabaseDatabase";

const mockCreateClient = jest.fn();

jest.mock("@/utils/supabase/server", () => ({
    createClient: (...args: unknown[]) => mockCreateClient(...args),
}));

function makeQuery(result: { data?: unknown; error?: unknown } = { data: null, error: null }) {
    const query: Record<string, any> = {};
    for (const method of ["select", "eq", "or", "order", "limit", "insert", "update", "delete", "in", "upsert"]) {
        query[method] = jest.fn(() => query);
    }
    query.maybeSingle = jest.fn().mockResolvedValue(result);
    query.single = jest.fn().mockResolvedValue(result);
    query.then = (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
        Promise.resolve(result).then(resolve, reject);
    return query;
}

describe("SupabaseDatabase - core query behavior", () => {
    let db: SupabaseDatabase;

    beforeEach(() => {
        jest.clearAllMocks();
        db = new SupabaseDatabase();
    });

    test("gets a profile by ID", async () => {
        const profile = {
            id: "user-1",
            email: "student1@ucr.edu",
            full_name: "Alex Smith",
            avatar_url: null,
        };
        const query = makeQuery({ data: profile, error: null });
        mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(query) });

        await expect(db.getProfile("user-1")).resolves.toEqual(profile);
        expect(query.select).toHaveBeenCalledWith("*");
        expect(query.eq).toHaveBeenCalledWith("id", "user-1");
        expect(query.maybeSingle).toHaveBeenCalled();
    });

    test("throws when the profile query returns an error", async () => {
        const query = makeQuery({ data: null, error: new Error("query failed") });
        mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(query) });

        await expect(db.getProfile("user-1")).rejects.toThrow("query failed");
    });

    test("ignores duplicate section inserts but throws other insert errors", async () => {
        const duplicateQuery = makeQuery({ data: null, error: { code: "23505" } });
        mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(duplicateQuery) });

        await expect(db.addSection("user-1", "202640", "12345")).resolves.toBeUndefined();
        expect(duplicateQuery.insert).toHaveBeenCalledWith({
            student_id: "user-1",
            term_code: "202640",
            crn: "12345",
        });

        const failedQuery = makeQuery({ data: null, error: { code: "42501", message: "not allowed" } });
        mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(failedQuery) });

        await expect(db.addSection("user-1", "202640", "12345")).rejects.toMatchObject({
            code: "42501",
        });
    });

    test("does not contact Supabase when asked to remove an empty CRN list", async () => {
        await expect(db.removeSections("user-1", "202640", [])).resolves.toBeUndefined();
        expect(mockCreateClient).not.toHaveBeenCalled();
    });

    test("deletes only the authenticated student's selected term and CRNs", async () => {
        const query = makeQuery({ data: null, error: null });
        mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(query) });

        await expect(db.removeSections("user-1", "202640", ["12345", "23456"])).resolves.toBeUndefined();
        expect(query.delete).toHaveBeenCalled();
        expect(query.eq).toHaveBeenNthCalledWith(1, "student_id", "user-1");
        expect(query.eq).toHaveBeenNthCalledWith(2, "term_code", "202640");
        expect(query.in).toHaveBeenCalledWith("crn", ["12345", "23456"]);
    });

    test("saves contact information with the user's ID", async () => {
        const query = makeQuery({ data: null, error: null });
        mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(query) });
        const contacts = {
            instagram: "alex",
            discord: null,
            phone: null,
            snapchat: null,
        };

        await expect(db.saveContacts("user-1", contacts)).resolves.toBeUndefined();
        expect(query.upsert).toHaveBeenCalledWith(expect.objectContaining({
            id: "user-1",
            ...contacts,
        }));
    });

    test("throws if saving contacts fails", async () => {
        const query = makeQuery({ data: null, error: new Error("write failed") });
        mockCreateClient.mockResolvedValue({ from: jest.fn().mockReturnValue(query) });

        await expect(db.saveContacts("user-1", {
            instagram: null,
            discord: null,
            phone: null,
            snapchat: null,
        })).rejects.toThrow("write failed");
    });
});
