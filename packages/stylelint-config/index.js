const { join } = require('node:path');

const groups = require('./groups');

const TOKEN_FILE_GLOB = join(__dirname, '../shared/ui/src/styles/tokens/*.scss');
const RUNTIME_PROPERTIES_FILE = join(__dirname, 'runtime-properties.scss');

const STYLISTIC_RULES = {
  indentation: 2,
  stringQuotes: 'double',
  colorHexCase: 'lower',
};

/** @type {import('stylelint').Config} */
module.exports = {
  extends: [
    'stylelint-config-standard',
    'stylelint-config-standard-scss',
    '@stylistic/stylelint-config',
  ],
  plugins: [
    'stylelint-scss',
    'stylelint-order',
    'stylelint-declaration-block-no-ignored-properties',
  ],
  referenceFiles: {
    files: [TOKEN_FILE_GLOB, RUNTIME_PROPERTIES_FILE],
    customSyntax: 'postcss-scss',
  },
  rules: {
    'color-named': 'never',
    'block-no-empty': true,
    'color-hex-length': 'long',
    'color-no-invalid-hex': true,
    'declaration-empty-line-before': null,
    'declaration-block-no-duplicate-properties': true,
    'media-feature-range-notation': 'prefix',
    'no-descending-specificity': null,
    'no-duplicate-selectors': null,
    'no-unknown-custom-properties': true,
    'selector-pseudo-class-no-unknown': null,
    'declaration-property-value-no-unknown': null,
    'no-invalid-double-slash-comments': true,
    'value-keyword-case': null,
    'custom-property-empty-line-before': null,

    'property-no-unknown': [
      true,
      {
        ignoreProperties: ['composes', 'compose-with'],
      },
    ],

    'custom-property-pattern': [
      '^[a-z].*$',
      {
        message:
          'CSS variable names should be kebab-case with optional camelCase or underscore segments.',
      },
    ],

    'selector-class-pattern': [
      '^[a-z][a-zA-Z0-9]*$',
      {
        message: 'Class names should be in camelCase.',
      },
    ],

    'keyframes-name-pattern': [
      '^[a-z][a-zA-Z0-9]+$',
      {
        message: 'Keyframe names should be in camelCase.',
      },
    ],

    'scss/at-mixin-pattern': [
      '^[a-z][a-z0-9]*(-[a-z0-9]+)*$',
      {
        message: 'Mixin names should be kebab-case (e.g., my-mixin, button-style).',
      },
    ],

    'scss/percent-placeholder-pattern': [
      '^[a-z][a-z0-9]*(-[a-z0-9]+)*$',
      {
        message: 'Placeholder names should be kebab-case (e.g., my-placeholder, button-style).',
      },
    ],

    '@stylistic/indentation': STYLISTIC_RULES.indentation,
    '@stylistic/string-quotes': STYLISTIC_RULES.stringQuotes,
    '@stylistic/color-hex-case': STYLISTIC_RULES.colorHexCase,

    'plugin/declaration-block-no-ignored-properties': true,
    'order/properties-order': groups.map((group) => ({
      ...group,
      emptyLineBefore: 'always',
      noEmptyLineBetween: true,
    })),
  },
  overrides: [
    {
      files: ['**/*.scss'],
      rules: {
        '@stylistic/scss/indentation': STYLISTIC_RULES.indentation,
        '@stylistic/scss/string-quotes': STYLISTIC_RULES.stringQuotes,
        '@stylistic/scss/color-hex-case': STYLISTIC_RULES.colorHexCase,
      },
    },
  ],
};
