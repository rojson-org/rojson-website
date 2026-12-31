# ROJSON 0.5

ROJSON guarda e transporta dados em colunas, em bytes. Todo dado que cabe em JSON (RFC 8259) cabe em ROJSON, e ele pode ser implementado em qualquer linguagem. Qualquer pessoa pode criar, usar, publicar e vender uma implementação de ROJSON, sem pedir permissão.

Arquivos usam a extensão `.rojson`. Um arquivo abre na mesma versão 0.x em que foi gravado.

DEVE, NÃO DEVE e PODE têm o sentido de MUST, MUST NOT e MAY da RFC 2119.

## Diferenças para o JSON

| Ponto | JSON | ROJSON |
|---|---|---|
| Nome de campo | repetido em cada objeto | escrito uma vez por coluna |
| Campo repetido no objeto | comportamento imprevisível | proibido |
| Inteiro acima de 2^53 | pode perder precisão | sempre exato |
| Texto com surrogate isolado | permitido, resultado imprevisível | proibido |
| Data e hora | só texto | continua texto para quem usa, viaja como número |
| Dado corrompido | pode passar sem aviso | detectado por CRC-32 |
| Abrir só uma parte | precisa ler tudo | campo não pedido é pulado |
| Bytes (imagem, arquivo) | só como texto em base64, 33% maior | tipo próprio, sem custo |
| NaN e infinito | não existem | preservados |
| Vários documentos em um fluxo | por convenção (JSON Lines) | sequência |
| Legível por humanos | **sim** | não; exige ferramenta (`rojson inspect`) |

## Modelo de dados

Nulo, booleano, inteiro, float (IEEE 754 de 64 bits), texto Unicode, bytes, lista e objeto. A raiz pode ser qualquer um deles.

- Texto NÃO DEVE ter surrogate isolado.
- Float pode ser NaN ou infinito. O conteúdo exato (payload) de um NaN não tem significado.
- Inteiro tem até 4300 caracteres em decimal, contando o sinal.
- A ordem dos campos de um objeto não tem significado e pode mudar.
- Campo ausente e campo nulo são coisas diferentes, e a diferença é preservada.

Todo JSON dentro desses limites volta com o mesmo valor.

## Primitivas

Inteiros de largura fixa são little-endian.

| Nome | Codificação |
|---|---|
| `varint` | LEB128 sem sinal, até 10 bytes, valor menor que 2^64 |
| `zigzag` | `varint` de `2n` se `n >= 0`, senão `-2n - 1` |
| `bytes` | `varint` com o tamanho, depois os bytes |
| `uints(n)` | com `n = 0`, nada; com `n = 1`, `varint` do valor. Com `n >= 2`, 1 byte com a largura `w` em bits (0, 1, 2, 4, 8, 16, 32 ou 64), depois `ceil(n*w/8)` bytes. Abaixo de 8 bits, o primeiro valor ocupa os bits menos significativos. Acima de 8, os bytes vão em planos: o byte menos significativo de todos os valores, depois o seguinte de todos, e assim por diante. Com `w = 0`, todos são zero |
| `mapa(n)` | `ceil(n/8)` bytes, 1 bit por valor, o primeiro no bit menos significativo |
| `ints(n)` | com `n = 0`, nada; com `n = 1`, `zigzag` do valor. Com `n >= 2`, 1 byte de modo, depois conforme abaixo |
| `trechos(n)` | `uints(n)` com os tamanhos em bytes, depois todos os trechos concatenados |
| `textos(n)` | `trechos(n)`, cada um em UTF-8 válido. Com `n >= 2`, no lugar da largura pode vir `03`: aí não há tamanhos, e cada texto termina em um byte zero |
| `deflate(x)` | `varint` com o tamanho de `x`, depois `x` em deflate puro (RFC 1951), sem cabeçalho zlib nem gzip |

Modos de `ints(n)`, para valores de 64 bits com sinal:

- `0`, base: `zigzag` do mínimo, `uints(n)` com `valor - mínimo`.
- `1`, delta: `zigzag` do primeiro valor, `zigzag` da menor diferença, `uints(n-1)` com `diferença - menor diferença`. Toda diferença DEVE caber em 64 bits com sinal. Uma sequência regular ocupa poucos bytes, tenha o tamanho que tiver.

