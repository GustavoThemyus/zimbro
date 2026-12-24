export type LibraryTheme = 'SPIRIT' | 'STOIC' | 'BR' | 'GROWTH'
/** One part (chapter or group of chapters): title, summary, key ideas, a question to think about. */
export interface LibraryPart { t: string; s: string; i: string[]; q: string }
export interface LibraryBook { key: string; theme: LibraryTheme; title: string; author: string; era: string; about: string; parts: LibraryPart[] }

/** The library is only written in Portuguese so far; every language reads it until a translation exists. */
export const loadLibrary = async (): Promise<LibraryBook[]> => (await import('./library.pt')).LIBRARY_PT
