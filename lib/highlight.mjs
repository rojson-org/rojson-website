const KEYWORDS = new Set("abstract and as assert async await bool break byte case catch class const continue def default defer do echo else end enum except export extends false final finally for foreach from func function guard if impl implements import in int int64 interface is let match mod module mut namespace new nil none not null or override package private protected pub public raise readonly record require rescue return static string struct switch then this throw throws true try type unless use using val var void when where while with yield".split(" "));
const TOKEN = /(?<string>`[^`]*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(?<number>\b\d[\d_.]*\b)|(?<variable>\$\w+)|(?<word>[A-Za-z_]\w*)|(?<space>\s+)|(?<mark>.)/gu;

function wordKind(word, after) {
  if (KEYWORDS.has(word)) return "keyword";
  if (/^\(/.test(after)) return "function";
  return /^[A-Z]/.test(word) ? "type" : "plain";
}

/** Splits one line of code into parts with a kind, for coloring. The parts joined give the same line back. */
export function highlight(line) {
  return Array.from(line.matchAll(TOKEN), ({ 0: text, index, groups }) => {
    const kind = Object.keys(groups).find((name) => groups[name] !== undefined);
    return { text, kind: kind === "word" ? wordKind(text, line.slice(index + text.length)) : kind };
  });
}
