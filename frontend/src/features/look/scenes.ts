import { ATLAS_PATH, ATLAS_T, DISC_PATH, DISC_T } from '../../components/icons/classicalArt'

/** One drawing of a scene: x, y its centre (%) on wide screens and xm, ym on tall ones; w its longest side in scene units. */
export interface Piece { src: string; ratio: number; x: number; y: number; xm: number; ym: number; w: number }

const figure = (d: string, t: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="10 0 44 64"><path d="${d}" transform="${t}" fill-rule="evenodd"/></svg>`)}`

/** Generated from the processed engravings (public domain or CC0, see ART_CREDITS); positions chosen per scene. */
export const SCENES: Record<string, Piece[]> = {
  BG_CLASSIC: [
    { src: '/bg/apollo.webp', ratio: 0.3636, x: 19, y: 58, xm: 64, ym: 70, w: 0.92 },
    { src: '/bg/acanthus.webp', ratio: 0.7781, x: 84, y: 30, xm: 26, ym: 24, w: 0.6 },
  ],
  BG_TECH: [
    { src: '/bg/phonograph.webp', ratio: 0.6721, x: 74, y: 56, xm: 58, ym: 62, w: 1.05 },
    { src: '/bg/edison-lamp.webp', ratio: 0.5533, x: 20, y: 34, xm: 24, ym: 24, w: 0.7 },
  ],
  BG_HEALTH: [
    { src: '/bg/vesalius-muscle.webp', ratio: 0.4043, x: 19, y: 58, xm: 64, ym: 70, w: 0.92 },
    { src: '/bg/vesalius-skeleton.webp', ratio: 0.6014, x: 84, y: 30, xm: 26, ym: 24, w: 0.6 },
  ],
  BG_LAW: [
    { src: '/bg/justice.webp', ratio: 0.5585, x: 76, y: 55, xm: 56, ym: 62, w: 1.1 },
  ],
  BG_EDUCATION: [
    { src: '/bg/melancholia-amman.webp', ratio: 0.8391, x: 76, y: 55, xm: 56, ym: 62, w: 1.02 },
  ],
  BG_ENGINEERING: [
    { src: '/bg/watt.webp', ratio: 0.8136, x: 19, y: 58, xm: 64, ym: 70, w: 0.92 },
    { src: '/bg/leonardo-flight.webp', ratio: 2.116, x: 84, y: 30, xm: 26, ym: 24, w: 0.6 },
  ],
  BG_FINANCE: [
    { src: '/bg/coin-drawings.webp', ratio: 1.5593, x: 76, y: 55, xm: 56, ym: 62, w: 1.02 },
  ],
  BG_BUSINESS: [
    { src: '/bg/hollar-flute.webp', ratio: 1.5608, x: 19, y: 58, xm: 64, ym: 70, w: 0.92 },
    { src: '/bg/hollar-yacht.webp', ratio: 1.0347, x: 84, y: 30, xm: 26, ym: 24, w: 0.6 },
  ],
  BG_ARTS: [
    { src: '/bg/venus.webp', ratio: 0.8037, x: 76, y: 55, xm: 56, ym: 62, w: 1.02 },
  ],
  BG_SCIENCE: [
    { src: '/bg/flea.webp', ratio: 1.3527, x: 19, y: 58, xm: 64, ym: 70, w: 0.92 },
    { src: '/bg/moons.webp', ratio: 0.7214, x: 84, y: 30, xm: 26, ym: 24, w: 0.6 },
  ],
  BG_AGRO: [
    { src: '/bg/hare.webp', ratio: 1.0371, x: 19, y: 58, xm: 64, ym: 70, w: 0.92 },
    { src: '/bg/horse-legs.webp', ratio: 0.6821, x: 84, y: 30, xm: 26, ym: 24, w: 0.6 },
  ],
  BG_SECURITY: [
    { src: '/bg/warriors.webp', ratio: 0.69, x: 19, y: 58, xm: 64, ym: 70, w: 0.92 },
    { src: '/bg/rhino.webp', ratio: 1.6166, x: 84, y: 30, xm: 26, ym: 24, w: 0.6 },
  ],
  BG_SERVICES: [
    { src: '/bg/leonardo-hands.webp', ratio: 1.2675, x: 76, y: 55, xm: 56, ym: 62, w: 1.02 },
  ],
  BG_COMMUNICATION: [
    { src: '/bg/gutenberg.webp', ratio: 0.75, x: 76, y: 55, xm: 56, ym: 62, w: 1.02 },
  ],
  BG_SPORTS: [
    { src: '/bg/vitruvian.webp', ratio: 0.9598, x: 19, y: 58, xm: 64, ym: 70, w: 0.92 },
    { src: '/bg/vesalius-standing.webp', ratio: 0.5714, x: 84, y: 30, xm: 26, ym: 24, w: 0.6 },
  ],
  BG_FAITH: [
    { src: '/bg/madonna.webp', ratio: 0.6955, x: 74, y: 56, xm: 58, ym: 62, w: 1.05 },
  ],
  BG_STUDENT: [
    { src: '/bg/armillary.webp', ratio: 1.3043, x: 76, y: 55, xm: 56, ym: 62, w: 1.02 },
  ],
  BG_ATLAS: [{ src: figure(ATLAS_PATH, ATLAS_T), ratio: 0.6875, x: 74, y: 56, xm: 58, ym: 62, w: 1.05 }],
  BG_DISCOBOLUS: [{ src: figure(DISC_PATH, DISC_T), ratio: 0.6875, x: 74, y: 56, xm: 58, ym: 62, w: 1.05 }],
}

/** Where each drawing comes from (Wikimedia Commons), its author and licence. */
export const ART_CREDITS: Record<string, { title: string; author: string; licence: string; page: string }> = {
  'acanthus': { title: "Feuilles Acanthe Laurier.png", author: "Jean Bullant (1568) / INHA", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Feuilles_Acanthe_Laurier.png" },
  'apollo': { title: "Apollo Belvedere, Hendrick Goltzius.jpg", author: "Hendrick Goltzius", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Apollo_Belvedere,_Hendrick_Goltzius.jpg" },
  'armillary': { title: "An analytical look at an armillary sphere (by C. A. de Launay, Augsburg, 1738).jpg", author: "C. A. de Launay, Augsburg", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:An_analytical_look_at_an_armillary_sphere_(by_C._A._de_Launay,_Augsburg,_1738).jpg" },
  'coin-drawings': { title: "Coin drawings, M Brutus, Atius Balbus etc.jpg", author: "Ennio Quirino Visconti and Antonio Locatelli", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Coin_drawings,_M_Brutus,_Atius_Balbus_etc.jpg" },
  'edison-lamp': { title: "Light bulb Edison 2 (cropped).jpg", author: "Thomas Edison (reprinted by the Norris Peters Co.)", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Light_bulb_Edison_2_(cropped).jpg" },
  'flea': { title: "Flea Micrographia Hooke.png", author: "Robert Hooke", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Flea_Micrographia_Hooke.png" },
  'gutenberg': { title: "Gutenberg press.png", author: "International Printing Museum", licence: "CC0", page: "https://commons.wikimedia.org/wiki/File:Gutenberg_press.png" },
  'hare': { title: "Albrecht Dürer - Young Hare - WGA07362.jpg", author: "Albrecht Dürer", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Albrecht_D%C3%BCrer_-_Young_Hare_-_WGA07362.jpg" },
  'hollar-flute': { title: "Wenceslas Hollar - A Flute (State 2).jpg", author: "Wenceslaus Hollar", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Wenceslas_Hollar_-_A_Flute_(State_2).jpg" },
  'hollar-yacht': { title: "Wenceslas Hollar - A bezan yacht.jpg", author: "Wenceslaus Hollar", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Wenceslas_Hollar_-_A_bezan_yacht.jpg" },
  'horse-legs': { title: "Leonardo da Vinci - Studies of Horse's Leg - Google Art Project.jpg", author: "Leonardo da Vinci", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Leonardo_da_Vinci_-_Studies_of_Horse%27s_Leg_-_Google_Art_Project.jpg" },
  'justice': { title: "Iustitia.svg", author: "Bjarki S", licence: "CC0", page: "https://commons.wikimedia.org/wiki/File:Iustitia.svg" },
  'leonardo-flight': { title: "Leonardo Design for a Flying Machine, c. 1488.jpg", author: "Leonardo da Vinci", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Leonardo_Design_for_a_Flying_Machine,_c._1488.jpg" },
  'leonardo-hands': { title: "Leonardo da Vinci - Study of hands - WGA12812.jpg", author: "Leonardo da Vinci", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Leonardo_da_Vinci_-_Study_of_hands_-_WGA12812.jpg" },
  'madonna': { title: "Raphael - Madonna of the Pomegranate, c. 1504 - Google Art Project.jpg", author: "Raphael", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Raphael_-_Madonna_of_the_Pomegranate,_c._1504_-_Google_Art_Project.jpg" },
  'melancholia-amman': { title: "Jost Amman - Melancholia.jpg", author: "Jost Amman", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Jost_Amman_-_Melancholia.jpg" },
  'moons': { title: "Galileo's sketches of the moon.png", author: "Galileo Galilei", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Galileo%27s_sketches_of_the_moon.png" },
  'phonograph': { title: "Edison phonograph, 1913.svg", author: "Anonymous", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Edison_phonograph,_1913.svg" },
  'rhino': { title: "Dürer's Rhinoceros, 1515.jpg", author: "Albrecht Dürer", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:D%C3%BCrer%27s_Rhinoceros,_1515.jpg" },
  'venus': { title: "Paris Louvre Venus de Milo Debay drawing-edit.png", author: "", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Paris_Louvre_Venus_de_Milo_Debay_drawing-edit.png" },
  'vesalius-muscle': { title: "Vesalius Fabrica p174.jpg", author: "", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Vesalius_Fabrica_p174.jpg" },
  'vesalius-skeleton': { title: "Vesalius Fabrica p163.jpg", author: "", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Vesalius_Fabrica_p163.jpg" },
  'vesalius-standing': { title: "Vesalius Fabrica p178.jpg", author: "", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Vesalius_Fabrica_p178.jpg" },
  'vitruvian': { title: "Vitruvian.jpg", author: "Leonardo da Vinci", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Vitruvian.jpg" },
  'warriors': { title: "Leonardo da Vinci - Study of Two Warriors' Heads for the Battle of Anghiari - Google Art Project (cropped).jpg", author: "Leonardo da Vinci", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Leonardo_da_Vinci_-_Study_of_Two_Warriors%27_Heads_for_the_Battle_of_Anghiari_-_Google_Art_Project_(cropped).jpg" },
  'watt': { title: "Steam engine - Mr. Watt's double steam engine from his specification of 1782 LCCN2006691752.jpg", author: "Robison, John, 1739-1805.", licence: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Steam_engine_-_Mr._Watt%27s_double_steam_engine_from_his_specification_of_1782_LCCN2006691752.jpg" },
}
