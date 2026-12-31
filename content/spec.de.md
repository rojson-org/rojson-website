# ROJSON 0.5

ROJSON speichert und überträgt Daten in Spalten, als Bytes. Alle Daten, die in JSON (RFC 8259) passen, passen in ROJSON, und das Format lässt sich in jeder Sprache implementieren. Alle dürfen eine ROJSON-Implementierung schreiben, verwenden, veröffentlichen und verkaufen, ohne um Erlaubnis zu fragen.

Dateien verwenden die Endung `.rojson`. Eine Datei lässt sich mit derselben 0.x-Version öffnen, die sie geschrieben hat.

MUSS, DARF NICHT (auch DARF KEIN), SOLLTE und KANN, auch im Plural, haben die Bedeutung von MUST, MUST NOT, SHOULD und MAY in RFC 2119.

## Unterschiede zu JSON

| Punkt | JSON | ROJSON |
|---|---|---|
| Feldname | in jedem Objekt wiederholt | einmal pro Spalte geschrieben |
| Doppeltes Feld in einem Objekt | unvorhersehbares Verhalten | verboten |
| Ganzzahl über 2^53 | kann an Genauigkeit verlieren | immer exakt |
| Text mit einem einzelnen Surrogat | erlaubt, Ergebnis unvorhersehbar | verboten |
| Datum und Uhrzeit | einfacher Text | für den Benutzer weiterhin Text, als Zahl übertragen |
| Beschädigte Daten | können unbemerkt bleiben | per CRC-32 erkannt |
| Nur einen Teil öffnen | alles muss gelesen werden | nicht angeforderte Felder werden übersprungen |
| Bytes (Bild, Datei) | nur als Base64-Text, 33 % größer | ein eigener Typ, ohne Mehraufwand |
| NaN und unendlich | gibt es nicht | bleiben erhalten |
| Mehrere Dokumente in einem Stream | per Konvention (JSON Lines) | Stream |
| Für Menschen lesbar | **ja** | nein; braucht ein Werkzeug (`rojson inspect`) |

## Datenmodell

null, boolescher Wert, Ganzzahl, Gleitkommazahl (64 Bit, IEEE 754), Unicode-Text, Bytes, Liste und Objekt. Die Wurzel kann jeder dieser Typen sein.

- Text DARF KEIN einzelnes Surrogat enthalten.
- Eine Gleitkommazahl kann NaN oder unendlich sein. Die Nutzdaten eines NaN haben keine Bedeutung.
- Eine Ganzzahl hat dezimal höchstens 4300 Zeichen, einschließlich des Vorzeichens.
- Die Reihenfolge der Felder eines Objekts hat keine Bedeutung und kann sich ändern.
- Ein fehlendes Feld und ein Feld mit dem Wert null sind verschiedene Dinge, und der Unterschied bleibt erhalten.

Jedes JSON innerhalb dieser Grenzen kommt mit demselben Wert zurück.

## Primitiven

Ganzzahlen mit fester Breite sind little-endian.

| Name | Kodierung |
|---|---|
| `varint` | LEB128 ohne Vorzeichen, bis zu 10 Byte, Wert unter 2^64 |
| `zigzag` | `varint` von `2n`, wenn `n >= 0`, sonst von `-2n - 1` |
| `bytes` | `varint` mit der Größe, dann die Bytes |
| `uints(n)` | bei `n = 0` nichts; bei `n = 1` `varint` des Werts. Bei `n >= 2` 1 Byte mit der Breite `w` in Bit (0, 1, 2, 4, 8, 16, 32 oder 64), dann `ceil(n*w/8)` Byte. Unter 8 Bit belegt der erste Wert die niederwertigsten Bits. Über 8 Bit werden die Bytes in Byte-Ebenen gespeichert: das niederwertigste Byte aller Werte, dann das nächste Byte aller Werte und so weiter. Bei `w = 0` sind alle Werte 0 |
| `bitmap(n)` | `ceil(n/8)` Byte, 1 Bit pro Wert, der erste im niederwertigsten Bit |
| `ints(n)` | bei `n = 0` nichts; bei `n = 1` `zigzag` des Werts. Bei `n >= 2` 1 Modusbyte, dann wie unten beschrieben |
| `chunks(n)` | `uints(n)` mit den Größen in Byte, dann alle Abschnitte aneinandergehängt |
| `texts(n)` | `chunks(n)`, jeder Abschnitt gültiges UTF-8. Bei `n >= 2` kann anstelle der Breite `03` stehen: Dann gibt es keine Größen, und jeder Text endet mit einem Nullbyte |
| `deflate(x)` | `varint` mit der Größe von `x`, dann `x` als reines deflate (RFC 1951), ohne zlib- oder gzip-Header |

