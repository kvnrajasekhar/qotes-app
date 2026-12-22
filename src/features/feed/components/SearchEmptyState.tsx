import { Pressable, View } from 'react-native';
import { Text } from '../../../shared/components/Typography';
import type { SearchType } from '../../../core/api/v1/search.api';
import { SEARCH_EXAMPLES, suggestedSearch } from '../utils/searchSuggestions';

export function SearchEmptyState({ query, type, onSearch }: { query: string; type: SearchType; onSearch: (query: string, type: SearchType) => void }) {
  const suggestion = type === 'users' ? undefined : suggestedSearch(query);
  const choices: { type: SearchType; label: string }[] = [{ type: 'quotes', label: 'Quotes' }, { type: 'users', label: 'People' }, { type: 'hashtags', label: 'Hashtags' }];
  return <View className="gap-4 px-4 py-12">
    <Text accessibilityRole="header" className="text-title-2 font-semibold text-primary dark:text-primary-dark">{query ? 'No results for this search.' : 'Find words worth keeping.'}</Text>
    <Text accessibilityLiveRegion="polite" className="text-body-ui text-secondary dark:text-secondary-dark">{query ? 'Try a shorter phrase, check the spelling, or search another result type.' : 'Search quote text, a person’s handle, or a hashtag. Try one of these topics.'}</Text>
    {suggestion && <Pressable accessibilityRole="button" onPress={() => onSearch(suggestion, type)} className="min-h-11 min-w-11 justify-center py-2">
      <Text className="text-label font-semibold text-primary dark:text-primary-dark">{`Did you mean ${suggestion}?`}</Text>
    </Pressable>}
    <View className="flex-row flex-wrap gap-3">
      {SEARCH_EXAMPLES.map((example) => <Pressable key={example} accessibilityRole="button" accessibilityLabel={`Search quotes for ${example}`} onPress={() => onSearch(example, 'quotes')} className="min-h-11 min-w-11 justify-center rounded-lg border border-outline px-4 py-2 dark:border-outline-dark">
        <Text className="text-label text-primary dark:text-primary-dark">{example}</Text>
      </Pressable>)}
    </View>
    {query && <View className="flex-row flex-wrap gap-3">{choices.filter((choice) => choice.type !== type).map((choice) => <Pressable key={choice.type} accessibilityRole="button" onPress={() => onSearch(query, choice.type)} className="min-h-11 min-w-11 justify-center py-2">
      <Text className="text-label font-semibold text-primary dark:text-primary-dark">{`Search ${choice.label}`}</Text>
    </Pressable>)}</View>}
  </View>;
}
