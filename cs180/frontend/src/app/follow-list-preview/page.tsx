import type { FollowCardProps } from "@/components/friendList/FollowCard";
import { FollowListPanel } from "@/components/friendList/friendList";

const profiles = [
  { id: "john-doe", name: "john doe", avatar: "01", banner: "minecraft-cat.jpg" },
  { id: "jasmine", name: "jasmine", avatar: "02", banner: "jasmine.jpg" },
  { id: "micah", name: "micah", avatar: "03", banner: "micah.png" },
  { id: "avery", name: "avery", avatar: "04", banner: "avery.png" },
  { id: "scotty", name: "scotty", avatar: "05", banner: "scotty.png" },
  { id: "joe-who", name: "joe who", avatar: "06", banner: "joe-who.png" },
  { id: "riley", name: "riley", avatar: "01", banner: "avery.png" },
  { id: "jordan", name: "jordan", avatar: "02", banner: "scotty.png" },
  { id: "casey", name: "casey", avatar: "03", banner: "joe-who.png" },
];

function buildFollowCards(people: readonly (typeof profiles)[number][]): FollowCardProps[] {
  return people.map(({ avatar, banner, ...person }) => ({
    ...person,
    avatar: `/Circular-visual-${avatar}.svg`,
    banner: `/follow-list/${banner}`,
    courses: ["CS180", "CS175"],
  }));
}

const cards = buildFollowCards(profiles);

export default function FollowListPreview() {
  return <FollowListPanel cards={cards} />;
}
