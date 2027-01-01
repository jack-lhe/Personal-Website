import { useEffect, useLayoutEffect, useRef } from "react";
import { createCursor, hotThing } from "./cursor.js";

// Draws the ring of cursor.js. It works outside React's drawing, and only while something moves.
export default function Cursor({ playing, still }) {
  const box = useRef(null);
  const film = useRef(playing);

  useEffect(() => {
    const root = box.current.parentElement;
    const cursor = createCursor({ still });
    let frame = 0, last = 0, target = null, inside = false;

    const wake = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(draw);
    };
    const show = () => {
      if (film.current) return; // it fades out as it was
      const { seen } = cursor.at();
      const gone = !seen || !inside;
      const thing = gone ? null : hotThing(target);
      const state = gone ? "hidden" : thing ? "focus" : "open";
      cursor.grip(thing);
      if (cursor.moving()) wake();
      if (box.current.dataset.state !== state) box.current.dataset.state = state;
    };
    const draw = (now) => {
      cursor.step(Math.min(0.1, (now - last) / 1000));
      last = now;
      const { x, y, size } = cursor.at();
      box.current.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${size})`;
      show();
      frame = cursor.moving() ? requestAnimationFrame(draw) : 0;
    };
    const onMove = (e) => {
      if (film.current) return;
      if (e.pointerType !== "mouse") { onLeave(); return; }
      inside = true;
      target = e.target;
      cursor.move(e.clientX, e.clientY);
      wake();
    };
    const onDown = (e) => { if (e.pointerType === "mouse" && e.button === 0) box.current.classList.add("intro-cursor--down"); };
    const onUp = () => box.current.classList.remove("intro-cursor--down");
    const onLeave = () => { inside = false; cursor.leave(); onUp(); show(); };

    // The picture finds out a moment later than the mouse what lies under it.
    const watch = new MutationObserver(show);
    watch.observe(root, { subtree: true, attributes: true, attributeFilter: ["class", "data-hot"] });
    show();
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerdown", onDown);
    for (const end of ["pointerup", "pointercancel", "blur"]) window.addEventListener(end, onUp);
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      for (const end of ["pointerup", "pointercancel", "blur"]) window.removeEventListener(end, onUp);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [still]);
  // Before anything else changes: the scene stops marking things as clickable when the film starts.
  useLayoutEffect(() => {
    film.current = playing;
    box.current.parentElement.classList.toggle("intro--no-cursor", playing);
  }, [playing]);

  return (
    <div ref={box} className="intro-cursor" data-testid="intro-cursor" data-state="hidden" aria-hidden="true">
      <svg viewBox="-24 -24 48 48" width="48" height="48">
        <rect className="intro-cursor-shade" x="-8" y="-8" width="16" height="16" rx="8" pathLength="100" />
        <rect className="intro-cursor-ring" x="-8" y="-8" width="16" height="16" rx="8" pathLength="100" />
        <circle className="intro-cursor-point" r="2.3" />
      </svg>
    </div>
  );
}
