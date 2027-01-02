// Windows 95 did not fade: after the sign-in it drew an empty teal desktop, then each
// piece of it, one after another, some quickly and some after a pause for the disk. intro.css hides what a step has not reached yet.
export const DRAW = [0, 260, 350, 130, 400, 220]; // ms before: teal, wallpaper, taskbar, icons, first window, all
const BUSY_AFTER = 260; // the hourglass outlasts the drawing a little

// When each icon appears, in ms: column by column, in the uneven rhythm of a disk.
const GAPS = [16, 32, 16, 24, 16, 48, 16, 32, 16, 24, 32];
export function iconTimes(boxes) {
  const order = boxes.map((_, i) => i).sort((a, b) => (Math.abs(boxes[a].left - boxes[b].left) > 20 ? boxes[a].left - boxes[b].left : boxes[a].top - boxes[b].top));
  const times = [];
  let at = 0;
  order.forEach((icon, i) => {
    times[icon] = at;
    at += GAPS[i % GAPS.length];
  });
  return times;
}

// Returns a function that stops it and shows everything.
export function drawDesktop(el, bodyClass, onDone) {
  let timer;
  let step = 0;
  const finish = () => {
    delete el.dataset.draw;
    bodyClass.toggle("app-launching", false);
  };
  const next = () => {
    step += 1;
    if (step === DRAW.length - 1) {
      delete el.dataset.draw;
      timer = setTimeout(() => { finish(); onDone(); }, BUSY_AFTER);
      return;
    }
    el.dataset.draw = String(step);
    timer = setTimeout(next, DRAW[step + 1]);
  };
  const icons = [...el.querySelectorAll('[data-part="icons"] > *')];
  iconTimes(icons.map((icon) => icon.getBoundingClientRect())).forEach((ms, i) => icons[i].style.setProperty("--after", `${ms}ms`));
  el.dataset.draw = "0";
  bodyClass.toggle("app-launching", true);
  timer = setTimeout(next, DRAW[1]);
  return () => { clearTimeout(timer); finish(); };
}