Modi von `ints(n)`, für vorzeichenbehaftete 64-Bit-Werte:

- `0`, Basis: `zigzag` des Minimums, `uints(n)` mit `Wert - Minimum`.
- `1`, Delta: `zigzag` des ersten Werts, `zigzag` der kleinsten Differenz, `uints(n-1)` mit `Differenz - kleinste Differenz`. Jede Differenz MUSS in eine vorzeichenbehaftete 64-Bit-Ganzzahl passen. Eine regelmäßige Folge belegt wenige Bytes, unabhängig von ihrer Länge.

## Datei

| Feld | Inhalt |
|---|---|
| Signatur | `52 4f 4a` ("ROJ") |
| Version | `05`, plus `80`, wenn der Body komprimiert ist |
| Body | die Wurzelspalte; komprimiert `deflate(Wurzelspalte)` |
| CRC | CRC-32 (IEEE) über alles davor, 4 Byte |

Die Wurzelspalte ist eine `column(1)`: Das ganze Dokument ist ihr einziger Wert.

## Spalte

`column(n)` speichert `n` Werte:

1. 1 Typbyte. Plus `10`: Es gibt null-Werte.
2. Wenn es null-Werte gibt: `bitmap(n)`, 1 = null. Ab hier zählt `n` nur die Werte, die nicht null sind.
3. Die Nutzdaten des Typs.

| Typ | Name | Nutzdaten |
|---|---|---|
| `00` | null | leer; alle Werte sind null |
| `01` | int | `ints(n)` |
| `02` | float | `n` 64-Bit-Werte, in Byte-Ebenen wie bei `uints` |
| `03` | decimal | 1 Skalenbyte `e` (0 bis 9), `ints(n)` mit Betrag unter 2^53. Wert = Ganzzahl / 10^e, als 64-Bit-Division |
| `04` | Text | `texts(n)` |
| `05` | Wörterbuch | `varint` q (höchstens `n`), 1 Typbyte, die Nutzdaten dieses Typs mit den q verschiedenen Werten, `uints(n)` mit den Indizes. Der Typ kann nur `01`, `02`, `03`, `04`, `0a`, `0b`, `0c` oder `0e` sein, ohne Flags |
| `06` | bool | `bitmap(n)` |
| `07` | Liste | `uints(n)` mit den Längen, `column(Summe der Längen)` mit den Elementen hintereinander |
| `08` | Objekt | bei `n = 1` ein Datensatz. Sonst `varint` mit der Anzahl der Felder, dann die Felder |
| `09` | gemischt | `varint` q (höchstens `n`), `uints(n)` mit der Spaltennummer jedes Werts, dann q Spalten |
| `0a` | big int | `texts(n)` in Dezimalschreibweise, ohne führende Nullen. Für Ganzzahlen mit mehr als 64 Bit |
| `0b` | Datum | siehe unten |
| `0c` | UUID | 16 Byte pro Wert. Beim Lesen entsteht der Text `8-4-4-4-12` in hexadezimalen Kleinbuchstaben |
| `0d` | Map | Objekte, deren Schlüssel Daten sind, siehe unten |
| `0e` | Bytes | `chunks(n)` |
| `0f` | Datensätze | nur bei `n >= 2`: n Datensätze hintereinander |

**Objektfeld**, wenn `n` nicht 1 ist:

1. `bytes` mit dem Namen.
2. Das Typbyte der Wertespalte, plus:
   - `20`, wenn es Objekte ohne dieses Feld gibt;
   - `40`, wenn die Größe des Rests folgt;
   - `80`, wenn der Rest komprimiert ist. Erfordert `40`.
