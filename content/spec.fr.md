# ROJSON 0.5

ROJSON stocke et transporte des données en colonnes, sous forme d'octets. Toutes les données représentables en JSON (RFC 8259) le sont en ROJSON, et le format peut être implémenté dans n'importe quel langage. Tout le monde peut écrire, utiliser, publier et vendre une implémentation de ROJSON, sans demander d'autorisation.

Les fichiers portent l'extension `.rojson`. Un fichier s'ouvre avec la même version 0.x que celle qui l'a écrit.

DOIT, NE DOIT PAS, DEVRAIT et PEUT ont le sens donné à MUST, MUST NOT, SHOULD et MAY dans la RFC 2119.

## Différences avec JSON

| Point | JSON | ROJSON |
|---|---|---|
| Nom de champ | répété dans chaque objet | écrit une seule fois par colonne |
| Champ répété dans un objet | comportement imprévisible | interdit |
| Entier supérieur à 2^53 | peut perdre en précision | toujours exact |
| Texte avec un surrogate isolé | autorisé, résultat imprévisible | interdit |
| Date et heure | simple texte | toujours du texte pour l'utilisateur, transporté sous forme de nombre |
| Données corrompues | peuvent passer inaperçues | détectées par CRC-32 |
| Ouverture d'une partie seulement | il faut tout lire | les champs non demandés sont sautés |
| Octets (image, fichier) | seulement en texte base64, 33 % plus gros | un type dédié, sans surcoût |
| NaN et infini | n'existent pas | conservés |
| Plusieurs documents dans un même flux | par convention (JSON Lines) | flux |
| Lisible par un humain | **oui** | non ; nécessite un outil (`rojson inspect`) |

## Modèle de données

Null, booléen, entier, flottant (IEEE 754 de 64 bits), texte Unicode, octets, liste et objet. La racine peut être n'importe lequel d'entre eux.

- Un texte NE DOIT PAS contenir de surrogate isolé.
- Un flottant peut être NaN ou infini. Le contenu interne (payload) d'un NaN n'a pas de signification.
- Un entier a au plus 4300 caractères en décimal, signe compris.
- L'ordre des champs d'un objet n'a pas de signification et peut changer.
- Un champ absent et un champ null sont deux choses différentes, et la différence est conservée.

Tout JSON qui respecte ces limites revient avec la même valeur.

## Primitives

Les entiers de largeur fixe sont en little-endian.

| Nom | Encodage |
|---|---|
| `varint` | LEB128 non signé, jusqu'à 10 octets, valeur inférieure à 2^64 |
| `zigzag` | `varint` de `2n` si `n >= 0`, sinon de `-2n - 1` |
| `bytes` | `varint` avec la taille, puis les octets |
| `uints(n)` | avec `n = 0`, rien ; avec `n = 1`, `varint` de la valeur. Avec `n >= 2`, 1 octet avec la largeur `w` en bits (0, 1, 2, 4, 8, 16, 32 ou 64), puis `ceil(n*w/8)` octets. En dessous de 8 bits, la première valeur occupe les bits de poids faible. Au-dessus de 8, les octets sont stockés en plans : l'octet de poids faible de toutes les valeurs, puis l'octet suivant de toutes les valeurs, et ainsi de suite. Avec `w = 0`, toutes les valeurs sont à zéro |
| `bitmap(n)` | `ceil(n/8)` octets, 1 bit par valeur, la première dans le bit de poids faible |
| `ints(n)` | avec `n = 0`, rien ; avec `n = 1`, `zigzag` de la valeur. Avec `n >= 2`, 1 octet de mode, puis ce qui est décrit ci-dessous |
| `chunks(n)` | `uints(n)` avec les tailles en octets, puis tous les segments concaténés |
| `texts(n)` | `chunks(n)`, chacun en UTF-8 valide. Avec `n >= 2`, la largeur peut être remplacée par `03` : il n'y a alors pas de tailles, et chaque texte se termine par un octet nul |
| `deflate(x)` | `varint` avec la taille de `x`, puis `x` en deflate brut (RFC 1951), sans en-tête zlib ni gzip |

Modes de `ints(n)`, pour des valeurs signées de 64 bits :

- `0`, base : `zigzag` du minimum, `uints(n)` avec `value - minimum`.
- `1`, delta : `zigzag` de la première valeur, `zigzag` de la plus petite différence, `uints(n-1)` avec `difference - smallest difference`. Chaque différence DOIT tenir dans un entier signé de 64 bits. Une suite régulière occupe quelques octets, quelle que soit sa longueur.

## Fichier

