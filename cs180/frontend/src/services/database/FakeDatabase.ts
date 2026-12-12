import type { IDatabase } from "./IDatabase";
import { fakeDiscoveryDemo } from "./fakeDiscoveryDemo";

import type {
    Profile,
    Course,
    Section,
    Meeting,
    StudentSection,
    Club,
    SectionResult,
    ClubOption,
    Contacts,
    ProfileContacts,
    FriendRequest,
    Friend,
    FriendStatus,
    FriendRequestRecord
} from "../types";

export class FakeDatabase implements IDatabase {
        private contacts = new Map<string, ProfileContacts>();

        private friendRequests: FriendRequestRecord[] = [];
    private profiles: Profile[] = [
        {
            id: "user-1",
            email: "student1@ucr.edu",
            full_name: "Alex Smith",
            avatar_url: null,
            banner_url: null
        },
        {
            id: "user-2",
            email: "student2@ucr.edu",
            full_name: "Jordan Lee",
            avatar_url: null,
            banner_url: null
        },
        {
            id: "user-3",
            email: "student3@ucr.edu",
            full_name: "Taylor Brown",
            avatar_url: null,
            banner_url: null
        }
    ];
    

    private courses: Course[] = [
        {
            course_code: "CS010",
            subject: "CS",
            course_number: "010",
            title: "Introduction to Computer Science",
            college: "College of Natural and Agricultural Sciences",
            department: "Computer Science",
            units_min: 4,
            units_max: 4,
            description: "Introduction to computer science concepts."
        },
        {
            course_code: "CS111",
            subject: "CS",
            course_number: "111",
            title: "Discrete Structures",
            college: "College of Natural and Agricultural Sciences",
            department: "Computer Science",
            units_min: 4,
            units_max: 4,
            description: "Discrete mathematics for computer science."
        },
        {
            course_code: "CS141",
            subject: "CS",
            course_number: "141",
            title: "Intermediate Data Structures and Algorithms",
            college: "College of Natural and Agricultural Sciences",
            department: "Computer Science",
            units_min: 4,
            units_max: 4,
            description: "Study of data structures and algorithms."
        },
        {
            course_code: "MATH009A",
            subject: "MATH",
            course_number: "009A",
            title: "First-Year Calculus",
            college: "College of Natural and Agricultural Sciences",
            department: "Mathematics",
            units_min: 4,
            units_max: 4,
            description: "Introduction to differential calculus."
        }
    ];

    private sections: Section[] = [
        {
            term_code: "202640",
            crn: "12345",
            course_code: "CS010",
            section: "001",
            class_type: "Lecture",
            instructors: "Professor Smith",
            units_min: 4,
            units_max: 4,
            capacity: 100,
            enrollment: 85,
            seats_available: 15,
            delivery_method: "In Person",
            is_linked: false,
            link_identifier: null
        },
        {
            term_code: "202640",
            crn: "12346",
            course_code: "CS010",
            section: "002",
            class_type: "Discussion",
            instructors: "TA Johnson",
            units_min: 4,
            units_max: 4,
            capacity: 30,
            enrollment: 25,
            seats_available: 5,
            delivery_method: "In Person",
            is_linked: false,
            link_identifier: null
        },
        {
            term_code: "202640",
            crn: "23456",
            course_code: "CS111",
            section: "001",
            class_type: "Lecture",
            instructors: "Professor Williams",
            units_min: 4,
            units_max: 4,
            capacity: 120,
            enrollment: 110,
            seats_available: 10,
            delivery_method: "In Person",
            is_linked: false,
            link_identifier: null
        },
        {
            term_code: "202640",
            crn: "34567",
            course_code: "CS141",
            section: "001",
            class_type: "Lecture",
            instructors: "Professor Brown",
            units_min: 4,
            units_max: 4,
            capacity: 90,
            enrollment: 90,
            seats_available: 0,
            delivery_method: "In Person",
            is_linked: false,
            link_identifier: null
        },
        {
            term_code: "202640",
            crn: "45678",
            course_code: "MATH009A",
            section: "001",
            class_type: "Lecture",
            instructors: "Professor Davis",
            units_min: 4,
            units_max: 4,
            capacity: 150,
            enrollment: 130,
            seats_available: 20,
            delivery_method: "In Person",
            is_linked: false,
            link_identifier: null
        }
    ];

