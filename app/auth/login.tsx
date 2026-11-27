import { useLocalSearchParams } from 'expo-router';
import AuthScreen from '../../src/features/auth/components/AuthScreen';
import '../../global.css';

export default function AuthLoginRoute() {
  const { mode, returnTo } = useLocalSearchParams<{ mode?: string; returnTo?: string }>();
  return <AuthScreen initialMode={mode === 'signup' ? 'signup' : 'signin'} returnTo={returnTo} />;
}