| Champ | Contenu |
|---|---|
| signature | `52 4f 4a` ("ROJ") |
| version | `05`, plus `80` si le corps est compressé |
| corps | la colonne racine ; si le corps est compressé, `deflate(root column)` |
| CRC | CRC-32 (IEEE) de tout ce qui précède, 4 octets |

La colonne racine est une `column(1)` : le document entier est sa seule valeur.

## Colonne

`column(n)` stocke `n` valeurs :

1. 1 octet de type. Plus `10` : il y a des valeurs null.
2. S'il y a des valeurs null : `bitmap(n)`, 1 = null. À partir d'ici, `n` ne compte que les valeurs non null.
3. La charge utile du type.

| Type | Nom | Charge utile |
|---|---|---|
| `00` | null | vide ; toutes les valeurs sont null |
| `01` | entier | `ints(n)` |
| `02` | flottant | `n` valeurs de 64 bits, en plans comme dans `uints` |
| `03` | décimal | 1 octet d'échelle `e` (0 à 9), `ints(n)` de valeur absolue inférieure à 2^53. Valeur = entier / 10^e, en division de 64 bits |
| `04` | texte | `texts(n)` |
| `05` | dictionnaire | `varint` q (au plus `n`), 1 octet de type, la charge utile de ce type avec les q valeurs distinctes, `uints(n)` avec les index. Le type ne peut être que `01`, `02`, `03`, `04`, `0a`, `0b`, `0c` ou `0e`, sans indicateurs |
| `06` | booléen | `bitmap(n)` |
| `07` | liste | `uints(n)` avec les longueurs, `column(sum of the lengths)` avec les éléments à la suite |
| `08` | objet | avec `n = 1`, un enregistrement. Sinon, `varint` avec le nombre de champs, puis les champs |
| `09` | mixte | `varint` q (au plus `n`), `uints(n)` avec le numéro de colonne de chaque valeur, puis q colonnes |
| `0a` | grand entier | `texts(n)` en décimal, sans zéros initiaux. Pour les entiers au-delà de 64 bits |
| `0b` | date | voir ci-dessous |
| `0c` | UUID | 16 octets par valeur. Le lecteur obtient le texte `8-4-4-4-12` en hexadécimal minuscule |
| `0d` | map | objets dont les clés sont des données, voir ci-dessous |
| `0e` | octets | `chunks(n)` |
| `0f` | enregistrements | seulement avec `n >= 2` : n enregistrements à la suite |

**Champ d'objet**, avec `n` différent de 1 :

1. `bytes` avec le nom.
2. L'octet de type de la colonne des valeurs, plus :
   - `20`, s'il y a des objets sans ce champ ;
   - `40`, si la taille du reste suit ;
   - `80`, si le reste est compressé. Exige `40`.
3. Avec `40` : `varint` avec la taille du reste en octets. Elle permet de sauter le champ sans le lire.
4. Le reste, qui avec `80` est en `deflate` : avec `20`, `bitmap(n)` (1 = absent) ; puis ce qui reste de la colonne, qui ne stocke que les valeurs présentes.

Un champ NE DOIT PAS être compressé s'il se trouve déjà dans un contenu compressé. Un encodeur DEVRAIT activer `40` pour les champs de 64 octets ou plus, sauf si le corps entier passe dans un seul deflate : la taille n'y épargne aucun travail et nuit à la compression. Pour la même raison, il DEVRAIT dans ce cas utiliser des textes terminés par un octet nul, si aucun ne contient d'octet nul et s'ils font en moyenne 6 octets ou plus. Un gros document DEVRAIT garder les tailles, pour que les lecteurs puissent sauter des champs.

**Enregistrement :** un objet seul, sans les tailles dont une colonne à une seule valeur n'a pas besoin. Pour chaque champ, le nom en UTF-8, puis un octet inférieur à `20`, qui termine le nom :

| Octet | Ce qui suit |
|---|---|
| `00` à `0e` | la charge utile de ce type, avec `n = 1`. Exception : le texte (`04`) va jusqu'au premier octet nul, sans taille |
| `10` à `1e` | le type est l'octet moins `10`. `varint` avec la taille du reste, puis la charge utile normale du type |
| `0f` | 1 octet de type (`00` à `0e`), `varint` avec la taille du reste, puis la charge utile en `deflate` |
| `1f` | fin de l'enregistrement ; aucun nom avant lui |

Un texte qui contient un octet nul DOIT utiliser la forme avec taille. Un objet dont un nom de champ contient un caractère inférieur à U+0020 ne peut pas être un enregistrement : utiliser une map. Un encodeur DEVRAIT indiquer la taille des champs de 1024 octets ou plus, avec la même exception que ci-dessus.