    private meetings: Meeting[] = [
        {
            id: 1,
            term_code: "202640",
            crn: "12345",
            meeting_number: 1,
            meeting_type: "Lecture",
            days: ["Mon", "Wed", "Fri"],
            start_time: "09:00:00",
            end_time: "09:50:00",
            start_date: "2026-09-24",
            end_date: "2026-12-04",
            building: "Winston Chung Hall",
            room: "205"
        },
        {
            id: 2,
            term_code: "202640",
            crn: "12346",
            meeting_number: 1,
            meeting_type: "Discussion",
            days: ["Tue"],
            start_time: "10:00:00",
            end_time: "10:50:00",
            start_date: "2026-09-24",
            end_date: "2026-12-04",
            building: "Winston Chung Hall",
            room: "100"
        },
        {
            id: 3,
            term_code: "202640",
            crn: "23456",
            meeting_number: 1,
            meeting_type: "Lecture",
            days: ["Mon", "Wed"],
            start_time: "12:00:00",
            end_time: "13:20:00",
            start_date: "2026-09-24",
            end_date: "2026-12-04",
            building: "Bourns Hall",
            room: "112"
        },
        {
            id: 4,
            term_code: "202640",
            crn: "34567",
            meeting_number: 1,
            meeting_type: "Lecture",
            days: ["Tue", "Thu"],
            start_time: "14:00:00",
            end_time: "15:20:00",
            start_date: "2026-09-24",
            end_date: "2026-12-04",
            building: "Winston Chung Hall",
            room: "138"
        },
        {
            id: 5,
            term_code: "202640",
            crn: "45678",
            meeting_number: 1,
            meeting_type: "Lecture",
            days: ["Mon", "Wed", "Fri"],
            start_time: "11:00:00",
            end_time: "11:50:00",
            start_date: "2026-09-24",
            end_date: "2026-12-04",
            building: "Skye Hall",
            room: "100"
        }
    ];

    private studentSections: StudentSection[] = [
        {
            student_id: "user-1",
            term_code: "202640",
            crn: "12345"
        },
        {
            student_id: "user-1",
            term_code: "202640",
            crn: "23456"
        },
        {
            student_id: "user-2",
            term_code: "202640",
            crn: "34567"
        }
    ];
    
 private studentClubs: { student_id: string; club_id: number }[] = [];

    private clubs: Club[] = [
        {
            id: 1,
            name: "Computer Science Club",
            organization_type: "Registered Student Organization",
            categories: ["Technology", "Academic"],
            meeting_schedule: "Weds at 6 PM",
            meeting_frequency: "Weekly",
            meeting_notes: "Check the club website for room updates.",
            summary: "A club for students interested in computer science.",
            description: "Work on projects, meet other CS students, and attend technical events.",
            email: "csclub@example.com",
            website: "https://example.com",
            instagram: "@ucrcsclub",
            profile_url: null
        },
        {
            id: 2,
            name: "Game Development Club",
            organization_type: "Registered Student Organization",
            categories: ["Gaming", "Technology"],
            meeting_schedule: "Thus at 5 PM",
            meeting_frequency: "Weekly",
            meeting_notes: null,
            summary: "A community for game developers.",
            description: "Learn game development and collaborate on games.",
            email: "gamedev@example.com",
            website: null,
            instagram: "@ucrgamedev",
            profile_url: null
        }
    ];

    // -------------------------
    // PROFILE METHODS
    // -------------------------

    constructor() {
        if (!fakeDiscoveryDemo) return;
        const created_at = new Date().toISOString();
        this.friendRequests.push(
            { sender_id: "user-1", receiver_id: "demo-00001", status: "accepted", created_at },
            { sender_id: "demo-00002", receiver_id: "user-1", status: "pending", created_at },
            { sender_id: "user-1", receiver_id: "demo-00003", status: "pending", created_at },
        );
    }

    private findProfile(userId: string) {
        return this.profiles.find((profile) => profile.id === userId) ?? fakeDiscoveryDemo?.byId.get(userId)?.profile;
    }

    async getProfile(userId: string): Promise<Profile | null> {
        const profile = this.findProfile(userId);
        return profile ? { ...profile } : null;
    }

    async getAllProfiles(): Promise<Profile[]> {
        return this.profiles.map(profile => ({ ...profile }));
    }

    async createProfile(profile: Profile): Promise<Profile> {
        const alreadyExists = this.profiles.some(
            existing => existing.id === profile.id
        );

        if (alreadyExists) {
            throw new Error("Profile already exists");
        }

        this.profiles.push({ ...profile });

        return { ...profile };
    }

        async setAvatar(userId: string, image: Buffer): Promise<string> {
        const profile = this.profiles.find(p => p.id === userId);
        if (!profile) throw new Error("Profile not found");

        // No real storage in tests: just record a pretend address
        const url = `fake://avatars/${userId}.png`;
        profile.avatar_url = url;
        return url;
    }

