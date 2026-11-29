import ConnectionCard, { type ConnectionCardProps } from "./ConnectionCard";

export default function ConnectionGrid({ cards }: { cards: readonly ConnectionCardProps[] }) {
  return (
    <section
      aria-label="Connections"
      className="mx-auto grid w-full max-w-[778px] grid-cols-[repeat(auto-fit,minmax(min(100%,246px),246px))] justify-center gap-[20px]"
    >
      {cards.map((card) => <ConnectionCard key={card.platform} {...card} />)}
    </section>
  );
}
