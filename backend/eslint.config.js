import js from '@eslint/js';
import ts from 'typescript-eslint';

const proibir = (...regras) => ({ 'no-restricted-imports': ['error', { patterns: regras.map(([group, message]) => ({ group: [group], message })) }] });

export default ts.config(
  js.configs.recommended,
  ...ts.configs.recommended,
  { rules: { '@typescript-eslint/no-explicit-any': 'off' } },
  { files: ['src/routes/**'], rules: proibir(['**/models/**', 'Uma route chama um service, nunca um model.'], ['**/coletor/**', 'A API nunca faz scraping.']) },
  { files: ['src/models/**', 'src/hooks/**'], rules: proibir(['**/services/**', 'As dependências vão de service para model e hook, não ao contrário.'], ['**/routes/**', 'Não importar routes aqui.']) },
  { files: ['src/services/**', 'src/app.ts', 'src/server.ts'], rules: proibir(['**/coletor/**', 'A API nunca faz scraping.']) },
);
