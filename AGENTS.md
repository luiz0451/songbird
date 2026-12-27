# Songbird

Hands-on practice for the AWS SAA-C03 exam, in the terminal. A TUI prepares
scenarios on Floci (a local AWS emulator), the person repairs the
infrastructure, and the program checks it. There is no website.

## Commands

| Command       | Use                                                    |
| ------------- | ------------------------------------------------------ |
| `pnpm start`  | Starts Floci and opens the TUI                         |
| `pnpm verify` | Types, lint, format and tests. Run before every commit |
| `pnpm format` | Formats everything                                     |
| `pnpm test`   | Tests. Just one: `node --test src/path/x.test.ts`      |

Node runs the `.ts` files directly. Only a release has a build: Bun puts the
program in one file for each system. Tests need Floci running:
`docker compose -f compose.json up -d --wait`.

## Stack

- pnpm, Node 26, TypeScript 7 (the native compiler, formerly tsgo).
- oxlint with type-aware rules, oxfmt, `node:test`.
- TUI: `@opentui/core`. AWS: SDK v3. Infrastructure: Floci in `compose.json`.

Do not add ESLint, Prettier, Biome, Jest, Vitest, tsx, ts-node or another
bundler.

## Release

1. Change `version` in `package.json` and commit.
2. Push the tag, `v` and the version. `.github/workflows/release.yaml` runs
   every check, builds for each system and publishes on GitHub Releases.
3. Copy the version and the new checksums to `Formula/songbird.rb` in
   `luiz0451/homebrew-tap`.

`install.sh` and `install.ps1` always take the last release.

## Architecture

Create each folder when its first file exists.

| Folder         | Responsibility                                                | May import                  |
| -------------- | ------------------------------------------------------------- | --------------------------- |
| `src/content/` | Topics, questions and flashcards, data only                   | nothing                     |
| `src/study/`   | Track, mock exam and spaced review, pure functions            | `content`                   |
| `src/floci/`   | Connection to the emulator and AWS clients                    | nothing                     |
| `src/labs/`    | Scenarios: brief, setup, checks and session                   | `content`, `floci`, `infra` |
| `src/storage/` | The progress file, the only thing kept on disk                | `study`                     |
| `src/infra/`   | Finds what exists in the account: one reader for each service | `floci`                     |
| `src/tui/`     | Screens and keyboard, no business rules                       | all                         |

No folder imports `tui`. Time, randomness and disk come in as parameters.

## TypeScript

