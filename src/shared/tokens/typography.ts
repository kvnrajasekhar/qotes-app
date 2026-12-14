import { Platform } from 'react-native';
let available = false;
export function setFontsAvailable(value: boolean) { available = value; }
const fallbackSerif = Platform.OS === 'android' ? 'serif' : Platform.OS === 'web' ? 'Georgia, serif' : 'Georgia';
export const fonts = {
  get serif() { return available ? 'Merriweather' : fallbackSerif; },
  get serifBold() { return available ? 'Merriweather' : fallbackSerif; },
  get sans() { return available ? 'Inter' : Platform.OS === 'ios' ? 'System' : 'sans-serif'; },
};
