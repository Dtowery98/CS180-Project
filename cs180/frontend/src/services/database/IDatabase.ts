import type {
    Profile,
    Course,
    Section,
    Meeting,
    StudentSection,
    Club,
    SectionResult,
    Contacts,
    ClubOption
} from "../types";

export interface IDatabase {
    // Profiles
    getProfile(userId: string): Promise<Profile | null>;
    getAllProfiles(): Promise<Profile[]>;
    createProfile(profile: Profile): Promise<Profile>;
    setAvatar(userId: string, image: Buffer): Promise<string>;

    // Courses and sections
    searchSections(query: string): Promise<SectionResult[]>;

    // Student schedules
    addSection(
        userId: string,
        termCode: string,
        crn: string
    ): Promise<void>;

        // Contact info
    getContacts(userId: string): Promise<Contacts | null>;
    saveContacts(userId: string, contacts: Contacts): Promise<void>;

    removeSection(
        userId: string,
        termCode: string,
        crn: string
    ): Promise<void>;

    getMySections(userId: string): Promise<SectionResult[]>;

    // Clubs
    getAllClubs(): Promise<Club[]>;
    getClubOptions(): Promise<ClubOption[]>;
    getMyClubIds(userId: string): Promise<number[]>;
    setMyClubs(userId: string, clubIds: number[]): Promise<void>;
}