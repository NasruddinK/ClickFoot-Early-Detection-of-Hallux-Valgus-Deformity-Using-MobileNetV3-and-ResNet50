/**
 * Image links used across the app. Swap any URL for your own (Unsplash, Pexels, your dataset, etc).
 * Wikimedia "Special:FilePath" links are stable redirects to the original Commons files.
 * Every image renders through <InteractiveImage>, which shows an animated gradient fallback
 * if a link fails, so a dead URL never breaks the layout.
 *
 * Credits (CC BY-SA): "Hallux Valgus-Aspect pré op décharge.JPG" – Dr Henri Lelièvre / Cyberprout (fr.wikipedia);
 * "Hammerzehen-vorher.jpg" – Wikimedia Commons contributors.
 */
const commons = (file: string, width = 900) =>
  `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=${width}`;

export const IMAGES = {
  bunionPhoto: commons('Hallux_Valgus-Aspect_pré_op_décharge.JPG'),
  bunionXray: commons('Hammerzehen-vorher.jpg'),
};

export const SECTION_IMAGES = {
  hero: IMAGES.bunionXray,
  definition: IMAGES.bunionPhoto,
  problems: IMAGES.bunionXray,
  questions: IMAGES.bunionPhoto,
  objectives: IMAGES.bunionXray,
  scope: IMAGES.bunionPhoto,
  significance: IMAGES.bunionXray,
  info: IMAGES.bunionPhoto,
  cta: IMAGES.bunionXray,
};
