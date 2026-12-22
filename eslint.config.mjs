import js from '@eslint/js';
import ts from 'typescript-eslint';
import globals from 'globals';
export default ts.config(
  { ignores: ['**/node_modules/**','**/dist/**','**/build/**','**/release/**','**/coverage/**'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  {languageOptions:{globals:{...globals.browser,...globals.node}},rules:{'@typescript-eslint/no-explicit-any':'off','@typescript-eslint/no-unused-vars':['error',{argsIgnorePattern:'^_',varsIgnorePattern:'^_',caughtErrorsIgnorePattern:'^_'}],'no-empty':['error',{allowEmptyCatch:true}],'no-undef':'off'}}
);