## Arquivo

| Campo | Conteúdo |
|---|---|
| assinatura | `52 4f 4a` ("ROJ") |
| versão | `05`, somado a `80` se o corpo está compactado |
| corpo | a coluna raiz; compactado, `deflate(coluna raiz)` |
| CRC | CRC-32 (IEEE) de tudo que vem antes, 4 bytes |

A coluna raiz é uma `coluna(1)`: o documento inteiro é o único valor dela.

## Coluna

`coluna(n)` guarda `n` valores:

1. 1 byte de tipo. Somado a `10`: há nulos.
2. Se há nulos: `mapa(n)`, 1 = nulo. Daqui em diante, `n` conta só os não nulos.
3. A carga do tipo.

| Tipo | Nome | Carga |
|---|---|---|
| `00` | nulo | vazia; todos os valores são nulos |
| `01` | int | `ints(n)` |
| `02` | float | `n` valores de 64 bits, em planos como em `uints` |
| `03` | decimal | 1 byte de escala `e` (0 a 9), `ints(n)` com módulo menor que 2^53. Valor = inteiro / 10^e, em divisão de 64 bits |
| `04` | texto | `textos(n)` |
| `05` | dicionário | `varint` q (até `n`), 1 byte de tipo, carga desse tipo com os q valores distintos, `uints(n)` com os índices. O tipo só pode ser `01`, `02`, `03`, `04`, `0a`, `0b`, `0c` ou `0e`, sem marcas |
| `06` | bool | `mapa(n)` |
| `07` | lista | `uints(n)` com os tamanhos, `coluna(soma dos tamanhos)` com os itens em sequência |
| `08` | objeto | com `n = 1`, um registro. Senão, `varint` com a quantidade de campos, depois os campos |
| `09` | misto | `varint` q (até `n`), `uints(n)` com o número da coluna de cada valor, depois q colunas |
| `0a` | int grande | `textos(n)` em decimal, sem zeros à esquerda. Para inteiros além de 64 bits |
| `0b` | data | ver abaixo |
| `0c` | UUID | 16 bytes por valor. Quem lê recebe o texto `8-4-4-4-12` em hexadecimal minúsculo |
| `0d` | mapa | objetos cujas chaves são dados, ver abaixo |
| `0e` | bytes | `trechos(n)` |
| `0f` | registros | só com `n >= 2`: n registros em sequência |

**Campo de objeto**, com `n` diferente de 1:

1. `bytes` com o nome.
2. O byte de tipo da coluna de valores, somado a:
   - `20`, se há objetos sem esse campo;
   - `40`, se o tamanho do resto vem a seguir;
   - `80`, se o resto está compactado. Exige `40`.
3. Com `40`: `varint` com o tamanho do resto em bytes. Permite pular o campo sem ler.
4. O resto, que com `80` vai em `deflate`: com `20`, `mapa(n)` (1 = ausente); depois, o que falta da coluna, que guarda só os presentes.

Um campo NÃO DEVE ser compactado se já está dentro de um conteúdo compactado. Quem grava DEVERIA pôr `40` em campo com 64 bytes ou mais, a não ser que o corpo todo vá em um deflate só: ali o tamanho não poupa trabalho e atrapalha a compactação. Pelo mesmo motivo, ali DEVERIA usar textos terminados em zero, se nenhum contiver zero e eles tiverem 6 bytes ou mais em média. Documento grande DEVERIA manter os tamanhos, para quem abre poder pular campos.

**Registro:** um objeto só, sem os tamanhos que uma coluna de um valor dispensa. Para cada campo, o nome em UTF-8 e depois um byte abaixo de `20`, que termina o nome:

| Byte | O que vem a seguir |
|---|---|
| `00` a `0e` | a carga desse tipo, com `n = 1`. Exceção: texto (`04`) vai até o primeiro byte zero, sem tamanho |
| `10` a `1e` | o tipo é o byte menos `10`. `varint` com o tamanho do resto, depois a carga normal do tipo |
| `0f` | 1 byte de tipo (`00` a `0e`), `varint` com o tamanho do resto, depois a carga em `deflate` |
| `1f` | fim do registro; não tem nome antes |

