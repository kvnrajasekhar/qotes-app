import { useLocalSearchParams } from 'expo-router';
import { LegalDocumentScreen, type LegalDocKind } from '../../src/features/settings/screens/LegalDocumentScreen';

function parseDoc(raw?: string): LegalDocKind {
  if (raw === 'terms' || raw === 'guidelines') return raw;
  return 'privacy';
}

export default function LegalRoute() {
  const { doc } = useLocalSearchParams<{ doc?: string }>();
  return <LegalDocumentScreen doc={parseDoc(doc)} />;
}