        async setBanner(userId: string, image: Buffer): Promise<string> {
        const profile = this.profiles.find(p => p.id === userId);
        if (!profile) throw new Error("Profile not found");

        const url = `fake://banners/${userId}.png`;
        profile.banner_url = url;
        return url;
    }

    // -------------------------
    // SECTION SEARCH
    // -------------------------

    private buildSectionResult(section: Section): SectionResult {
        const course = this.courses.find(
            course => course.course_code === section.course_code
        );

        const sectionMeetings = this.meetings
            .filter(
                meeting =>
                    meeting.term_code === section.term_code &&
                    meeting.crn === section.crn
            )
            .map(meeting => ({
                days: meeting.days ? [...meeting.days] : null,
                start_time: meeting.start_time,
                end_time: meeting.end_time,
                building: meeting.building,
                room: meeting.room
            }));

        return {
            term_code: section.term_code,
            crn: section.crn,
            course_code: section.course_code,
            section: section.section,
            class_type: section.class_type,
            instructors: section.instructors,
            link_identifier: section.link_identifier,
            courses: course ? { title: course.title } : null,
            meetings: sectionMeetings
        };
    }

    async searchSections(query: string): Promise<SectionResult[]> {
        const normalizedQuery = query.trim().toLowerCase();

        return this.sections
            .filter(section =>
                section.course_code.toLowerCase().includes(normalizedQuery)
            )
            .slice(0, 100)
            .map(section => this.buildSectionResult(section));
    }

    async getSectionCatalog(): Promise<SectionResult[]> {
        return this.sections.map((section) => this.buildSectionResult(section))
            .sort((a, b) => a.course_code.localeCompare(b.course_code));
    }

    async addSections(userId: string, sections: Pick<SectionResult, "term_code" | "crn">[]): Promise<void> {
        for (const item of sections) {
            if (!this.sections.some((section) => section.term_code === item.term_code && section.crn === item.crn)) {
                throw new Error("Section does not exist");
            }
        }
        // addSection updates the in-memory records synchronously and ignores duplicates.
        await Promise.all(sections.map((section) => this.addSection(userId, section.term_code, section.crn)));
    }

    // -------------------------
    // STUDENT SCHEDULE METHODS
    // -------------------------

    async addSection(
        userId: string,
        termCode: string,
        crn: string
    ): Promise<void> {

        const sectionExists = this.sections.some(
            section =>
                section.term_code === termCode &&
                section.crn === crn
        );

        if (!sectionExists) {
            throw new Error("Section does not exist");
        }

        const alreadyAdded = this.studentSections.some(
            saved =>
                saved.student_id === userId &&
                saved.term_code === termCode &&
                saved.crn === crn
        );

        // Don't add duplicates.
        if (alreadyAdded) {
            return;
        }

        this.studentSections.push({
            student_id: userId,
            term_code: termCode,
            crn: crn
        });
    }

    async removeSection(
        userId: string,
        termCode: string,
        crn: string
    ): Promise<void> {
        await this.removeSections(userId, termCode, [crn]);
    }

    async removeSections(userId: string, termCode: string, crns: string[]): Promise<void> {
        const removedCrns = new Set(crns);
        this.studentSections = this.studentSections.filter(
            saved =>
                !(
                    saved.student_id === userId &&
                    saved.term_code === termCode &&
                    removedCrns.has(saved.crn)
                )
        );
    }

    async getMySections(userId: string): Promise<SectionResult[]> {
        const demoStudent = fakeDiscoveryDemo?.byId.get(userId);
        if (demoStudent) {
            return this.sections.filter(({ course_code }) => course_code === demoStudent.courseCode)
                .map((section) => this.buildSectionResult(section));
        }
        const savedSections = this.studentSections.filter(
            saved => saved.student_id === userId
        );

        return savedSections
            .map(saved =>
                this.sections.find(
                    section =>
                        section.term_code === saved.term_code &&
                        section.crn === saved.crn
                )
            )
            .filter((section): section is Section => section !== undefined)
            .map(section => this.buildSectionResult(section));
    }

    // -------------------------
    // CLUB METHODS
    // -------------------------

    async getAllClubs(): Promise<Club[]> {
        return this.clubs.map(club => ({
            ...club,
            categories: club.categories ? [...club.categories] : null
        }));
        
    }

    async getClubOptions(): Promise<ClubOption[]> {
        return this.clubs
            .map(club => ({ id: club.id, name: club.name.trim() }))
            .sort((a, b) => a.name.localeCompare(b.name));
    }