Texto que contém byte zero DEVE usar a forma com tamanho. Objeto com nome de campo que contém caractere abaixo de U+0020 não cabe em registro: use mapa. Quem grava DEVERIA pôr tamanho em campo de 1024 bytes ou mais, com a mesma ressalva.

**Data:** texto no formato `AAAA-MM-DD`, com hora e fuso opcionais, de 0001 a 9999. Quem lê recebe o texto idêntico.

1. 1 byte de formato: `0` só data, `1` segundos, `2` milissegundos, `3` microssegundos. Somado a `4`: separador é espaço em vez de `T` (não vale para `0`). Somado a `8`: a fração é omitida quando vale zero (só vale para `2` e `3`).
2. `bytes` com o fuso comum a todos: vazio, `Z` ou `+HH:MM`/`-HH:MM`. Vazio no formato `0`.
3. `ints(n)`: dias, segundos, milissegundos ou microssegundos desde 1970-01-01, na hora local escrita no texto.

**Mapa:** mesmo significado de objeto, para quando há chaves demais para dar uma coluna a cada uma, como em `{"u123": {...}, "u456": {...}}`.

1. `uints(n)` com a quantidade de campos de cada objeto.
2. Os nomes, em sequência: 1 byte de tipo, sem marcas (`04`, `05` com textos, `0b` ou `0c`), e a carga dele.
3. `coluna(total de campos)` com os valores, um nível abaixo.

Quem grava DEVE usar mapa quando os campos distintos passam de 32 e campos distintos x objetos > 8 x total de campos. Sem isso, tamanho e tempo crescem ao quadrado. DEVERIA usar também quando passam de 32, o total de campos é menor que 4 x campos distintos e os valores são todos do mesmo tipo.

**Registros:** servem para poucos objetos com quase nada em comum, caso em que uma coluna por campo só acrescentaria mapas de ausentes.

A escolha dos demais tipos é livre para quem grava, desde que os valores voltem iguais.

## Sequência

Vários documentos em um arquivo ou conexão, gravados e lidos aos poucos: log, exportação grande, resposta que chega em partes.

1. `52 4f 4a 53` ("ROJS").
2. Zero ou mais blocos, até o fim do fluxo: `varint` com o tamanho e um arquivo ROJSON completo, cuja raiz é uma lista de registros.

O conteúdo é a junção das listas. Para acrescentar registros, basta escrever outro bloco no fim. Quem lê DEVE recusar fluxo que termina no meio de um bloco e DEVE limitar o tamanho do bloco antes de reservar memória.

## Envio por código

Uso opcional. Conteúdos em bytes que quem recebe já tem, como imagens, viajam só como um código. O formato não muda: a mensagem é um documento comum, um objeto com estes campos:

| Campo | Conteúdo |
|---|---|
| `rojson-blobs` | inteiro `1`, a versão deste envio |
| `doc` | o documento, com cada valor em bytes trocado por: `00` e o próprio conteúdo; ou `01` e o SHA-256 dele, 32 bytes |
| `blobs` | lista de conteúdos completos, em qualquer ordem. Pode faltar |

1. Quem envia manda `doc`. Se souber o que falta a quem recebe, põe esses conteúdos em `blobs`.
2. Quem recebe calcula o SHA-256 de cada item de `blobs` e guarda o item sob esse código. Depois troca os códigos de `doc` pelos conteúdos guardados. Itens que `doc` não usa PODEM ser descartados.
3. Se faltar algum, pede os códigos em hexadecimal minúsculo. A resposta é uma mensagem só com `blobs`, sem `doc`.

Quem recebe DEVE calcular o código a partir do conteúdo, e NÃO DEVE aceitar um código informado. Quem envia DEVE conferir se quem pede tem acesso ao conteúdo: conhecer o código não é permissão. O modo como o pedido viaja é livre.

## Quem lê

- DEVE aceitar todo arquivo conforme esta especificação, dentro dos seus limites.
- DEVE recusar o resto com erro tratado: assinatura, versão, CRC, tipo, modo, largura, índice ou UTF-8 inválido; conteúdo truncado ou sobrando; campo repetido; tamanho de campo que não confere; valor fora dos limites da seção "Modelo de dados".
- DEVE recusar mais de 128 níveis. A raiz é o nível 0; lista, objeto, mapa e misto põem seu conteúdo um nível abaixo.
- DEVE limitar o tamanho aberto e o total de valores: poucos bytes podem declarar um conteúdo enorme. Ver "Limites".
- NÃO DEVE arredondar inteiro em silêncio. Em JavaScript, inteiro além de 2^53 - 1 vira `BigInt`.
- PODE abrir só alguns campos. Nesse caso, o conteúdo pulado não é validado além do CRC.

