# Songbird

Hands-on practice for the AWS SAA-C03 exam, in the terminal. You get broken
infrastructure, repair it with the AWS CLI, and the program checks your work.
Everything runs on your computer with
[Floci](https://github.com/floci-io/floci), an AWS emulator. No AWS account
needed.

## Use

Requires Node 26.4+, pnpm, Docker and version 2 of the AWS CLI
(`brew install awscli`).

```sh
pnpm install
pnpm start
```

| Key   | Action                                                           |
| ----- | ---------------------------------------------------------------- |
| `c`   | Checks your solution                                             |
| `t`   | Opens a command line for the AWS CLI under the lab               |
| `d`   | Opens the diagram of what exists in your account                 |
| `esc` | Goes back to the lab                                             |
| `tab` | Completes the command, including the names of existing resources |
| `h`   | Shows a hint                                                     |
| `r`   | Restarts from scratch                                            |
| `q`   | Quits                                                            |

The command line runs one command at a time and shows the answer. It is not a
terminal: programs that ask for input, such as `vim`, do not work in it.

The icons need a [Nerd Font](https://www.nerdfonts.com/) in your terminal. Without
one, use `pnpm start --ascii`.

The scenario restarts every time the program opens. To turn Floci off:
`docker compose down`.
