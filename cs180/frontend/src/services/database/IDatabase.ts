import type {
    Profile,
    Course,
    Section,
    Meeting,
    StudentSection,
    Club,
    SectionResult,
    Contacts,
    ClubOption,
    FriendStatus,
    FriendRequest,
    Friend
} from "../types";



export interface IDatabase {
    // Profiles
    getProfile(userId: string): Promise<Profile | null>;
    getAllProfiles(): Promise<Profile[]>;
    createProfile(profile: Profile): Promise<Profile>;
    setAvatar(userId: string, image: Buffer): Promise<string>;
    setBanner(userId: string, image: Buffer): Promise<string>;


    //friends 

  
    sendFriendRequest(senderId: string, receiverId: string): Promise<void>;
    acceptFriendRequest(receiverId: string, senderId: string): Promise<void>;
    removeFriendship(userId: string, otherId: string): Promise<void>;
    getFriendStatus(userId: string, otherId: string): Promise<FriendStatus>;
    getIncomingRequests(userId: string): Promise<FriendRequest[]>;
    getFriends(userId: string): Promise<Friend[]>;
    declineFriendRequest(receiverId: string, senderId: string): Promise<void>;
    // Courses and sections
    searchSections(query: string): Promise<SectionResult[]>;
    getSectionCatalog(): Promise<SectionResult[]>;

    // Student schedules
    addSections(userId: string, sections: Pick<SectionResult, "term_code" | "crn">[]): Promise<void>;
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

    removeSections(userId: string, termCode: string, crns: string[]): Promise<void>;
    getMySections(userId: string): Promise<SectionResult[]>;

    // Clubs
    getAllClubs(): Promise<Club[]>;
    getClubOptions(): Promise<ClubOption[]>;
    getMyClubIds(userId: string): Promise<number[]>;
    getStudentIdsInCourse(courseCode: string): Promise<string[]>;
    getStudentIdsInClub(clubId: number): Promise<string[]>;
    setMyClubs(userId: string, clubIds: number[]): Promise<void>;
}
