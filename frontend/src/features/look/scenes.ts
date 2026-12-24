import { ATLAS_PATH, ATLAS_T, DISC_PATH, DISC_T } from '../../components/icons/classicalArt'

/** One drawing of a scene: x, y its centre (%) on wide screens and xm, ym on tall ones; w its longest side in scene units. */
export interface Piece { src: string; ratio: number; x: number; y: number; xm: number; ym: number; w: number }

const figure = (d: string, t: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="10 0 44 64"><path d="${d}" transform="${t}" fill-rule="evenodd"/></svg>`)}`

/** Generated from the processed engravings (public domain or CC0, see ART_CREDITS); positions chosen per scene. */
export const SCENES: Record<string, Piece[]> = {
  BG_CLASSIC: [
    { src: '/bg/classic-apollo.webp', ratio: 0.6673, x: 19, y: 58, xm: 64, ym: 70, w: 0.92 },
    { src: '/bg/classic-athene.webp', ratio: 0.5509, x: 84, y: 30, xm: 26, ym: 24, w: 0.6 },
  ],
  BG_TECH: [
    { src: '/bg/tech-math.webp', ratio: 1.423, x: 27, y: 60, xm: 50, ym: 27, w: 1.0 },
    { src: '/bg/phonograph.webp', ratio: 0.6721, x: 82, y: 58, xm: 70, ym: 74, w: 0.95 },
    { src: '/bg/edison-lamp.webp', ratio: 0.5533, x: 56, y: 18, xm: 22, ym: 76, w: 0.5 },
  ],
  BG_HEALTH: [
    { src: '/bg/health-rod.webp', ratio: 0.36, x: 80, y: 52, xm: 74, ym: 60, w: 0.95 },
    { src: '/bg/health-microscope.webp', ratio: 0.6573, x: 20, y: 60, xm: 28, ym: 26, w: 0.55 },
  ],
  BG_LAW: [
    { src: '/bg/justice.webp', ratio: 0.5585, x: 76, y: 55, xm: 56, ym: 62, w: 1.1 },
  ],
  BG_EDUCATION: [
    { src: '/bg/edu-globe.webp', ratio: 0.8436, x: 76, y: 55, xm: 56, ym: 62, w: 1.02 },
  ],
  BG_ENGINEERING: [
    { src: '/bg/eng-gears.webp', ratio: 1.5152, x: 24, y: 60, xm: 56, ym: 68, w: 0.95 },
    { src: '/bg/eng-bridge.webp', ratio: 2.0258, x: 78, y: 28, xm: 40, ym: 24, w: 0.75 },
  ],
  BG_FINANCE: [
    { src: '/bg/fin-scale.webp', ratio: 1.9366, x: 72, y: 62, xm: 52, ym: 70, w: 0.95 },
    { src: '/bg/fin-abacus.webp', ratio: 1.6224, x: 22, y: 30, xm: 36, ym: 24, w: 0.62 },
  ],
  BG_BUSINESS: [
    { src: '/bg/biz-galleon.webp', ratio: 1.3854, x: 76, y: 55, xm: 56, ym: 62, w: 1.02 },
  ],
  BG_ARTS: [
    { src: '/bg/arts-lyre.webp', ratio: 0.9573, x: 19, y: 58, xm: 64, ym: 70, w: 0.92 },
    { src: '/bg/arts-venus.webp', ratio: 0.4915, x: 84, y: 34, xm: 26, ym: 26, w: 0.62 },
  ],
  BG_SCIENCE: [
    { src: '/bg/science-armillary.webp', ratio: 0.7649, x: 74, y: 56, xm: 58, ym: 62, w: 1.05 },
  ],
  BG_AGRO: [
    { src: '/bg/agro-wheat.webp', ratio: 0.5, x: 76, y: 55, xm: 56, ym: 62, w: 1.02 },
  ],
  BG_SECURITY: [
    { src: '/bg/sec-armor.webp', ratio: 0.4436, x: 76, y: 55, xm: 56, ym: 62, w: 1.02 },
  ],
  BG_SERVICES: [
    { src: '/bg/serv-anvil.webp', ratio: 1.2911, x: 19, y: 58, xm: 64, ym: 70, w: 0.92 },
    { src: '/bg/serv-scissors.webp', ratio: 0.3518, x: 84, y: 30, xm: 26, ym: 24, w: 0.6 },
  ],
  BG_COMMUNICATION: [
    { src: '/bg/student-quill.webp', ratio: 1.1803, x: 74, y: 58, xm: 56, ym: 64, w: 1.05 },
  ],
  BG_SPORTS: [
    { src: '/bg/sports-sprinters.webp', ratio: 1.7974, x: 64, y: 60, xm: 50, ym: 72, w: 1.0 },
  ],
  BG_FAITH: [
    { src: '/bg/faith-mary.webp', ratio: 0.69, x: 74, y: 56, xm: 58, ym: 62, w: 1.05 },
  ],
  BG_STUDENT: [
    { src: '/bg/edu-owl.webp', ratio: 0.8136, x: 76, y: 55, xm: 56, ym: 62, w: 1.02 },
  ],
  BG_CREATION: [
    { src: '/bg/creation-hands.webp', ratio: 3.2641, x: 52, y: 60, xm: 50, ym: 62, w: 1.5 },
  ],
  BG_ATLAS: [{ src: figure(ATLAS_PATH, ATLAS_T), ratio: 0.6875, x: 74, y: 56, xm: 58, ym: 62, w: 1.05 }],
  BG_DISCOBOLUS: [{ src: figure(DISC_PATH, DISC_T), ratio: 0.6875, x: 74, y: 56, xm: 58, ym: 62, w: 1.05 }],
}

/** Where each drawing comes from (Wikimedia Commons), its author and licence. */
export const ART_CREDITS: Record<string, { title: string; author: string; licence: string; page: string }> = {
  'agro-wheat': { title: "Barley (PSF).png", author: "Pearson Scott Foresman", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Barley_(PSF).png" },
  'arts-lyre': { title: "Lyre (PSF).png", author: "Pearson Scott Foresman", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Lyre_(PSF).png" },
  'arts-venus': { title: "Paris Louvre Venus de Milo Debay drawing-edit.png", author: "", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Paris_Louvre_Venus_de_Milo_Debay_drawing-edit.png" },
  'biz-galleon': { title: "Galleon (PSF).png", author: "Pearson Scott Foresman", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Galleon_(PSF).png" },
  'classic-apollo': { title: "Apollo (PSF).png", author: "Pearson Scott Foresman", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Apollo_(PSF).png" },
  'classic-athene': { title: "Athene (PSF).png", author: "Pearson Scott Foresman", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Athene_(PSF).png" },
  'creation-hands': { title: "The Creation of Adam (detail of the hands)", author: "Michelangelo", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Creation_of_Adam_(Michelangelo)_Detail.jpg" },
  'edison-lamp': { title: "Light bulb Edison 2 (cropped).jpg", author: "Thomas Edison (reprinted by the Norris Peters Co.)", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Light_bulb_Edison_2_(cropped).jpg" },
  'edu-globe': { title: "Globe (PSF).png", author: "Pearson Scott Foresman", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Globe_(PSF).png" },
  'edu-owl': { title: "Owl (PSF).png", author: "Pearson Scott Foresman", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Owl_(PSF).png" },
  'eng-bridge': { title: "Suspension bridge (PSF).png", author: "Pearson Scott Foresman", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Suspension_bridge_(PSF).png" },
  'eng-gears': { title: "Spur gear (PSF).png", author: "Pearson Scott Foresman", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Spur_gear_(PSF).png" },
  'faith-mary': { title: "Mother Mary with child jesus.svg", author: "OpenClipart-Vectors", licence: "CC0", page: "https://commons.wikimedia.org/wiki/File:Mother_Mary_with_child_jesus.svg" },
  'fin-abacus': { title: "Abacus (PSF).png", author: "Pearson Scott Foresman", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Abacus_(PSF).png" },
  'fin-scale': { title: "Scale (PSF).png", author: "Pearson Scott Foresman", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Scale_(PSF).png" },
  'health-microscope': { title: "Microscope-149816.svg", author: "OpenClipartVectors", licence: "CC0", page: "https://commons.wikimedia.org/wiki/File:Microscope-149816.svg" },
  'health-rod': { title: "Rod of Asclepius vector.svg", author: "Thomas Shafee", licence: "CC0", page: "https://commons.wikimedia.org/wiki/File:Rod_of_Asclepius_vector.svg" },
  'justice': { title: "Iustitia.svg", author: "Bjarki S", licence: "CC0", page: "https://commons.wikimedia.org/wiki/File:Iustitia.svg" },
  'phonograph': { title: "Edison phonograph, 1913.svg", author: "Anonymous", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Edison_phonograph,_1913.svg" },
  'science-armillary': { title: "Armillary sphere.png", author: "", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Armillary_sphere.png" },
  'sec-armor': { title: "Armor (PSF).png", author: "Pearson Scott Foresman", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Armor_(PSF).png" },
  'serv-anvil': { title: "Anvil (PSF).png", author: "Pearson Scott Foresman", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Anvil_(PSF).png" },
  'serv-scissors': { title: "Scissors (PSF).svg", author: "Pearson Scott Foresman (vector: Malyszkz)", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Scissors_(PSF).svg" },
  'sports-sprinters': { title: "Panathenaic Amphora Sprinters.jpg", author: "RickyBennison", licence: "CC0", page: "https://commons.wikimedia.org/wiki/File:Panathenaic_Amphora_Sprinters.jpg" },
  'student-quill': { title: "Quill (PSF).png", author: "Pearson Scott Foresman", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Quill_(PSF).png" },
  'tech-math': { title: "Formulas, graphs and an algorithm (original drawing for Zimbro)", author: "Zimbro", licence: "CC0", page: "" },
}
