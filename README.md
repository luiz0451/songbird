# Songbird

Hands-on practice for AWS certifications, in the terminal. Songbird breaks an
infrastructure on your machine, you repair it with the AWS CLI, and it checks
the result. The labs run on [Floci](https://floci.io), a
local AWS emulator: no AWS account, no cost.

The content today is for the Solutions Architect Associate exam (SAA-C03):
labs, questions with a quote of the AWS documentation, and flashcards.

## Install

You need [Docker](https://docs.docker.com/get-started/get-docker/), open, and the
[AWS CLI](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html).

macOS, with [Homebrew](https://brew.sh):

```sh
brew install luiz0451/tap/songbird
```

Linux:

```sh
curl -fsSL https://raw.githubusercontent.com/luiz0451/songbird/master/install.sh | sh
```

Windows, in PowerShell:

```powershell
irm https://raw.githubusercontent.com/luiz0451/songbird/master/install.ps1 | iex
```

Then run `songbird`. The first time, Docker downloads Floci.

The icons need a [Nerd Font](https://www.nerdfonts.com). Without one, use
`songbird --ascii`. Press `?` in any screen for the keys.

`docker compose -p songbird down` stops the emulator. Your progress stays in
`.local/share/songbird/progress.json`, in your home folder.

## Safety

- Commands typed in a lab get fake credentials and a local endpoint, not the
  AWS credentials of your machine.
- Floci listens only on `127.0.0.1`. It has access to the Docker socket,
  because it runs EC2 instances as containers.

## Contribute

**Songbird is looking for people to build the other AWS certifications.** If you
are studying for one, or already passed, open an
[issue](https://github.com/luiz0451/songbird/issues) saying which. The code
knows one exam today, so the first pull request for a new one starts there.

Labs, questions and flashcards for SAA-C03 are welcome too. Write original
questions: nothing copied from the exam, courses or other mock exams.

To run from the source you need [Node.js](https://nodejs.org) 26.4 or later and
[pnpm](https://pnpm.io):

```sh
git clone https://github.com/luiz0451/songbird.git
cd songbird
pnpm install
pnpm start
```

[AGENTS.md](AGENTS.md) has the architecture and how to add each one.
`pnpm verify` runs every check, with Floci up.

Copyright (C) 2026 luiz0451. Licensed under the [GPL](LICENSE), version 3 or
later. Songbird is not affiliated with Amazon Web Services.
