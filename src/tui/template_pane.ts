import {
  BoxRenderable,
  LineNumberRenderable,
  SyntaxStyle,
  TextareaRenderable,
  TextRenderable,
  type CliRenderer,
  type KeyEvent,
} from '@opentui/core';
import {highlightTemplate} from './highlight.ts';
import {wireStyle, type Role, type Theme} from './theme.ts';

const INDENT = '  ';

export interface TemplatePane {
  view: BoxRenderable;
  text: () => string;
  setText(text: string): void;
  /** What came of the last deployment. */
  setMessage(role: Role, message: string): void;
  focus(): void;
  blur(): void;
}

/** Edits the CloudFormation template of a lab. */
export function createTemplatePane(
  renderer: CliRenderer,
  theme: Theme,
  deploy: () => void,
): TemplatePane {
  const {symbols: _, ...colors} = theme;
  const syntaxStyle = SyntaxStyle.fromStyles(
    Object.fromEntries(
      Object.entries(colors).map(([role, color]) => [role, {fg: color}]),
    ),
    renderer.nativeScene,
  );
  const editor: TextareaRenderable = new TextareaRenderable(renderer, {
    flexGrow: 1,
    wrapMode: 'none',
    textColor: theme.text,
    focusedTextColor: theme.text,
    backgroundColor: 'transparent',
    focusedBackgroundColor: 'transparent',
    cursorColor: theme.accent,
    syntaxStyle,
    onContentChange: () => {
      editor.clearAllHighlights();
      let start = 0;
      for (const {text, role} of highlightTemplate(editor.plainText)) {
        const end = start + text.length;
        const styleId = syntaxStyle.getStyleId(role);
        if (styleId !== null) {
          editor.addHighlightByCharRange({start, end, styleId});
        }
        start = end;
      }
    },
  });
  editor.onKeyDown = (key: KeyEvent) => {
    if (key.ctrl && key.name === 's') deploy();
    else if (key.name === 'tab') editor.insertText(INDENT);
    else if (key.name === 'return') {
      // YAML nests by spaces, so the next line starts where this one does.
      const line = editor.plainText.split('\n')[editor.logicalCursor.row] ?? '';
      editor.insertText(`\n${/^ */.exec(line)?.[0] ?? ''}`);
    } else return;
    key.preventDefault();
  };
  const lines = new LineNumberRenderable(renderer, {
    target: editor,
    fg: theme.muted,
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 0,
  });
  const message = new TextRenderable(renderer, {flexShrink: 0});
  const view = new BoxRenderable(renderer, {
    ...wireStyle(theme, 'CloudFormation template'),
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 0,
    gap: 1,
  });
  view.add(lines);
  view.add(message);
  return {
    view,
    text: () => editor.plainText,
    setText(text) {
      editor.setText(text);
    },
    setMessage(role, text) {
      message.fg = theme[role];
      message.content = text;
    },
    focus() {
      view.borderColor = theme.accent;
      editor.focus();
    },
    blur() {
      view.borderColor = theme.border;
      editor.blur();
    },
  };
}
