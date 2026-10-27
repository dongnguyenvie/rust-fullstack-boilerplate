import type { Ref } from 'react';
import { View } from 'react-native';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';
import { BackCard, SwipeCard, type SwipeCardHandle } from './swipe-card';
import type { Direction, Returning } from '../hooks/use-deck';
import type { DeckCard } from '../types';

/** Cards rendered at once: the top one and two behind it. */
const STACK = 3;

/** The stack of the top three cards; only the top one takes gestures. */
export function Deck({
  topRef,
  cards,
  returning,
  blocked,
  onSwiped,
  onBlocked,
  onOpen,
}: {
  topRef: Ref<SwipeCardHandle>;
  cards: DeckCard[];
  returning: Returning | null;
  blocked: SharedValue<Record<Direction, boolean>>;
  onSwiped: (card: DeckCard, direction: Direction) => void;
  onBlocked: (direction: Direction) => void;
  onOpen: (card: DeckCard) => void;
}) {
  const progress = useSharedValue(0);
  const stack = cards.slice(0, STACK);

  return (
    <View className="flex-1">
      {stack
        .map((card, depth) =>
          depth === 0 ? (
            <SwipeCard
              key={card.userId}
              ref={topRef}
              card={card}
              progress={progress}
              blocked={blocked}
              enterFrom={returning?.userId === card.userId ? returning.from : undefined}
              onSwiped={(direction) => onSwiped(card, direction)}
              onBlocked={onBlocked}
              onOpen={() => onOpen(card)}
            />
          ) : (
            <BackCard key={card.userId} card={card} depth={depth} progress={progress} />
          ),
        )
        .reverse()}
    </View>
  );
}
