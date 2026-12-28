import { EMPTY_LENGTH } from '../ops/changed-areas.mjs';
import { createRefusal } from './cli.mjs';
import { prepareCommentBody } from './comment.mjs';
import { redactText } from './redact.mjs';

// What the issues that a role files have in common: named sections and a title nobody used yet.

export const checkIsIssue = (item) => item.pull_request === undefined;

// The text ends at the next "## " or with the body.
export const readSection = (body, name) => {
  const pattern = new RegExp(
    String.raw`^##[ \t]+${name}[ \t]*\n\s*(?<text>[^#\s][\s\S]*?)(?=\n##[ \t]|$(?![\s\S]))`,
    'm',
  );

  return pattern.exec(body.replaceAll('\r\n', '\n'))?.groups.text ?? '';
};

export const listMissingSections = (body, nameList) =>
  nameList
    .filter((name) => readSection(body, name) === '')
    .map((name) => `"## ${name}" is missing or empty`);

export const normalizeTitle = (title) =>
  title
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

export const assertIsComplete = (problemList) => {
  if (problemList.length > EMPTY_LENGTH) {
    throw createRefusal('incomplete-report', problemList.join('; '), { problemList });
  }
};

export const assertIsNewTitle = (issueList, { title, reason }) => {
  const known = issueList.find((issue) => normalizeTitle(issue.title) === normalizeTitle(title));

  if (known !== undefined) {
    throw createRefusal(reason, `#${known.number} already has this title`, {
      number: known.number,
    });
  }
};

export const createReportIssue = async (
  { gh, config, redaction },
  { marker, title, body, labelKeyList },
) => {
  const safeTitle = redactText({ text: title, ...redaction });
  const prepared = prepareCommentBody({ marker, body, redaction });
  const { number } = await gh.createIssue({
    title: safeTitle.text,
    body: prepared.body,
    labelList: labelKeyList.map((labelKey) => config.labels[labelKey]),
  });

  return { number, redactionCount: safeTitle.redactionCount + prepared.redactionCount };
};
