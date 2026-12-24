import {
  Anchor, Atom, Backpack, Bank, Barbell, Barn, Basketball, Bird, Blueprint, BookBookmark, BookOpenText, BoxingGlove, BracketsCurly, Brain,
  Briefcase, Bridge, Broadcast, Broom, Buildings, Calculator, Camera, Certificate, ChalkboardTeacher, ChartLineUp, Church, Circuitry, Coins,
  Columns, CompassTool, CookingPot, Cow, Crane, Cross, Crown, Detective, Dna, Exam, Feather, FilmReel, Fingerprint, Flask, ForkKnife, Gavel,
  GitBranch, GlobeHemisphereWest, Grains, GraduationCap, Guitar, Hammer, Handshake, HandsPraying, HardDrives, HardHat, Heartbeat,
  HighlighterCircle, Horse, Hourglass, Keyboard, LockKey, MaskHappy, Medal, Megaphone, Microphone, Microscope, Newspaper, Notebook,
  PaintBrush, Palette, PencilLine, PersonSimpleSwim, PianoKeys, PiggyBank, Pill, Planet, PoliceCar, PresentationChart, Receipt, Robot,
  Ruler, Scales, Scissors, Scroll, ShieldCheck, Signature, Siren, SoccerBall, Stethoscope, Storefront, Student, Syringe, Television,
  TestTube, Tooth, Tractor, Truck, Vault, Wrench, type Icon,
} from '@phosphor-icons/react'

/**
 * Six icons per work area, chosen for what is particular to that work rather than everyday UI symbols.
 * The classical figures (Atlas, Discobolus) are drawn apart, in backgrounds.tsx.
 */
export const BACKGROUND_ICONS: Record<string, Icon[]> = {
  BG_CLASSIC: [Columns, Scroll, Crown, Bank, Feather, Hourglass],
  BG_TECH: [Circuitry, Robot, GitBranch, Keyboard, HardDrives, BracketsCurly],
  BG_HEALTH: [Stethoscope, Tooth, Heartbeat, Pill, Syringe, Brain],
  BG_LAW: [Scales, Gavel, Scroll, Bank, Certificate, Signature],
  BG_EDUCATION: [GraduationCap, ChalkboardTeacher, GlobeHemisphereWest, BookOpenText, Ruler, Exam],
  BG_ENGINEERING: [HardHat, Crane, CompassTool, Blueprint, Bridge, Wrench],
  BG_FINANCE: [ChartLineUp, Coins, Vault, PiggyBank, Receipt, Calculator],
  BG_BUSINESS: [Briefcase, Handshake, Storefront, PresentationChart, Buildings, Signature],
  BG_ARTS: [PaintBrush, Palette, MaskHappy, FilmReel, Guitar, PianoKeys],
  BG_SCIENCE: [Atom, Flask, Microscope, Dna, Planet, TestTube],
  BG_AGRO: [Tractor, Cow, Barn, Horse, Grains, Bird],
  BG_SECURITY: [ShieldCheck, LockKey, Siren, Fingerprint, PoliceCar, Detective],
  BG_SERVICES: [Scissors, CookingPot, Truck, ForkKnife, Broom, Hammer],
  BG_COMMUNICATION: [Megaphone, Microphone, Newspaper, Broadcast, Camera, Television],
  BG_SPORTS: [Barbell, SoccerBall, Basketball, BoxingGlove, PersonSimpleSwim, Medal],
  BG_FAITH: [Cross, Church, HandsPraying, Bird, Anchor, BookBookmark],
  BG_STUDENT: [Student, Notebook, Backpack, Exam, PencilLine, HighlighterCircle],
}