3. Mit `40`: `varint` mit der Größe des Rests in Byte. Damit lässt sich das Feld überspringen, ohne es zu lesen.
4. Der Rest, der mit `80` in `deflate` steht: mit `20` zuerst `bitmap(n)` (1 = fehlt); dann der verbleibende Teil der Spalte, die nur die vorhandenen Werte speichert.

Ein Feld DARF NICHT komprimiert werden, wenn es bereits in komprimiertem Inhalt liegt. Ein Encoder SOLLTE `40` bei Feldern ab 64 Byte setzen, außer wenn der ganze Body in ein einziges deflate kommt: Dort spart die Größe keine Arbeit und stört die Komprimierung. Aus demselben Grund SOLLTE er dort Texte mit abschließendem Nullbyte verwenden, wenn keiner ein Nullbyte enthält und sie im Durchschnitt mindestens 6 Byte lang sind. Ein großes Dokument SOLLTE die Größen behalten, damit Decoder Felder überspringen können.

**Datensatz:** ein einzelnes Objekt, ohne die Größen, die eine Spalte mit nur einem Wert nicht braucht. Für jedes Feld der Name in UTF-8 und dann ein Byte unter `20`, das den Namen beendet:

| Byte | Was folgt |
|---|---|
| `00` bis `0e` | die Nutzdaten dieses Typs, mit `n = 1`. Ausnahme: Text (`04`) reicht bis zum ersten Nullbyte, ohne Größe |
| `10` bis `1e` | der Typ ist das Byte minus `10`. `varint` mit der Größe des Rests, dann die normalen Nutzdaten des Typs |
| `0f` | 1 Typbyte (`00` bis `0e`), `varint` mit der Größe des Rests, dann die Nutzdaten in `deflate` |
| `1f` | Ende des Datensatzes; davor steht kein Name |

Text, der ein Nullbyte enthält, MUSS die Form mit Größe verwenden. Ein Objekt mit einem Feldnamen, der ein Zeichen unter U+0020 enthält, passt nicht in einen Datensatz: Dafür ist eine Map zu verwenden. Ein Encoder SOLLTE bei Feldern ab 1024 Byte eine Größe setzen, mit derselben Ausnahme wie oben.

**Datum:** Text in der Form `YYYY-MM-DD`, wahlweise mit Uhrzeit und Offset, von 0001 bis 9999. Beim Lesen entsteht der identische Text.

1. 1 Layoutbyte: `0` nur Datum, `1` Sekunden, `2` Millisekunden, `3` Mikrosekunden. Plus `4`: Das Trennzeichen ist ein Leerzeichen statt `T` (nicht gültig für `0`). Plus `8`: Der Bruchteil entfällt, wenn er 0 ist (nur gültig für `2` und `3`).
2. `bytes` mit dem Offset, den alle Werte gemeinsam haben: leer, `Z` oder `+HH:MM`/`-HH:MM`. Leer bei Layout `0`.
3. `ints(n)`: Tage, Sekunden, Millisekunden oder Mikrosekunden seit 1970-01-01, in der im Text geschriebenen Ortszeit.

**Map:** dieselbe Bedeutung wie ein Objekt, für den Fall, dass es zu viele Schlüssel gibt, um jedem eine Spalte zu geben, wie in `{"u123": {...}, "u456": {...}}`.

1. `uints(n)` mit der Anzahl der Felder jedes Objekts.
2. Die Namen, hintereinander: 1 Typbyte, ohne Flags (`04`, `05` mit Texten, `0b` oder `0c`), und seine Nutzdaten.
3. `column(Gesamtzahl der Felder)` mit den Werten, eine Ebene tiefer.

Ein Encoder MUSS eine Map verwenden, wenn es mehr als 32 verschiedene Felder gibt und verschiedene Felder x Objekte > 8 x Gesamtzahl der Felder ist. Sonst wachsen Größe und Zeit quadratisch. Er SOLLTE auch dann eine verwenden, wenn es mehr als 32 sind, die Gesamtzahl der Felder unter 4 x verschiedene Felder liegt und alle Werte denselben Typ haben.

**Datensätze:** für wenige Objekte, die fast nichts gemeinsam haben, sodass eine Spalte pro Feld nur Bitmaps fehlender Werte hinzufügen würde.

Die Wahl zwischen den übrigen Typen ist dem Encoder überlassen, solange die Werte unverändert zurückkommen.

