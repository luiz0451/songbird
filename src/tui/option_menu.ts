import {
  bold,
  fg,
  StyledText,
  TextRenderable,
  type CliRenderer,
  type TextChunk,
} from '@opentui/core';
import type {Completion} from './complete.ts';
import type {Theme} from './theme.ts';

const PAGE = 12;

export interface OptionMenu {
  view: TextRenderable;
  isOpen(): boolean;
  /** Shows the options, with none chosen yet. */
  open(completion: Completion): void;
  /** Chooses another option, around the list. Returns the command with it. */
  move(step: 1 | -1): string;
  /** Returns the command as it was before any choice. */
  close(): string;
}

export function createOptionMenu(
  renderer: CliRenderer,
  theme: Theme,
): OptionMenu {
  const view: TextRenderable = new TextRenderable(renderer, {
    visible: false,
    width: '100%',
    flexShrink: 0,
    onSizeChange: () => {
      if (view.visible) draw();
    },
  });
  let completion: Completion = {command: '', before: '', options: []};
  let chosen = -1;

  const draw = () => {
    const {options} = completion;
    const start = Math.floor(Math.max(chosen, 0) / PAGE) * PAGE;
    const page = options.slice(start, start + PAGE);
    // In columns, so that a name never breaks at the end of a line.
    const width = Math.max(...page.map(option => option.length));
    const columns = Math.max(Math.floor(view.width / (width + 2)), 1);
    const chunks: TextChunk[] = page.flatMap((option, index) => {
      const cell = option.padEnd(width);
      const separator = index > 0 && index % columns === 0 ? '\n' : '';
      return [
        fg(theme.name)(separator),
        start + index === chosen
          ? bold(fg(theme.accent)(`[${cell}]`))
          : fg(theme.name)(` ${cell} `),
      ];
    });
    if (options.length > PAGE) {
      const end = Math.min(start + PAGE, options.length);
      chunks.push(
        fg(theme.muted)(`\n ${start + 1}-${end} of ${options.length}`),
      );
    }
    view.content = new StyledText(chunks);
  };

  return {
    view,
    isOpen: () => view.visible,
    open(next) {
      completion = next;
      chosen = -1;
      view.visible = true;
      draw();
    },
    move(step) {
      const {before, options} = completion;
      chosen =
        chosen < 0 && step < 0
          ? options.length - 1
          : (chosen + step + options.length) % options.length;
      draw();
      return before + (options[chosen] ?? '');
    },
    close() {
      view.visible = false;
      return completion.command;
    },
  };
}
