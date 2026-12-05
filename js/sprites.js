// Optional sprite override. If assets/manifest.json lists a sprite name -> file,
// render.js draws that image instead of the built-in vector placeholder.
// See assets/README.md for the list of supported names.
const imgs = {};

export const sprites = {
  get: (name) => imgs[name] || null,
  async load() {
    try {
      const r = await fetch(new URL('../assets/manifest.json', import.meta.url), { cache: 'no-cache' });
      if (!r.ok) return;
      const m = await r.json();
      await Promise.all(Object.entries(m).map(([name, file]) => new Promise((res) => {
        const im = new Image();
        im.onload = () => { imgs[name] = im; res(); };
        im.onerror = () => res();
        im.src = new URL('../assets/' + file, import.meta.url).href; // works from any page folder
      })));
    } catch (e) { /* no manifest: placeholders only */ }
  },
};
