import { TooltipProvider } from "@/components/ui/tooltip";
import FollowCard, { type FollowCardProps } from "./FollowCard";

export default function FollowGrid({ cards, query }: { cards: readonly FollowCardProps[]; query: string }) {
  return (
    <div className="grid w-[778px] grid-cols-[repeat(3,246px)] gap-5">
      <TooltipProvider delay={250}>
        {cards.map((card) => <FollowCard key={card.id} {...card} query={query} />)}
      </TooltipProvider>
    </div>
  );
}