Follow the [Google guide](https://google.github.io/styleguide/tsguide.html).
The linter and the formatter cover part of it. The rest is on you:

- Files in `snake_case`, types in `UpperCamelCase`, functions and variables in
  `lowerCamelCase`, module constants in `CONSTANT_CASE`.
- Named exports. Relative imports, with the `.ts` extension.
- An exported function declares its return type.
- `function` for a named function. Arrow function for a callback.
- `unknown` instead of `any`. Validate at the entrance instead of using `as`.
- A class only when there is state with a life cycle. Otherwise, a function.
- JSDoc explains the reason or the contract. Do not repeat the name or type.

Exception to the guide: no `enum` and no parameter properties, because Node
does not run them without a build. Use string unions and declared fields.

## Engineering

- Solve today's problem. No option, layer or interface for future use.
- Look before writing, in this order: this repository, the Node API, an
  installed dependency, a new package.
- A new package must be maintained, typed, compatibly licensed, and replace
  code that would be work to maintain. Give the reason in the commit.
- Do not wrap a dependency just to rename its parts.
- Extract an abstraction at the third repetition.
- Validate only at the edges: disk, network and what the person types.
- Throw specific errors and let the caller decide. Do not swallow a `catch`.
- Delete dead code. The history is in git.

## Tests

- New behavior or a bug starts with a test that fails for the right reason.
- Test the result, not the implementation. Do not mock this project's modules.
- Lab tests run against the real Floci. One that starts containers or networks
  is a `.docker.test.ts`: those run one at a time, because each new network
  reconnects Floci.
- Do not turn off a rule, test or type to make `verify` pass. Fix the cause.

## Labs

- Every AWS client comes from `src/floci/`, with an explicit local endpoint and
  fake credentials. Do not use the credentials of the machine: a lab must not
  reach a real account.
- Commands of the person run with `localAwsEnv`, which also closes the way out
  to the internet. The local endpoint alone does not hold every AWS CLI.
- Published ports only on `127.0.0.1`.
- Each lab and each test has its own Floci account (12 digits). The ones that
  start with `0` belong to the labs of the person.
- Checks test behavior and accept any valid solution. If Floci only stores the
  configuration (NAT, routes, NACL), say so in the brief.
- Every lab has at least two tests: it fails right after setup and passes with
  the solution applied.
- The map of the account draws itself. For a new AWS service, add a reader in
  `src/infra/readers.ts` and its look in `src/tui/resource_views.ts`. Do not
  draw a map for one lab.
- `esc` goes back one level, `q` quits and `?` lists the keys, in every screen.
  `src/tui/app.ts` handles the last two, and `confirm` asks before a loss.
- The interface wears the colors of the terminal and does not paint a
  background. Plain text first: a line (`wireStyle`) only where two areas meet,
  and no mascot or ornament outside the home screen.
- A glyph has a name in `src/tui/symbols.ts`, for Nerd Fonts and for ASCII. Do not
  write it in a screen.
- A link in the map is what the configuration says. Do not show it as working.
- Write a lab with the pieces of `src/labs/kit.ts` and add it to
  `src/labs/labs.ts`. The home screen, the progress and the map come by
  themselves.
- Floci does not route by the configuration: an instance with no route still
  reaches the internet. Check the path of the traffic with `src/infra/path.ts`,
  never with a request, and say in the brief that it is calculated.
- An EC2 instance is a real container. A lab with one stops it in `teardown`.
- A lab about how resources connect has a `template`, in CloudFormation, with
  the defect in it. The setup makes the stack with `putStack`, and the person
  repairs it with the AWS CLI or in the editor (`e`). The checks accept both, and
  a test covers each way.
- Floci accepts a template that AWS refuses, such as one with an unknown type.
  `updateStack` refuses only a reference to what is not in the template.
- A lab with a function starts no container: Floci runs the function when a
  message gets to its queue, so the checks read the configuration.
- Setup is repeatable and deletes only what it created.
- The Floci console neither shows nor edits a policy embedded in a role. Check
  that a repair is possible there before suggesting it.

## Content

- Everything in the repository is in English, with the wording of the AWS
  documentation and the exam.
- A question goes in `src/content/questions.ts` and a card in
  `src/content/flashcards.ts`. Nothing else changes.
- A topic goes in `src/content/topics.ts`. It starts from the whole system, says
  how to decide, and names two questions to try first, a lab, more questions and
  cards. The home screen shows one topic at a time, the first with a step to do.
- The note of a topic is read by parts. A line that is only bold starts one.
- A topic belongs to one block of `src/content/blocks.ts`, which gives the order
  of the study and the lab at its end. That lab, `join-*`, has one defect for
  each of several topics of the block, and teaches nothing new.
- `docs/exam.md` has what the exam asks and the order of the topics. Mark the
  topic there when it is done.
- The id of a topic, lab, question or card never changes: the progress is kept under it.
- Original questions, with a link and a literal quote of the AWS documentation.
- Do not copy questions from the exam, courses or third-party mock exams.

## Git

- [Conventional Commits](https://www.conventionalcommits.org), one subject each,
  imperative, in lowercase English: `feat(labs): add the shop labs`. The scope
  is the folder in `src/`.
- Add files by name. No tool signature and no session link.
- Commit and push only when the person asks.
