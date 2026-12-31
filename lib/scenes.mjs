import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/**
 * Plays a paused timeline from scene to scene. The scroll position only chooses the scene; the animation then runs to
 * its end at its own speed. `rests` holds the time where each scene is complete, and `sceneAt` receives the distance
 * scrolled, in screens, and the progress of the section.
 */
export function playScenes(trigger, line, { rests, sceneAt, speed }) {
  let current = 0, play;
  const choose = (self) => {
    const scene = gsap.utils.clamp(0, rests.length - 1, sceneAt((self.scroll() - self.start) / innerHeight, self.progress));
    if (scene === current) return;
    current = scene;
    play?.kill();
    play = gsap.to(line, { time: rests[scene], duration: Math.min(Math.abs(rests[scene] - line.time()) / speed, 2.4), ease: "sine.out" });
  };
  ScrollTrigger.create({ trigger, start: "top top", end: "bottom bottom", onUpdate: choose, onRefresh: choose });
  return () => play?.kill();
}
