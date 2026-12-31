# ROJSON 0.5

ROJSON guarda y transporta datos en columnas, como bytes. Todos los datos que caben en JSON (RFC 8259) caben en ROJSON, y se puede implementar en cualquier lenguaje. Cualquiera puede escribir, usar, publicar y vender una implementación de ROJSON sin pedir permiso.

Los archivos usan la extensión `.rojson`. Un archivo se abre con la misma versión 0.x que lo escribió.

DEBE, NO DEBE, DEBERÍA y PUEDE, también en plural, tienen el significado de MUST, MUST NOT, SHOULD y MAY en la RFC 2119.

## Diferencias con JSON

| Aspecto | JSON | ROJSON |
|---|---|---|
| Nombre de campo | repetido en cada objeto | escrito una vez por columna |
| Campo repetido en un objeto | comportamiento impredecible | prohibido |
| Entero mayor que 2^53 | puede perder precisión | siempre exacto |
| Texto con un surrogate aislado | permitido, resultado impredecible | prohibido |
| Fecha y hora | texto común | sigue siendo texto para el usuario, se transporta como número |
| Datos dañados | pueden pasar inadvertidos | se detectan con CRC-32 |
| Abrir solo una parte | hay que leerlo todo | se saltan los campos no solicitados |
| Bytes (imagen, archivo) | solo como texto en base64, un 33 % más grande | un tipo propio, sin sobrecarga |
| NaN e infinito | no existen | se conservan |
| Varios documentos en un mismo flujo | por convención (JSON Lines) | flujo |
| Legible para las personas | **sí** | no; necesita una herramienta (`rojson inspect`) |

## Modelo de datos

Nulo, booleano, entero, float (IEEE 754 de 64 bits), texto Unicode, bytes, lista y objeto. La raíz puede ser cualquiera de ellos.

- Un texto NO DEBE contener un surrogate aislado.
- Un float puede ser NaN o infinito. La carga (payload) de un NaN no tiene significado.
- Un entero tiene como máximo 4300 caracteres en decimal, incluido el signo.
- El orden de los campos de un objeto no tiene significado y puede cambiar.
- Un campo ausente y un campo nulo son cosas distintas, y la diferencia se conserva.

Todo JSON que respeta estos límites vuelve con el mismo valor.

## Primitivas

Los enteros de ancho fijo son little-endian.

| Nombre | Codificación |
|---|---|
| `varint` | LEB128 sin signo, hasta 10 bytes, valor menor que 2^64 |
| `zigzag` | `varint` de `2n` si `n >= 0`; si no, de `-2n - 1` |
| `bytes` | `varint` con el tamaño, luego los bytes |
| `uints(n)` | con `n = 0`, nada; con `n = 1`, `varint` del valor. Con `n >= 2`, 1 byte con el ancho `w` en bits (0, 1, 2, 4, 8, 16, 32 o 64), luego `ceil(n*w/8)` bytes. Por debajo de 8 bits, el primer valor ocupa los bits menos significativos. Por encima de 8, los bytes se guardan en planos: el byte menos significativo de todos los valores, luego el byte siguiente de todos los valores, y así sucesivamente. Con `w = 0`, todos los valores son cero |
| `bitmap(n)` | mapa de bits: `ceil(n/8)` bytes, 1 bit por valor, el primero en el bit menos significativo |
| `ints(n)` | con `n = 0`, nada; con `n = 1`, `zigzag` del valor. Con `n >= 2`, 1 byte de modo y luego lo que se describe abajo |
| `chunks(n)` | `uints(n)` con los tamaños en bytes, luego todos los fragmentos concatenados |
| `texts(n)` | `chunks(n)`, cada uno en UTF-8 válido. Con `n >= 2`, el ancho puede sustituirse por `03`: entonces no hay tamaños y cada texto termina en un byte cero |
| `deflate(x)` | `varint` con el tamaño de `x`, luego `x` en deflate puro (RFC 1951), sin cabeceras de zlib ni de gzip |

Modos de `ints(n)`, para valores de 64 bits con signo:

- `0`, base: `zigzag` del mínimo y `uints(n)` con cada valor menos el mínimo.
- `1`, delta: `zigzag` del primer valor, `zigzag` de la diferencia mínima y `uints(n-1)` con cada diferencia menos la diferencia mínima. Cada diferencia DEBE caber en un entero de 64 bits con signo. Una secuencia regular ocupa unos pocos bytes, sea cual sea su longitud.

