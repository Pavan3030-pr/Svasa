'use strict';
const globals=require('globals');
const rules={
 'no-undef':'error',
 'no-unreachable':'error',
 'no-dupe-args':'error',
 'no-dupe-keys':'error',
 'no-func-assign':'error',
 'no-unsafe-finally':'error',
 'no-constant-binary-expression':'error'
};
// Bundles are verified byte-for-byte by the synchronization tests; lint the
// canonical sources once rather than reporting duplicate findings.
module.exports=[
 {ignores:['frontend/js/*.bundle.js','node_modules/**','test-artifacts/**','production-browser-artifacts/**']},
 {files:['frontend/js/**/*.js'],languageOptions:{ecmaVersion:'latest',sourceType:'script',globals:{...globals.browser,...globals.commonjs}},rules},
 {files:['frontend/sw.js'],languageOptions:{ecmaVersion:'latest',sourceType:'script',globals:globals.serviceworker},rules},
 {files:['backend/**/*.js','api/**/*.js','scripts/**/*.{js,cjs}','eslint.config.cjs'],languageOptions:{ecmaVersion:'latest',sourceType:'commonjs',globals:globals.node},rules},
 // The demo recorder executes these callbacks inside Chromium.
 {files:['scripts/demo-record.cjs'],languageOptions:{globals:globals.browser}},
 // Playwright evaluate callbacks execute in the browser; tests also use Node.
 {files:['tests/**/*.js'],languageOptions:{ecmaVersion:'latest',sourceType:'commonjs',globals:{...globals.node,...globals.browser}},rules}
];