Linguagens que separam inteiro de float DEVEM preservar a diferença: `01` e `0a` são inteiros; `02` e `03` são float. Em JavaScript, `1.0` regravado vira o inteiro `1`.

Quem lê DEVE devolver datas e UUID como texto por padrão, e PODE oferecer a opção de convertê-los para tipos da linguagem.

## Limites

Colunas constantes ocupam zero bytes por valor. Por isso, quem lê DEVE limitar o que abre pelo tamanho do que recebeu, e DEVE cobrar cada item antes de reservar memória para ele.

| Limite | Padrão, com `n` = bytes recebidos |
|---|---|
| valores | o menor entre 50.000.000 e 262.144 + 8 × `n` |
| bytes abertos | o menor entre 1 GiB e 16 MiB + 64 × `n` |

- O total de valores soma os de todas as colunas. Campo ausente conta 1/8. Em lista de objetos, cada campo declarado conta mais 1, mesmo que a lista tenha zero objetos.
- Em sequência, `n` é o tamanho de cada bloco.
- Quem chama PODE informar outros limites. Uma implementação PODE ter padrão menor.
- Um dado muito repetitivo pode passar do padrão: um milhão de valores iguais cabe em poucos bytes. Quem espera isso informa um limite maior.
- Item de dicionário usado muitas vezes DEVE ser compartilhado, ou cada cópia DEVE contar no total de bytes.
- Nome de campo com mais de 64 bytes também conta no total de bytes: em lista com dois objetos ou mais, o tamanho do nome vezes a quantidade de objetos da lista; em mapas, o tamanho do nome a cada uso.
- Ao converter texto em inteiro, o limite de 4.300 dígitos DEVE ser conferido antes.

## Segurança

O CRC detecta acidente, não adulteração: para isso, use assinatura digital ou TLS. O formato não contém código executável. Em linguagens com protótipos, um campo chamado `__proto__` DEVE virar um campo comum.

## Identificação

Extensão `.rojson`. Tipo para HTTP, ainda sem registro na IANA: `application/vnd.rojson`.

## Conformidade

`conformance.json` traz os casos que toda implementação DEVE passar:

- `valid`: ler `hex` (hexadecimal) dá o mesmo dado que o texto em `json`. Regravar e ler de novo também. O que JSON não tem vai marcado: `{"$bytes": hexadecimal}` e `{"$float": "NaN", "inf" ou "-inf"}`.
- `invalid`: ler `hex` falha com erro tratado.

| Linguagem | Arquivo | Requisitos |
|---|---|---|
| Python, biblioteca | `packages/python/` (`import rojson`) | núcleo de `packages/rust/`, compilado |
| Python, referência | `spec/rojson_ref.py` | só biblioteca padrão; lenta, para estudo e testes |
| JavaScript | `packages/javascript/` | sem dependências; usa `node:zlib` em Node e, no navegador, leitor de deflate próprio |
| PHP | `packages/php/` | PHP 8.1 com `zlib`; sem dependências |
| PHP, extensão | `packages/php-ext/` | PHP 8.1; núcleo em Rust |
| Java | `packages/java/` | Java 17; sem dependências |
| .NET | `packages/dotnet/` | .NET 8; sem dependências, com leitor de deflate próprio |
| Go | `packages/go/` | Go 1.23; só com a biblioteca padrão |
| Ruby | `packages/ruby/` | Ruby 3.2; sem dependências |
| Dart | `packages/dart/` | Dart 3.3; sem dependências, com leitor de deflate próprio |
| Swift | `packages/swift/` | Swift 5.9; usa a `zlib` do sistema |
| C e C++ | `packages/c/` | C11 ou C++17, com `zlib` |
| Rust | `packages/rust/` | `flate2`, `libdeflater`, `crc32fast` e `foldhash`; sem `unsafe` próprio |
