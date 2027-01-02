self.onmessage = async ({ data: { id, blob, options } }) => {
  try {
    const image = await createImageBitmap(blob, options);
    self.postMessage({ id, image }, [image]);
  } catch (e) {
    self.postMessage({ id, error: String(e?.message ?? e) });
  }
};
