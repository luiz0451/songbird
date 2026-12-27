import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
  highlightAnswer,
  highlightCommand,
  highlightTemplate,
  type Token,
} from './highlight.ts';

const joined = (tokens: Token[]) => tokens.map(({text}) => text).join('');
const colored = (tokens: Token[]) =>
  tokens
    .filter(({role, text}) => role !== 'text' && text.trim())
    .map(({role, text}) => `${role} ${text}`);

test('a command shows the service, the operation, the flags and the values', () => {
  assert.deepEqual(
    colored(highlightCommand("aws iam get-role --role-name x --query 'Role'")),
    [
      'value aws',
      'name iam',
      'name get-role',
      'info --role-name',
      'info --query',
      "right 'Role'",
    ],
  );
});

test('a policy inside a command is colored as JSON', () => {
  const command = `aws iam put --doc '{"Effect":"Allow"}'`;
  assert.deepEqual(colored(highlightCommand(command)).slice(4), [
    'muted {',
    'info "Effect"',
    'muted :',
    'right "Allow"',
    'muted }',
  ]);
});

test('an answer that is not JSON keeps its text', () => {
  const answer = 'Name: [reports]';
  assert.deepEqual(highlightAnswer(answer), [{text: answer, role: 'text'}]);
});

test('no character is lost, even in an unfinished command', () => {
  for (const text of [`aws iam x --doc '{"a": [1, tru`, 'echo "a', '  ', "'"]) {
    assert.equal(joined(highlightCommand(text)), text);
    assert.equal(joined(highlightAnswer(`{${text}`)), `{${text}`);
  }
});

test('the links of a template have their own color', () => {
  const roles = Object.fromEntries(
    highlightTemplate('Id: !Ref Vpc # why\nArn: "a" ${X.Arn}').map(
      ({text, role}) => [text, role],
    ),
  );
  assert.equal(roles['Id'], 'info');
  assert.equal(roles['!Ref'], 'name');
  assert.equal(roles['# why'], 'muted');
  assert.equal(roles['${X.Arn}'], 'value');
});