**Date :** texte de la forme `YYYY-MM-DD`, avec heure et décalage horaire facultatifs, de 0001 à 9999. Le lecteur obtient un texte identique.

1. 1 octet de disposition : `0` date seule, `1` secondes, `2` millisecondes, `3` microsecondes. Plus `4` : le séparateur est un espace au lieu de `T` (non valide pour `0`). Plus `8` : la fraction est omise quand elle est nulle (valide seulement pour `2` et `3`).
2. `bytes` avec le décalage horaire commun à toutes les valeurs : vide, `Z` ou `+HH:MM`/`-HH:MM`. Vide dans la disposition `0`.
3. `ints(n)` : jours, secondes, millisecondes ou microsecondes depuis 1970-01-01, dans l'heure locale écrite dans le texte.

**Map :** même sens qu'un objet, pour les cas où les clés sont trop nombreuses pour donner une colonne à chacune, comme dans `{"u123": {...}, "u456": {...}}`.

1. `uints(n)` avec le nombre de champs de chaque objet.
2. Les noms, à la suite : 1 octet de type, sans indicateurs (`04`, `05` avec des textes, `0b` ou `0c`), et sa charge utile.
3. `column(total number of fields)` avec les valeurs, un niveau plus bas.

Un encodeur DOIT utiliser une map quand il y a plus de 32 champs distincts et que champs distincts x objets > 8 x nombre total de champs. Sans cela, la taille et le temps croissent de façon quadratique. Il DEVRAIT aussi en utiliser une quand il y en a plus de 32, que le nombre total de champs est inférieur à 4 x champs distincts et que toutes les valeurs ont le même type.

**Enregistrements :** pour quelques objets qui n'ont presque rien en commun, où une colonne par champ ne ferait qu'ajouter des bitmaps de valeurs absentes.

Le choix entre les autres types revient à l'encodeur, du moment que les valeurs reviennent identiques.

## Flux

Plusieurs documents dans un même fichier ou une même connexion, écrits et lus petit à petit : un journal, un gros export, une réponse qui arrive par morceaux.

1. `52 4f 4a 53` ("ROJS").
2. Zéro, un ou plusieurs blocs, jusqu'à la fin du flux : `varint` avec la taille et un fichier ROJSON complet dont la racine est une liste d'enregistrements.

Le contenu est la concaténation des listes. Pour ajouter des enregistrements, il suffit d'écrire un autre bloc à la fin. Un lecteur DOIT rejeter un flux qui se termine au milieu d'un bloc et DOIT limiter la taille d'un bloc avant d'allouer de la mémoire.

## Envoi par empreinte

Facultatif. Les contenus en octets que le destinataire possède déjà, comme les images, ne voyagent que sous forme d'empreinte. Le format ne change pas : le message est un document ordinaire, un objet avec ces champs :

| Champ | Contenu |
|---|---|
| `rojson-blobs` | entier `1`, la version de ce mécanisme |
| `doc` | le document, où chaque valeur de type octets est remplacée par : `00` et le contenu lui-même ; ou `01` et son SHA-256, 32 octets |
| `blobs` | liste de contenus complets, dans n'importe quel ordre. Peut être absent |

1. L'expéditeur envoie `doc`. S'il sait ce qui manque au destinataire, il place ces contenus dans `blobs`.
2. Le destinataire calcule le SHA-256 de chaque élément de `blobs` et stocke l'élément sous cette empreinte. Il remplace ensuite les empreintes de `doc` par les contenus stockés. Les éléments que `doc` n'utilise pas PEUVENT être ignorés.
3. S'il en manque, il demande les empreintes en hexadécimal minuscule. La réponse est un message avec seulement `blobs`, sans `doc`.

Le destinataire DOIT calculer l'empreinte à partir du contenu, et NE DOIT PAS accepter une empreinte qu'on lui annonce. L'expéditeur DOIT vérifier que le demandeur a accès au contenu : connaître l'empreinte ne vaut pas autorisation. La façon dont la demande est transmise relève de l'application.

## Lecteurs

- Un lecteur DOIT accepter tout fichier conforme à cette spécification, dans la mesure de ses limites.
- Il DOIT rejeter tout le reste avec une erreur gérée : signature, version, CRC, type, mode, largeur, index ou UTF-8 invalide ; contenu tronqué ou en trop ; champ répété ; taille de champ qui ne correspond pas ; valeur hors des limites du « Modèle de données ».
- Il DOIT rejeter plus de 128 niveaux. La racine est le niveau 0 ; liste, objet, map et mixte placent leur contenu un niveau plus bas.
- Il DOIT limiter la taille après ouverture et le nombre total de valeurs : quelques octets peuvent déclarer un contenu énorme. Voir « Limites ».
- Il NE DOIT PAS arrondir les entiers sans le signaler. En JavaScript, un entier au-delà de 2^53 - 1 devient un `BigInt`.
- Il PEUT n'ouvrir que certains champs. Dans ce cas, le contenu sauté n'est pas validé au-delà du CRC.

