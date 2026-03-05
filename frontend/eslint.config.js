import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    rules: {
      // React Hooks 규칙 (필수)
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      
      // React 컴포넌트 이름은 PascalCase로 강제 (예: MyComponent)
      'react/jsx-pascal-case': 'error',
      
      // 불필요한 import 제거
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      
      // 템플릿 리터럴 사용 권장 (문자열 + 변수 결합 시)
      'prefer-template': 'warn',
      
      // 화살표 함수 사용 권장 (함수형 컴포넌트 등)
      'prefer-arrow-callback': 'warn',
      
      // const/let 사용 강제 (var 금지)
      'no-var': 'error',
      
      // 템플릿 리터럴 내 공백 제거 (가독성 향상)
      'template-curly-spacing': ['error', 'never'],
      
      // 객체 키에 따옴표 사용 강제 (가독성 및 일관성)
      'quote-props': ['error', 'always'],
      
      // 세미콜론 사용 강제 (일관성)
      semi: ['error', 'always'],
      
      // 문자열 따옴표는 작은따옴표 사용 (일반적인 JS 스타일)
      quotes: ['error', 'single'],
    },
  },
])