## Archivo

| Campo | Contenido |
|---|---|
| firma | `52 4f 4a` ("ROJ") |
| versión | `05`, más `80` si el cuerpo está comprimido |
| cuerpo | la columna raíz; si está comprimido, la columna raíz en `deflate` |
| CRC | CRC-32 (IEEE) de todo lo anterior, 4 bytes |

La columna raíz es una `column(1)`: el documento completo es su único valor.

## Columna

`column(n)` guarda `n` valores:

1. 1 byte de tipo. Más `10`: hay nulos.
2. Si hay nulos: `bitmap(n)`, 1 = nulo. A partir de aquí, `n` cuenta solo los valores no nulos.
3. La carga (payload) del tipo.

| Tipo | Nombre | Carga |
|---|---|---|
| `00` | nulo | vacía; todos los valores son nulos |
| `01` | int | `ints(n)` |
| `02` | float | `n` valores de 64 bits, en planos como en `uints` |
| `03` | decimal | 1 byte de escala `e` (0 a 9), `ints(n)` con magnitud menor que 2^53. Valor = entero / 10^e, como división de 64 bits |
| `04` | texto | `texts(n)` |
| `05` | diccionario | `varint` q (hasta `n`), 1 byte de tipo, la carga de ese tipo con los q valores distintos, `uints(n)` con los índices. El tipo solo puede ser `01`, `02`, `03`, `04`, `0a`, `0b`, `0c` o `0e`, sin indicadores |
| `06` | bool | `bitmap(n)` |
| `07` | lista | `uints(n)` con las longitudes, luego una columna con los elementos en secuencia, `column(t)`, donde t es la suma de las longitudes |
| `08` | objeto | con `n = 1`, un registro. En los demás casos, `varint` con el número de campos, luego los campos |
| `09` | mixto | `varint` q (hasta `n`), `uints(n)` con el número de columna de cada valor, luego q columnas |
| `0a` | int grande | `texts(n)` en decimal, sin ceros a la izquierda. Para enteros de más de 64 bits |
| `0b` | fecha | ver más abajo |
| `0c` | UUID | 16 bytes por valor. El lector obtiene el texto `8-4-4-4-12` en hexadecimal en minúsculas |
| `0d` | mapa | objetos cuyas claves son datos, ver más abajo |
| `0e` | bytes | `chunks(n)` |
| `0f` | registros | solo con `n >= 2`: n registros en secuencia |

**Campo de objeto**, con `n` distinto de 1:

1. `bytes` con el nombre.
2. El byte de tipo de la columna de valores, más:
   - `20`, si hay objetos sin este campo;
   - `40`, si a continuación va el tamaño del resto;
   - `80`, si el resto está comprimido. Requiere `40`.
3. Con `40`: `varint` con el tamaño del resto en bytes. Permite saltar el campo sin leerlo.
4. El resto, que con `80` va en `deflate`: con `20`, `bitmap(n)` (1 = ausente); luego lo que queda de la columna, que guarda solo los valores presentes.

Un campo NO DEBE comprimirse si ya está dentro de contenido comprimido. Un escritor DEBERÍA activar `40` en los campos de 64 bytes o más, salvo que todo el cuerpo vaya en un único deflate: ahí el tamaño no ahorra trabajo y perjudica la compresión. Por el mismo motivo, en ese caso DEBERÍA usar textos terminados en cero, si ninguno contiene un byte cero y tienen 6 bytes o más en promedio. Un documento grande DEBERÍA conservar los tamaños, para que los lectores puedan saltar campos.

**Registro:** un solo objeto, sin los tamaños que una columna de un valor no necesita. Por cada campo, el nombre en UTF-8 y luego un byte menor que `20`, que termina el nombre:

| Byte | Qué sigue |
|---|---|
| `00` a `0e` | la carga de ese tipo, con `n = 1`. Excepción: el texto (`04`) llega hasta el primer byte cero, sin tamaño |
| `10` a `1e` | el tipo es el byte menos `10`. `varint` con el tamaño del resto, luego la carga normal del tipo |
| `0f` | 1 byte de tipo (`00` a `0e`), `varint` con el tamaño del resto, luego la carga en `deflate` |
| `1f` | fin del registro; sin nombre delante |

