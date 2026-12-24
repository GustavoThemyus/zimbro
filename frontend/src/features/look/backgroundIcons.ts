import {
  Atom, Backpack, Bank, Barbell, Bicycle, Bird, Book, BookBookmark, Books, Briefcase, Broadcast, Broom, Calculator, Camera, ChalkboardTeacher,
  ChartLineUp, ChartPie, ChatsCircle, Church, Code, Coffee, Coins, Columns, Compass, CookingPot, Cow, Cpu, Cross, Crown, Database, Dna, Envelope,
  Exam, Eye, FilmSlate, Fingerprint, FirstAidKit, Flask, Gavel, Gear, GraduationCap, Grains, Hammer, Handshake, HandsPraying, Heartbeat,
  Laptop, Leaf, Lightbulb, LockKey, Megaphone, Microphone, Microscope, MusicNotes, Newspaper, Notebook, PaintBrush, Palette, PencilLine, PenNib,
  PersonSimpleRun, PiggyBank, Pill, Planet, Plant, Ruler, Scales, Scissors, Scroll, ShieldCheck, Siren, SoccerBall, Stethoscope, Storefront,
  Student, Sun, SunHorizon, Syringe, Target, Terminal, TestTube, Timer, Toolbox, Tractor, Trophy, Truck, Vault, WifiHigh, Wrench, type Icon,
} from '@phosphor-icons/react'

/**
 * Line-art backgrounds: six thin Phosphor icons of a work area, scattered over a tile that repeats.
 * Drawn in currentColor, so they take the accent; how strong they show is up to whoever places them.
 */
export const BACKGROUND_ICONS: Record<string, Icon[]> = {
  BG_CLASSIC: [Columns, Scroll, Crown, Bank, Leaf, Sun],
  BG_TECH: [Code, Cpu, Terminal, Database, WifiHigh, Laptop],
  BG_HEALTH: [Heartbeat, FirstAidKit, Stethoscope, Pill, Syringe, Plant],
  BG_LAW: [Scales, Gavel, Books, Bank, Scroll, Briefcase],
  BG_EDUCATION: [GraduationCap, Book, ChalkboardTeacher, PencilLine, Ruler, Lightbulb],
  BG_ENGINEERING: [Gear, Wrench, Hammer, Compass, Ruler, Toolbox],
  BG_FINANCE: [ChartLineUp, Coins, Calculator, PiggyBank, Vault, ChartPie],
  BG_BUSINESS: [Briefcase, Handshake, Storefront, ChartPie, Target, ChartLineUp],
  BG_ARTS: [PaintBrush, Palette, MusicNotes, FilmSlate, PenNib, Camera],
  BG_SCIENCE: [Atom, Flask, Microscope, Dna, Planet, TestTube],
  BG_AGRO: [Plant, Tractor, Cow, Leaf, Grains, SunHorizon],
  BG_SECURITY: [ShieldCheck, LockKey, Siren, Fingerprint, Eye, Vault],
  BG_SERVICES: [Broom, Scissors, Truck, Coffee, CookingPot, Toolbox],
  BG_COMMUNICATION: [Megaphone, ChatsCircle, Microphone, Newspaper, Broadcast, Envelope],
  BG_SPORTS: [Barbell, SoccerBall, Bicycle, PersonSimpleRun, Trophy, Timer],
  BG_FAITH: [Cross, Church, HandsPraying, BookBookmark, Bird, Sun],
  BG_STUDENT: [Student, Notebook, Backpack, Exam, PencilLine, Lightbulb],
}