## Stream

Mehrere Dokumente in einer Datei oder Verbindung, die nach und nach geschrieben und gelesen werden: ein Log, ein großer Export, eine Antwort, die in Teilen eintrifft.

1. `52 4f 4a 53` ("ROJS").
2. Beliebig viele Blöcke, auch keiner, bis zum Ende des Streams: `varint` mit der Größe und eine vollständige ROJSON-Datei, deren Wurzel eine Liste von Datensätzen ist.

Der Inhalt ist die Aneinanderreihung der Listen. Um Datensätze anzuhängen, wird am Ende ein weiterer Block geschrieben. Ein Decoder MUSS einen Stream ablehnen, der mitten in einem Block endet, und MUSS die Größe eines Blocks begrenzen, bevor er Speicher reserviert.

## Versand per Hash

Optional. Byte-Inhalte, die der Empfänger bereits hat, etwa Bilder, werden nur als Hash übertragen. Das Format ändert sich nicht: Die Nachricht ist ein gewöhnliches Dokument, ein Objekt mit diesen Feldern:

| Feld | Inhalt |
|---|---|
| `rojson-blobs` | Ganzzahl `1`, die Version dieses Verfahrens |
| `doc` | das Dokument, in dem jeder Bytes-Wert ersetzt ist durch: `00` und den Inhalt selbst; oder `01` und seinen SHA-256, 32 Byte |
| `blobs` | Liste vollständiger Inhalte, in beliebiger Reihenfolge. Kann fehlen |

1. Der Absender sendet `doc`. Weiß er, was dem Empfänger fehlt, legt er diese Inhalte in `blobs` ab.
2. Der Empfänger berechnet den SHA-256 jedes Elements von `blobs` und speichert das Element unter diesem Hash. Danach ersetzt er die Hashes in `doc` durch die gespeicherten Inhalte. Elemente, die `doc` nicht verwendet, KÖNNEN verworfen werden.
3. Fehlt ein Inhalt, fragt er mit den Hashes in hexadezimalen Kleinbuchstaben danach. Die Antwort ist eine Nachricht, die nur `blobs` enthält, ohne `doc`.

Der Empfänger MUSS den Hash aus dem Inhalt berechnen und DARF einen mitgeteilten Hash NICHT übernehmen. Der Absender MUSS prüfen, ob die anfragende Stelle Zugriff auf den Inhalt hat: Den Hash zu kennen, ist keine Berechtigung. Wie die Anfrage übertragen wird, entscheidet die Anwendung.

## Decoder

- MÜSSEN jede Datei annehmen, die dieser Spezifikation entspricht, innerhalb ihrer Limits.
- MÜSSEN alles andere mit einem abfangbaren Fehler ablehnen: ungültige Signatur, Version, CRC, Typ, Modus, Breite, Index oder UTF-8; abgeschnittener oder überzähliger Inhalt; doppeltes Feld; Feldgröße, die nicht stimmt; Wert außerhalb der Grenzen aus „Datenmodell“.
- MÜSSEN mehr als 128 Ebenen ablehnen. Die Wurzel ist Ebene 0; Liste, Objekt, Map und gemischt legen ihren Inhalt eine Ebene tiefer ab.
- MÜSSEN die entpackte Größe und die Gesamtzahl der Werte begrenzen: Wenige Bytes können einen riesigen Inhalt deklarieren. Siehe „Limits“.
- DÜRFEN Ganzzahlen NICHT stillschweigend runden. In JavaScript wird eine Ganzzahl über 2^53 - 1 zu einem `BigInt`.
- KÖNNEN nur einige Felder öffnen. In diesem Fall wird der übersprungene Inhalt über den CRC hinaus nicht geprüft.

Sprachen, die Ganzzahl und Gleitkommazahl trennen, MÜSSEN den Unterschied erhalten: `01` und `0a` sind Ganzzahlen; `02` und `03` sind Gleitkommazahlen. In JavaScript wird `1.0` beim erneuten Schreiben zur Ganzzahl `1`.

Ein Decoder MUSS Datumswerte und UUIDs standardmäßig als Text zurückgeben und KANN eine Option anbieten, die sie in Typen der Sprache umwandelt.

## Limits