Un texto que contiene un byte cero DEBE usar la forma con tamaño. Un objeto con un nombre de campo que contiene un carácter menor que U+0020 no cabe en un registro: se usa un mapa. Un escritor DEBERÍA indicar el tamaño en los campos de 1024 bytes o más, con la misma excepción anterior.

**Fecha:** texto con la forma `YYYY-MM-DD`, con hora y desfase horario opcionales, del año 0001 al 9999. El lector obtiene el texto idéntico.

1. 1 byte de formato: `0` solo fecha, `1` segundos, `2` milisegundos, `3` microsegundos. Más `4`: el separador es un espacio en lugar de `T` (no válido para `0`). Más `8`: la fracción se omite cuando es cero (válido solo para `2` y `3`).
2. `bytes` con el desfase horario común a todos los valores: vacío, `Z` o `+HH:MM`/`-HH:MM`. Vacío en el formato `0`.
3. `ints(n)`: días, segundos, milisegundos o microsegundos desde 1970-01-01, en la hora local escrita en el texto.

**Mapa:** el mismo significado que un objeto, para cuando hay demasiadas claves como para dar una columna a cada una, como en `{"u123": {...}, "u456": {...}}`.

1. `uints(n)` con el número de campos de cada objeto.
2. Los nombres, en secuencia: 1 byte de tipo, sin indicadores (`04`, `05` con textos, `0b` o `0c`), y su carga.
3. Una columna con los valores, un nivel por debajo: `column(t)`, donde t es el número total de campos.

Un escritor DEBE usar un mapa cuando hay más de 32 campos distintos y campos distintos x objetos > 8 x número total de campos. Sin eso, el tamaño y el tiempo crecen de forma cuadrática. También DEBERÍA usarlo cuando hay más de 32, el número total de campos es menor que 4 x campos distintos y todos los valores tienen el mismo tipo.

**Registros:** para unos pocos objetos con casi nada en común, donde una columna por campo solo añadiría mapas de bits de valores ausentes.

La elección entre los demás tipos corresponde al escritor, siempre que los valores vuelvan iguales.

## Flujo

Varios documentos en un mismo archivo o conexión, escritos y leídos poco a poco: un log, una exportación grande, una respuesta que llega por partes.

1. `52 4f 4a 53` ("ROJS").
2. Cero o más bloques, hasta el final del flujo: `varint` con el tamaño y un archivo ROJSON completo cuya raíz es una lista de registros.

El contenido es la concatenación de las listas. Para añadir registros, se escribe otro bloque al final. Un lector DEBE rechazar un flujo que termina en mitad de un bloque y DEBE limitar el tamaño de un bloque antes de reservar memoria.

## Envío por hash

Opcional. Los contenidos de bytes que el receptor ya tiene, como las imágenes, viajan solo como un hash. El formato no cambia: el mensaje es un documento normal, un objeto con estos campos:

| Campo | Contenido |
|---|---|
| `rojson-blobs` | entero `1`, la versión de este esquema |
| `doc` | el documento, con cada valor de bytes sustituido por: `00` y el propio contenido; o `01` y su SHA-256, 32 bytes |
| `blobs` | lista de contenidos completos, en cualquier orden. Puede estar ausente |

1. El emisor envía `doc`. Si sabe qué le falta al receptor, pone esos contenidos en `blobs`.
2. El receptor calcula el SHA-256 de cada elemento de `blobs` y guarda el elemento usando ese hash como clave. Luego sustituye los hashes de `doc` por los contenidos guardados. Los elementos que `doc` no usa PUEDEN descartarse.
3. Si falta alguno, pide los hashes en hexadecimal en minúsculas. La respuesta es un mensaje solo con `blobs`, sin `doc`.

El receptor DEBE calcular el hash a partir del contenido y NO DEBE aceptar un hash que le hayan comunicado. El emisor DEBE comprobar que quien pide tiene acceso al contenido: conocer el hash no es un permiso. La forma en que viaja la petición la decide la aplicación.

## Lectores

- DEBEN aceptar todo archivo que cumpla esta especificación, dentro de sus límites.
- DEBEN rechazar todo lo demás con un error controlado: firma, versión, CRC, tipo, modo, ancho, índice o UTF-8 no válidos; contenido truncado o sobrante; campo repetido; tamaño de campo que no coincide; valor fuera de los límites de "Modelo de datos".
- DEBEN rechazar más de 128 niveles. La raíz es el nivel 0; lista, objeto, mapa y mixto ponen su contenido un nivel por debajo.
- DEBEN limitar el tamaño abierto y el número total de valores: unos pocos bytes pueden declarar un contenido enorme. Ver "Límites".
- NO DEBEN redondear enteros sin avisar. En JavaScript, un entero mayor que 2^53 - 1 se convierte en un `BigInt`.
- PUEDEN abrir solo algunos campos. En ese caso, el contenido saltado no se valida más allá del CRC.

