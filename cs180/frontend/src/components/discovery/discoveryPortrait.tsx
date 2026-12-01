import { useLayoutEffect, type ComponentProps } from "react";
import { animate, motion, motionValue, useMotionTemplate } from "motion/react";

const smallWidth = 24.416;
const largeWidth = 38.641;

export type PortraitSpot = { left: number; top: number; placeholder: string; big?: boolean };

function getPortraitWidth(spot: PortraitSpot) {
    return spot.big ? largeWidth : smallWidth;
}

export function DecorativePortrait({ spot, image }: { spot: PortraitSpot; image: string }) {
    return (
        <img
            aria-hidden="true"
            src={image}
            alt=""
            draggable={false}
            className="pointer-events-none absolute aspect-square rounded-full object-cover"
            style={{ left: `${spot.left}%`, top: `${spot.top}%`, width: `${getPortraitWidth(spot)}%` }}
        />
    );
}

function getPose(spot: PortraitSpot) {
    const width = getPortraitWidth(spot);
    return {
        x: spot.left + width / 2,
        // The circle pattern is taller than it is wide, but each portrait is square.
        y: spot.top,
        scale: width / smallWidth,
        ring: spot.big ? 1 : 0,
    };
}

export function createPortraitMotion(spot: PortraitSpot) {
    const pose = getPose(spot);
    return {
        x: motionValue(pose.x),
        y: motionValue(pose.y),
        scale: motionValue(pose.scale),
        ring: motionValue(pose.ring),
    };
}

type PortraitMotion = ReturnType<typeof createPortraitMotion>;
type AnimationChange = (delta: 1 | -1) => void;

function mix(from: number, to: number, progress: number) {
    return from + (to - from) * progress;
}

function animateToSpot(values: PortraitMotion, spot: PortraitSpot, reducedMotion: boolean, onAnimationChange: AnimationChange) {
    const target = getPose(spot);
    const start = { x: values.x.get(), y: values.y.get(), scale: values.scale.get(), ring: values.ring.get() };
    function update(x: number, y: number, scale: number, ring: number) {
        values.x.set(x);
        values.y.set(y);
        values.scale.set(scale);
        values.ring.set(ring);
    }

    if (reducedMotion) {
        update(target.x, target.y, target.scale, target.ring);
        return;
    }
    if (start.x === target.x && start.y === target.y && start.scale === target.scale && start.ring === target.ring) return;

    // Put the two control points on opposite sides of the chord between the
    // portraits. Pick the outer side relative to the middle of the circle.
    const dx = target.x - start.x;
    const dy = target.y - start.y;
    const distance = Math.hypot(dx, dy);
    const middleX = (start.x + target.x) / 2;
    const middleY = (start.y + target.y) / 2;
    const outward = Math.sign(-dy * (middleX - 47) + dx * (middleY - 36)) || Math.sign(dx || dy);
    const lane = (spot.big ? -1 : 1) * outward * Math.min(32, distance * 0.65) / (distance || 1);
    const halfWidth = smallWidth * (start.scale + target.scale) / 4;
    const controlX = Math.max(halfWidth, Math.min(100 - halfWidth, middleX - dy * lane));
    const controlY = Math.max(1, Math.min(70, middleY + dx * lane));

    let playing = true;
    function finish() {
        if (!playing) return;
        playing = false;
        onAnimationChange(-1);
    }

    onAnimationChange(1);
    const playback = animate(0, 1, {
        duration: 0.7,
        ease: [0.45, 0, 0.2, 1],
        onUpdate: (progress) => {
            const remaining = 1 - progress;
            const curve = 2 * remaining * progress;
            update(
                remaining ** 2 * start.x + curve * controlX + progress ** 2 * target.x,
                remaining ** 2 * start.y + curve * controlY + progress ** 2 * target.y,
                mix(start.scale, target.scale, progress),
                mix(start.ring, target.ring, progress),
            );
        },
        onComplete: finish,
    });
    return () => {
        playback.stop();
        finish();
    };
}

type DiscoveryPortraitProps = Pick<ComponentProps<"button">, "onClick" | "onPointerEnter" | "onPointerLeave" | "onFocus" | "onBlur"> & {
    name: string;
    image: string;
    spot: PortraitSpot;
    values: PortraitMotion;
    selected: boolean;
    showRing: boolean;
    reducedMotion: boolean;
    onAnimationChange: AnimationChange;
};

export default function DiscoveryPortrait({ name, image, spot, values, selected, showRing, reducedMotion, onAnimationChange, ...events }: DiscoveryPortraitProps) {
    const transform = useMotionTemplate`translate(calc(${values.x}cqw - ${smallWidth / 2}cqw), ${values.y}cqh) scale(${values.scale})`;
    useLayoutEffect(() => animateToSpot(values, spot, reducedMotion, onAnimationChange), [reducedMotion, spot, values, onAnimationChange]);

    return (
        <motion.button
            {...events}
            type="button"
            aria-label={`View ${name}'s schedule`}
            aria-pressed={selected}
            className="absolute left-0 top-0 aspect-square origin-top cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            style={{ transform, width: `${smallWidth}%`, zIndex: spot.big ? 2 : 1 }}
        >
            <img src={image} alt="" draggable={false} className="size-full rounded-full object-cover" />
            <motion.span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-full border-[max(1px,0.54cqw)] border-white" style={{ opacity: values.ring, visibility: showRing ? "visible" : "hidden" }} />
        </motion.button>
    );
}
