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
  bunionPhoto: require('../../assets/login.png'),
  bunionXray: require('../../assets/register.png'),
};

export const SECTION_IMAGES = {
  hero: require('../../assets/hero.png'),
  definition: require('../../assets/definition.png'),
  problems: require('../../assets/problems.png'),
  questions: require('../../assets/questions.png'),
  objectives: require('../../assets/objectives.png'),
  scope: require('../../assets/scope.png'),
  significance: require('../../assets/significance.png'),
  info: require('../../assets/info.png'),
  cta: require('../../assets/cta.png'),
};