Konstante Spalten belegen 0 Byte pro Wert. Deshalb MUSS ein Decoder das, was er öffnet, anhand der Größe des Empfangenen begrenzen, und er MUSS jedes Element zählen, bevor er Speicher dafür reserviert.

| Limit | Standard, mit `n` = empfangene Bytes |
|---|---|
| Werte | der kleinere Wert aus 50.000.000 und 262.144 + 8 × `n` |
| entpackte Bytes | der kleinere Wert aus 1 GiB und 16 MiB + 64 × `n` |

- Die Gesamtzahl der Werte ist die Summe über alle Spalten. Ein fehlendes Feld zählt 1/8. In einer Liste von Objekten zählt jedes deklarierte Feld zusätzlich 1, auch wenn die Liste keine Objekte hat.
- In einem Stream ist `n` die Größe des jeweiligen Blocks.
- Der Aufrufer KANN andere Limits setzen. Eine Implementierung KANN einen niedrigeren Standard haben.
- Daten mit sehr vielen Wiederholungen können den Standard überschreiten: Eine Million gleicher Werte passt in wenige Bytes. Wer das erwartet, setzt ein höheres Limit.
- Ein oft verwendetes Element des Wörterbuchs MUSS gemeinsam genutzt werden, oder jede Kopie MUSS zur Gesamtzahl der Bytes zählen.
- Auch ein Feldname mit mehr als 64 Byte zählt zur Gesamtzahl der Bytes: in einer Liste mit zwei oder mehr Objekten die Größe des Namens mal die Anzahl der Objekte in der Liste; in Maps die Größe des Namens bei jeder Verwendung.
- Bei der Umwandlung von Text in eine Ganzzahl MUSS das Limit von 4.300 Ziffern zuerst geprüft werden.

## Sicherheit

Der CRC erkennt Unfälle, keine Manipulation: Dafür ist eine digitale Signatur oder TLS nötig. Das Format enthält keinen ausführbaren Code. In Sprachen mit Prototypen MUSS ein Feld namens `__proto__` zu einem gewöhnlichen Feld werden.

## Kennzeichnung

Endung `.rojson`. HTTP-Medientyp, noch nicht bei der IANA registriert: `application/vnd.rojson`.

## Konformität

`conformance.json` enthält die Fälle, die jede Implementierung bestehen MUSS:

- `valid`: Das Lesen von `hex` (hexadezimal) ergibt dieselben Daten wie der Text in `json`. Dasselbe gilt für das Schreiben und erneute Lesen. Was JSON fehlt, ist gekennzeichnet: `{"$bytes": hexadezimal}` und `{"$float": "NaN", "inf" oder "-inf"}`.
- `invalid`: Das Lesen von `hex` schlägt mit einem abfangbaren Fehler fehl.

| Sprache | Ort | Voraussetzungen |
|---|---|---|
| Python, Bibliothek | `packages/python/` (`import rojson`) | kompilierter Kern aus `packages/rust/` |
| Python, Referenz | `spec/rojson_ref.py` | nur die Standardbibliothek; langsam, zum Studieren und Testen |
| JavaScript | `packages/javascript/` | keine Abhängigkeiten; verwendet `node:zlib` in Node.js und einen eigenen Inflater im Browser |
| PHP | `packages/php/` | PHP 8.1 mit `zlib`; keine Abhängigkeiten |
| PHP, Erweiterung | `packages/php-ext/` | PHP 8.1; Kern in Rust |
| Java | `packages/java/` | Java 17; keine Abhängigkeiten |
| .NET | `packages/dotnet/` | .NET 8; keine Abhängigkeiten, mit eigenem Inflater |
| Go | `packages/go/` | Go 1.23; nur die Standardbibliothek |
| Ruby | `packages/ruby/` | Ruby 3.2; keine Abhängigkeiten |
| Dart | `packages/dart/` | Dart 3.3; keine Abhängigkeiten, mit eigenem Inflater |
| Swift | `packages/swift/` | Swift 5.9; verwendet die `zlib` des Systems |
| C und C++ | `packages/c/` | C11 oder C++17, mit `zlib` |
| Rust | `packages/rust/` | `flate2`, `libdeflater`, `crc32fast` und `foldhash`; kein eigenes `unsafe` |
