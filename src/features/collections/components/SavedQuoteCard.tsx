import { View } from 'react-native';
import { EmbeddedQuote, QuoteActionBar, type QuoteHandlers, type QuoteItem } from '../../feed/public';

export function SavedQuoteCard({ quote, handlers }: { quote: QuoteItem; handlers: QuoteHandlers }) {
  const original = quote.isRequote && !quote.text.trim() && quote.parent ? quote.parent : quote;
  return <View className="gap-4 border-b border-neutral-200 p-4 md:p-6 dark:border-neutral-800">
    <EmbeddedQuote quote={original} onPress={() => handlers.onPressQuote?.(quote)} />
    {quote.text.trim() && quote.parent && <EmbeddedQuote quote={quote.parent} onPress={handlers.onPressQuote} />}
    <QuoteActionBar quote={{ ...quote, isSaved: true }} copyQuote={original} variant="saved"
      onPressRepost={handlers.onPressRepost} onToggleSave={handlers.onToggleSave} />
  </View>;
}
