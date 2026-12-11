/** A touch screen is the primary pointer (a finger, not a mouse): hit areas are made larger. */
export const COARSE = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
