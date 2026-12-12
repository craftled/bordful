import type { ReactNode } from "react";

// Highlight common tokens in the guides' examples. Render unmatched text
// verbatim and leave escaping to React, including for JSX and shell redirects.
const shell =
  /(?<comment>(?<!\S)#.*)|(?<string>"(?:\\.|[^"\\])*"|'[^']*')|(?<keyword>\b(?:for|in|do|done|if|then|else|fi|while|case|esac|export)\b)|(?<variable>\$\{?\w+\}?|\b\w+(?==)|\b[A-Z][A-Z_\d]+\b)|(?<command>(?<=^[ \t]*|\$\()\w[\w-]*|(?<!\S)bun\b)|(?<literal>(?<!\S)--?[\w-]+|\b\d+\b)/gmu;

const typescript =
  /(?<comment>\/\/.*|\/\*[\s\S]*?\*\/)|(?<string>"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`[^`]*`)|(?<keyword>\b(?:import|type|from|export|default|function|return|const|let|async|await|interface|extends|as)\b)|(?<literal>\b(?:true|false|null|undefined|\d+)\b)|(?<command>\b\w+(?=\()|(?<=<\/?)[a-zA-Z]\w*)|(?<variable>\b\w+(?=[:=]))/gu;

export function highlightDocCode(code: string, lang: string) {
  let pattern: RegExp;
  switch (lang) {
    case "sh":
    case "bash":
      pattern = shell;
      break;
    case "ts":
    case "tsx":
      pattern = typescript;
      break;
    default:
      return code;
  }

  const parts: ReactNode[] = [];
  let cursor = 0;
  for (const match of code.matchAll(pattern)) {
    const token = Object.keys(match.groups ?? {}).find(
      (key) => match.groups?.[key] !== undefined
    );
    parts.push(code.slice(cursor, match.index));
    parts.push(
      <span data-token={token} key={match.index}>
        {match[0]}
      </span>
    );
    cursor = match.index + match[0].length;
  }
  parts.push(code.slice(cursor));
  return parts;
}
