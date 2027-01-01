import { useEffect, useRef } from "react";
import { REST_AFTER, createCursor, hotThing } from "./cursor.js";

// Draws the ring of cursor.js. It works outside React's drawing, and only while something moves.
export default function Cursor({ playing, still }) {
  const box = useRef(null);
  const film = useRef(playing);
  const look = useRef(null);

  useEffect(() => {
    const root = box.current.parentElement;
    const cursor = createCursor({ still });
    let frame = 0, last = 0, timer, target = null, inside = false;

    const wake = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(draw);
    };
    const show = () => {
      const { seen } = cursor.at();
      const gone = !seen || !inside || (film.current && cursor.resting(performance.now()));
      const thing = gone ? null : hotThing(target);
      const state = gone ? "hidden" : thing ? "focus" : "open";
      cursor.grip(thing);
      if (cursor.moving()) wake();
      if (box.current.dataset.state !== state) box.current.dataset.state = state;
      root.classList.toggle("intro--no-cursor", film.current && gone);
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
      if (e.pointerType !== "mouse") { onLeave(); return; }
      inside = true;
      target = e.target;
      cursor.move(e.clientX, e.clientY, performance.now());
      clearTimeout(timer);
      timer = setTimeout(show, REST_AFTER + 20);
      wake();
    };
    const onDown = (e) => { if (e.pointerType === "mouse" && e.button === 0) box.current.classList.add("intro-cursor--down"); };
    const onUp = () => box.current.classList.remove("intro-cursor--down");
    const onLeave = () => { inside = false; cursor.leave(); onUp(); show(); };

    // The picture finds out a moment later than the mouse what lies under it.
    const watch = new MutationObserver(show);
    watch.observe(root, { subtree: true, attributes: true, attributeFilter: ["class", "data-hot"] });
    look.current = show;
    show();
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerdown", onDown);
    for (const end of ["pointerup", "pointercancel", "blur"]) window.addEventListener(end, onUp);
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      watch.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      for (const end of ["pointerup", "pointercancel", "blur"]) window.removeEventListener(end, onUp);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [still]);
  useEffect(() => { film.current = playing; look.current?.(); }, [playing]);

  return (
    <div ref={box} className="intro-cursor" data-testid="intro-cursor" data-state="hidden" aria-hidden="true">
      <svg viewBox="-24 -24 48 48" width="48" height="48">
        <rect className="intro-cursor-shade" x="-15" y="-15" width="30" height="30" rx="15" pathLength="100" />
        <rect className="intro-cursor-ring" x="-15" y="-15" width="30" height="30" rx="15" pathLength="100" />
      </svg>
    </div>
  );
}
