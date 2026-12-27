import {bold, BoxRenderable, fg, ScrollBoxRenderable} from '@opentui/core';
import type {Flashcard} from '../content/content.ts';
import {
  createColumn,
  createLayout,
  createMarkdown,
  READING_WIDTH,
  sourceText,
  type Screen,
  type Ui,
} from './screen.ts';
import {panelStyle, scrollStyle} from './theme.ts';

export interface CardOptions {
  cards: readonly Flashcard[];
  onAnswer: (card: Flashcard, isKnown: boolean) => void;
  leave: () => void;
}

export function createCardScreen(
  ui: Ui,
  {cards, onAnswer, leave}: CardOptions,
): Screen {
  const {renderer, theme} = ui;
  let index = 0;
  let isTurned = false;
  const layout = createLayout(ui, [bold(fg(theme.text)('  Flashcards'))], []);
  const scroll = new ScrollBoxRenderable(renderer, {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 0,
    ...scrollStyle(theme),
  });
  const front = createMarkdown(ui, '');
  const face = new BoxRenderable(renderer, {
    ...panelStyle(theme),
    borderColor: theme.accent,
    flexShrink: 0,
  });
  face.add(front);
  const answer = createMarkdown(ui, '');
  const back = new BoxRenderable(renderer, {
    ...panelStyle(theme),
    borderColor: theme.right,
    flexShrink: 0,
  });
  back.add(answer);
  scroll.add(face);
  scroll.add(back);
  const column = createColumn(ui, READING_WIDTH);
  column.add(scroll);
  layout.add(column);

  const draw = () => {
    const card = cards[index];
    if (!card) return;
    front.content = card.front;
    back.visible = isTurned;
    answer.content = isTurned
      ? `${card.back}\n\n${sourceText(card.source)}`
      : '';
    layout.setStatus(fg(theme.muted)(`${index + 1}/${cards.length}`));
    layout.setKeys(
      isTurned
        ? [
            ['y', 'I knew it'],
            ['n', 'I did not'],
            ['esc', 'home'],
          ]
        : [
            ['enter', 'turn'],
            ['esc', 'home'],
          ],
    );
  };
  draw();
  scroll.focus();

  return {
    view: layout.view,
    keys: layout.keys,
    onKey(key) {
      const card = cards[index];
      if (key.name === 'escape' || !card) {
        leave();
      } else if (!isTurned && (key.name === 'return' || key.name === 'space')) {
        isTurned = true;
        draw();
      } else if (isTurned && (key.name === 'y' || key.name === 'n')) {
        onAnswer(card, key.name === 'y');
        index += 1;
        isTurned = false;
        if (index < cards.length) draw();
        else leave();
      } else {
        return;
      }
      key.preventDefault();
    },
  };
}