Les langages qui distinguent entiers et flottants DOIVENT conserver la différence : `01` et `0a` sont des entiers ; `02` et `03` sont des flottants. En JavaScript, `1.0` réécrit devient l'entier `1`.

Un lecteur DOIT renvoyer les dates et les UUID sous forme de texte par défaut, et PEUT proposer une option pour les convertir en types du langage.

## Limites

Les colonnes constantes occupent zéro octet par valeur. Pour cette raison, un lecteur DOIT limiter ce qu'il ouvre en fonction de la taille de ce qu'il a reçu, et DOIT compter chaque élément avant d'allouer de la mémoire pour lui.

| Limite | Par défaut, avec `n` = octets reçus |
|---|---|
| valeurs | la plus petite valeur entre 50 000 000 et 262 144 + 8 × `n` |
| octets après ouverture | la plus petite valeur entre 1 Gio et 16 Mio + 64 × `n` |

- Le nombre total de valeurs additionne celles de toutes les colonnes. Un champ absent compte pour 1/8. Dans une liste d'objets, chaque champ déclaré compte pour 1 de plus, même si la liste ne contient aucun objet.
- Dans un flux, `n` est la taille de chaque bloc.
- L'appelant PEUT fixer d'autres limites. Une implémentation PEUT avoir une valeur par défaut plus basse.
- Des données très répétitives peuvent dépasser la valeur par défaut : un million de valeurs égales tiennent en quelques octets. Quiconque s'y attend fixe une limite plus haute.
- Un élément de dictionnaire utilisé plusieurs fois DOIT être partagé, sinon chaque copie DOIT être comptée dans le total d'octets.
- Un nom de champ de plus de 64 octets compte aussi dans le total d'octets : dans une liste de deux objets ou plus, la taille du nom multipliée par le nombre d'objets de la liste ; dans les maps, la taille du nom à chaque utilisation.
- Lors de la conversion d'un texte en entier, la limite de 4 300 chiffres DOIT être vérifiée d'abord.

## Sécurité

Le CRC détecte les accidents, pas la falsification : pour cela, utiliser une signature numérique ou TLS. Le format ne contient pas de code exécutable. Dans les langages à prototypes, un champ nommé `__proto__` DOIT devenir un champ ordinaire.

## Identification

Extension `.rojson`. Type de média HTTP, pas encore enregistré auprès de l'IANA : `application/vnd.rojson`.

## Conformité

`conformance.json` contient les cas que toute implémentation DOIT réussir :

- `valid` : lire `hex` (hexadécimal) donne les mêmes données que le texte de `json`. Les écrire puis les relire aussi. Ce qui n'existe pas en JSON est marqué : `{"$bytes": hexadecimal}` et `{"$float": "NaN", "inf" or "-inf"}`.
- `invalid` : lire `hex` échoue avec une erreur gérée.

| Langage | Emplacement | Prérequis |
|---|---|---|
| Python, bibliothèque | `packages/python/` (`import rojson`) | cœur compilé depuis `packages/rust/` |
| Python, référence | `spec/rojson_ref.py` | bibliothèque standard uniquement ; lente, pour l'étude et les tests |
| JavaScript | `packages/javascript/` | aucune dépendance ; utilise `node:zlib` dans Node.js et son propre décompresseur dans le navigateur |
| PHP | `packages/php/` | PHP 8.1 avec `zlib` ; aucune dépendance |
| PHP, extension | `packages/php-ext/` | PHP 8.1 ; cœur en Rust |
| Java | `packages/java/` | Java 17 ; aucune dépendance |
| .NET | `packages/dotnet/` | .NET 8 ; aucune dépendance, avec son propre décompresseur |
| Go | `packages/go/` | Go 1.23 ; bibliothèque standard uniquement |
| Ruby | `packages/ruby/` | Ruby 3.2 ; aucune dépendance |
| Dart | `packages/dart/` | Dart 3.3 ; aucune dépendance, avec son propre décompresseur |
| Swift | `packages/swift/` | Swift 5.9 ; utilise la `zlib` du système |
| C et C++ | `packages/c/` | C11 ou C++17, avec `zlib` |
| Rust | `packages/rust/` | `flate2`, `libdeflater`, `crc32fast` et `foldhash` ; aucun `unsafe` en propre |
