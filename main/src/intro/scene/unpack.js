// Unpacks pictures in a thread of its own. The browser does part of createImageBitmap in the
// thread that asks for it, and for pictures this large that would hold up the drawing.
let helper = null, lastId = 0;
const waiting = new Map();

function finish(id) {
  const job = waiting.get(id);
  waiting.delete(id);
  if (!waiting.size) { helper?.terminate(); helper = null; }
  return job;
}

function start() {
  const made = new Worker(new URL("./unpack.worker.js", import.meta.url), { type: "module" });
  made.onmessage = ({ data: { id, image, error } }) => {
    const job = finish(id);
    if (error) job.reject(new Error(error));
    else job.resolve(image);
  };
  made.onerror = () => { // it could not start: do everything here after all
    for (const id of [...waiting.keys()]) { const job = finish(id); createImageBitmap(job.blob, job.options).then(job.resolve, job.reject); }
  };
  return made;
}

export function unpack(blob, options) {
  try { helper ??= start(); } catch (e) { return createImageBitmap(blob, options); }
  lastId += 1;
  const id = lastId;
  return new Promise((resolve, reject) => {
    waiting.set(id, { blob, options, resolve, reject });
    helper.postMessage({ id, blob, options });
  });
}
