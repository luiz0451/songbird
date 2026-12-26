# Sabatina

Treino prático para a prova AWS SAA-C03, no terminal. Uma TUI prepara cenários
no Floci (emulador local da AWS), a pessoa conserta a infraestrutura e o
programa corrige. Não há site.

## Comandos

| Comando       | Uso                                                    |
| ------------- | ------------------------------------------------------ |
| `pnpm verify` | Tipos, lint, formatação e testes. Rode antes de commit |
| `pnpm format` | Formata tudo                                           |
| `pnpm test`   | Testes. Um só: `node --test src/caminho/x.test.ts`     |

O Node executa os arquivos `.ts` direto. Não há build.

## Stack

- pnpm, Node 26, TypeScript 7 (compilador nativo, o antigo tsgo).
- oxlint com regras que usam tipos, oxfmt, `node:test`.
- TUI: `@opentui/core`. AWS: SDK v3. Infraestrutura: Floci em `compose.yaml`.

Não adicione ESLint, Prettier, Biome, Jest, Vitest, tsx, ts-node nem bundler.

## Arquitetura

Crie cada pasta quando o primeiro arquivo dela existir.

| Pasta          | Responsabilidade                           | Pode importar |
| -------------- | ------------------------------------------ | ------------- |
| `src/content/` | Questões e flashcards, só dados            | nada          |
| `src/study/`   | Simulado e revisão espaçada, funções puras | `content`     |
| `src/floci/`   | Conexão com o emulador e clientes da AWS   | nada          |
| `src/labs/`    | Cenários: enunciado, preparação e correção | `floci`       |
| `src/tui/`     | Telas e teclado, sem regra de negócio      | todas         |

Nenhuma pasta importa `tui`. Data, sorteio e disco entram por parâmetro.

## TypeScript

Siga o [guia do Google](https://google.github.io/styleguide/tsguide.html). O
lint e o formatador cobrem parte dele. O resto é com você:

- Arquivos em `snake_case`, tipos em `UpperCamelCase`, funções e variáveis em
  `lowerCamelCase`, constantes de módulo em `CONSTANT_CASE`.
- Exports com nome. Imports relativos, com a extensão `.ts`.
- Função exportada declara o tipo de retorno.
- `function` para função com nome. Arrow function para callback.
- `unknown` no lugar de `any`. Valide na entrada em vez de usar `as`.
- Classe só quando há estado com ciclo de vida. Senão, função.
- JSDoc explica o motivo ou o contrato. Não repita o nome nem o tipo.

Exceção ao guia: sem `enum` e sem parameter properties, porque o Node não os
executa sem build. Use união de strings e campos declarados.

## Engenharia

- Resolva o problema de hoje. Sem opção, camada ou interface para uso futuro.
- Procure antes de escrever, nesta ordem: código do repositório, API do Node,
  dependência já instalada, pacote novo.
- Pacote novo precisa ser mantido, ter tipos, ter licença compatível e
  substituir código que daria trabalho manter. Diga o motivo no commit.
- Não embrulhe uma dependência só para trocar os nomes dela.
- Extraia abstração na terceira repetição.
- Valide só nas bordas: disco, rede e entrada da pessoa.
- Lance erros específicos e deixe quem chamou decidir. Não engula `catch`.
- Apague código morto. O histórico está no git.

## Testes

- Comportamento novo ou bug começa por um teste que falha pelo motivo certo.
- Teste o resultado, não a implementação. Não simule módulo do próprio projeto.
- Testes de laboratório rodam contra o Floci de verdade.
- Não desligue regra, teste ou tipo para o `verify` passar. Corrija a causa.

## Laboratórios

- Todo cliente da AWS sai de `src/floci/`, com endpoint local e credenciais
  falsas explícitos. Não use as credenciais da máquina: um laboratório não pode
  alcançar uma conta real.
- Portas publicadas só em `127.0.0.1`.
- A correção testa o comportamento e aceita qualquer solução válida. Se o Floci
  só guarda a configuração (NAT, rotas, NACL), diga isso no enunciado.
- Todo laboratório tem dois testes: falha logo após a preparação e passa com a
  solução aplicada.
- A preparação pode ser repetida e apaga só o que ela mesma criou.

## Conteúdo

- Texto para a pessoa em pt-BR, com nomes de serviço em inglês. Código,
  comentários e commits em inglês.
- Questões originais, com link e citação literal da documentação da AWS.
- Não copie questão de prova, curso ou simulado de terceiros.

## Git

- Um assunto por commit, no imperativo, em inglês e minúsculas.
- Adicione arquivos pelo nome. Sem assinatura de ferramenta nem link de sessão.
- Commit e push só quando a pessoa pedir.
