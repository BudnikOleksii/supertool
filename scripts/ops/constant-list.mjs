const EMPTY_LENGTH = 0;
const ENTRY_PATTERN =
  /^(?:\w+|'[^'\\]+'|"[^"\\]+"): (?:'(?<single>[^'\\]+)'|"(?<double>[^"\\]+)")$/u;

const parseEntryValue = (entry, constantName) => {
  const match = ENTRY_PATTERN.exec(entry);

  if (match === null) {
    throw new Error(`cannot read ${constantName}: "${entry}" is not a string literal entry`);
  }

  return match.groups.single ?? match.groups.double;
};

export const parseConstantValueList = ({ source, constantName }) => {
  const listMatch = new RegExp(
    String.raw`^export const ${constantName} = Object\.values\((?<objectName>\w+)\);$`,
    'mu',
  ).exec(source);

  if (listMatch === null) {
    throw new Error(`cannot read ${constantName}: expected Object.values(<constant>)`);
  }

  const { objectName } = listMatch.groups;
  const objectMatch = new RegExp(
    String.raw`^(?:export )?const ${objectName} = \{(?<body>[^{}]*)\} as const;$`,
    'mu',
  ).exec(source);
  const entryList = (objectMatch?.groups.body ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry !== '');

  if (entryList.length === EMPTY_LENGTH) {
    throw new Error(`cannot read ${constantName}: expected ${objectName} = { … } as const`);
  }

  return entryList.map((entry) => parseEntryValue(entry, constantName));
};
