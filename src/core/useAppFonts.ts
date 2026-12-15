import { useEffect, useState } from 'react';
import { useFonts } from 'expo-font';
import { setFontsAvailable } from '../shared/tokens/typography';

export function useAppFonts() {
  const [loaded, error] = useFonts({
    Inter: require('../../assets/fonts/Inter.ttf'),
    Merriweather: require('../../assets/fonts/Merriweather.ttf'),
    'Merriweather-Italic': require('../../assets/fonts/Merriweather-Italic.ttf'),
  });
  const [state, setState] = useState({ ready: false, loaded: false });
  useEffect(() => {
    const timer = setTimeout(() => setState((current) => ({ ...current, ready: true })), 2500);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!loaded && !error) return;
    setFontsAvailable(loaded);
    setState({ ready: true, loaded });
    if (error) console.error('Fonts could not load; using system fonts.', error);
  }, [loaded, error]);
  return state.ready;
}
