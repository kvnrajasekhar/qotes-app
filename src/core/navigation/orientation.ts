import { Dimensions, Platform } from 'react-native';

// Device class stays fixed while the window resizes or the keyboard opens.
const tablet = Platform.OS === 'ios' ? Platform.isPad :
  Platform.OS === 'android' && Math.min(Dimensions.get('screen').width, Dimensions.get('screen').height) >= 600;

export const nativeOrientation = tablet ? 'default' : 'portrait';