Los lenguajes que separan entero y float DEBEN conservar la diferencia: `01` y `0a` son enteros; `02` y `03` son float. En JavaScript, `1.0` escrito de nuevo se convierte en el entero `1`.

Un lector DEBE devolver las fechas y los UUID como texto por defecto, y PUEDE ofrecer una opción para convertirlos a tipos del lenguaje.

## Límites

Las columnas constantes ocupan cero bytes por valor. Por eso, un lector DEBE limitar lo que abre según el tamaño de lo que recibió, y DEBE contar cada elemento antes de reservar memoria para él.

| Límite | Valor por defecto, con `n` = bytes recibidos |
|---|---|
| valores | el menor entre 50 000 000 y 262 144 + 8 × `n` |
| bytes abiertos | el menor entre 1 GiB y 16 MiB + 64 × `n` |

- El número total de valores suma los de todas las columnas. Un campo ausente cuenta 1/8. En una lista de objetos, cada campo declarado cuenta 1 más, aunque la lista tenga cero objetos.
- En un flujo, `n` es el tamaño de cada bloque.
- Quien llama PUEDE establecer otros límites. Una implementación PUEDE tener un valor por defecto menor.
- Los datos muy repetitivos pueden superar el valor por defecto: un millón de valores iguales cabe en unos pocos bytes. Quien espera algo así establece un límite mayor.
- Un elemento de diccionario usado muchas veces DEBE compartirse, o cada copia DEBE contar en el total de bytes.
- Un nombre de campo de más de 64 bytes también cuenta en el total de bytes: en una lista de dos o más objetos, el tamaño del nombre por el número de objetos de la lista; en los mapas, el tamaño del nombre en cada uso.
- Al convertir texto a entero, el límite de 4300 dígitos DEBE comprobarse primero.

## Seguridad

El CRC detecta accidentes, no manipulaciones: para eso, se usa una firma digital o TLS. El formato no contiene código ejecutable. En los lenguajes con prototipos, un campo llamado `__proto__` DEBE convertirse en un campo normal.

## Identificación

Extensión `.rojson`. Tipo de medio HTTP, aún no registrado en la IANA: `application/vnd.rojson`.

## Conformidad

`conformance.json` contiene los casos que toda implementación DEBE superar:

- `valid`: leer `hex` (hexadecimal) da los mismos datos que el texto de `json`. Escribirlos y volver a leerlos, también. Lo que JSON no tiene va marcado: `{"$bytes": hexadecimal}` y `{"$float": "NaN", "inf" or "-inf"}`.
- `invalid`: leer `hex` falla con un error controlado.

| Lenguaje | Ubicación | Requisitos |
|---|---|---|
| Python, biblioteca | `packages/python/` (`import rojson`) | núcleo compilado de `packages/rust/` |
| Python, referencia | `spec/rojson_ref.py` | solo la biblioteca estándar; lenta, para estudio y pruebas |
| JavaScript | `packages/javascript/` | sin dependencias; usa `node:zlib` en Node.js y su propio descompresor en el navegador |
| PHP | `packages/php/` | PHP 8.1 con `zlib`; sin dependencias |
| PHP, extensión | `packages/php-ext/` | PHP 8.1; núcleo en Rust |
| Java | `packages/java/` | Java 17; sin dependencias |
| .NET | `packages/dotnet/` | .NET 8; sin dependencias, con su propio descompresor |
| Go | `packages/go/` | Go 1.23; solo la biblioteca estándar |
| Ruby | `packages/ruby/` | Ruby 3.2; sin dependencias |
| Dart | `packages/dart/` | Dart 3.3; sin dependencias, con su propio descompresor |
| Swift | `packages/swift/` | Swift 5.9; usa la `zlib` del sistema |
| C y C++ | `packages/c/` | C11 o C++17, con `zlib` |
| Rust | `packages/rust/` | `flate2`, `libdeflater`, `crc32fast` y `foldhash`; sin `unsafe` propio |