    async getStudentIdsInCourse(courseCode: string): Promise<string[]> {
        const ids: string[] = [];
        for (const profile of this.profiles) {
            const sections = await this.getMySections(profile.id);
            if (sections.some((s) => s.course_code === courseCode)) ids.push(profile.id);
        }
        for (const student of fakeDiscoveryDemo?.students ?? []) {
            if (student.courseCode === courseCode) ids.push(student.card.id);
        }
        return ids;
    }

    async getStudentIdsInClub(clubId: number): Promise<string[]> {
        const ids: string[] = [];
        for (const profile of this.profiles) {
            if ((await this.getMyClubIds(profile.id)).includes(clubId)) ids.push(profile.id);
        }
        for (const student of fakeDiscoveryDemo?.students ?? []) {
            if (student.clubIds.includes(clubId)) ids.push(student.card.id);
        }
        return ids;
    }

    async getMyClubIds(userId: string): Promise<number[]> {
        const demoStudent = fakeDiscoveryDemo?.byId.get(userId);
        if (demoStudent) return [...demoStudent.clubIds];
        return this.studentClubs
            .filter(row => row.student_id === userId)
            .map(row => row.club_id);
    }

    async setMyClubs(userId: string, clubIds: number[]): Promise<void> {
        this.studentClubs = this.studentClubs.filter(row => row.student_id !== userId);
        for (const clubId of new Set(clubIds)) {
            this.studentClubs.push({ student_id: userId, club_id: clubId });
        }
    }

    //contacts 
    async getContacts(userId: string): Promise<Contacts | null> {
        const row = this.contacts.get(userId);
        if (!row) return null;

        const { instagram, discord, phone, snapchat } = row;
        return { instagram, discord, phone, snapchat };
    }

    async saveContacts(userId: string, contacts: Contacts): Promise<void> {
        this.contacts.set(userId, {
            id: userId,
            ...contacts,
            updated_at: new Date().toISOString(),
        });
    }
    
// friend requests 
        private findPair(a: string, b: string) {
        return this.friendRequests.find(
            (r) => (r.sender_id === a && r.receiver_id === b) || (r.sender_id === b && r.receiver_id === a)
        );
    }

    async sendFriendRequest(senderId: string, receiverId: string): Promise<void> {
        if (senderId === receiverId) throw new Error("You can't friend yourself");
        const existing = this.findPair(senderId, receiverId);
        if (!existing) {
            this.friendRequests.push({ sender_id: senderId, receiver_id: receiverId, status: "pending", created_at: new Date().toISOString() });
        } else if (existing.sender_id === receiverId && existing.status === "pending") {
            existing.status = "accepted"; // they asked you first: adding back accepts
        }
    }

    async acceptFriendRequest(receiverId: string, senderId: string): Promise<void> {
        const request = this.friendRequests.find((r) => r.sender_id === senderId && r.receiver_id === receiverId);
        if (request) request.status = "accepted";
    }

    async removeFriendship(userId: string, otherId: string): Promise<void> {
        const pair = this.findPair(userId, otherId);
        this.friendRequests = this.friendRequests.filter((r) => r !== pair);
    }

    async getFriendStatus(userId: string, otherId: string): Promise<FriendStatus> {
        const request = this.findPair(userId, otherId);

        if (!request) return "none";
        if (request.status === "accepted") return "friends";
        if (request.status === "declined") return "declined";

        return request.sender_id === userId ? "requested" : "incoming";
    }

    async getIncomingRequests(userId: string): Promise<FriendRequest[]> {
        return this.friendRequests
            .filter((r) => r.receiver_id === userId && r.status === "pending")
            .map((r) => {
                const sender = this.findProfile(r.sender_id);
                return {
                    sender_id: r.sender_id,
                    full_name: sender?.full_name ?? "Unknown",
                    avatar_url: sender?.avatar_url ?? null,
                    created_at: r.created_at,
                };
            });
    }

    async getFriends(userId: string): Promise<Friend[]> {
        return this.friendRequests
            .filter((r) => r.status === "accepted" && (r.sender_id === userId || r.receiver_id === userId))
            .map((r) => (r.sender_id === userId ? r.receiver_id : r.sender_id))
            .map((id) => {
                const profile = this.findProfile(id);
                return {
                    id,
                    full_name: profile?.full_name ?? "Unknown",
                    avatar_url: profile?.avatar_url ?? null,
                    banner_url: profile?.banner_url ?? null,
                    contacts: this.contacts.get(id) ?? null,
                };
            });
    }

    async declineFriendRequest(receiverId: string, senderId: string): Promise<void> {
        const request = this.friendRequests.find(
            (r) => r.sender_id === senderId && r.receiver_id === receiverId
        );

        if (request?.status === "pending") {
            request.status = "declined";
        }
    }
}


     
