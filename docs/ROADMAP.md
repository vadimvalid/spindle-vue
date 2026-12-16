# Spindle — план проекта

Генератор Vue-компонентов по описанию: пользователь пишет «карточка товара» →
модель (Gemini) генерирует `.vue` → сервер компилирует → компонент работает в живом превью.

## Готово ✅

| # | Что | Где |
|---|---|---|
| 1 | Чат с моделью (стриминг) | `app/pages/index.vue`, `server/api/chat.post.ts` |
| 2 | Генерация компонента как объекта `{ name, description, code, props }` | `server/api/generate.post.ts`, `server/utils/prompts.ts` |
| 3 | Валидация результата через Zod | `shared/schemas/component.ts` |
| 4 | Компиляция SFC → JS + CSS (`vue/compiler-sfc` + `esbuild`) | `server/utils/compileSfc.ts`, `server/api/compile.post.ts`, `shared/types/compile.ts` |
| 5 | Вызов компиляции со страницы после валидации | `app/pages/generate.vue` |
| 6 | Живое превью в `<iframe sandbox="allow-scripts">` (srcdoc + import map на Vue CDN) | `app/components/ComponentPreview.vue` |
| 7 | Runtime-ошибки из iframe → `postMessage` → `emit("runtimeError")` → список на странице | `ComponentPreview.vue`, `generate.vue` |
| 8a | Исправление по кнопке «Fix with AI»: `{ prompt, code, errors[] }` → `generateText` + `Output.object` → валидация → `compile()` | `server/api/fix.post.ts`, `buildFixPrompt()` в `server/utils/prompts.ts`, `generate.vue` |
| 8b | Автоисправление: `watch(currentErrors, { deep: true })` + debounce 1 с, максимум 2 попытки, сброс при новой генерации | `generate.vue` |
| 9a | Логика вынесена в composable `useComponentGenerator()`; флаг `isAutoFixing` | `app/composables/useComponentGenerator.ts` |
| 9b | Вкладки Preview/Code (ARIA, `v-show`), Copy, Download `.vue`, `FixPanel`; `:key="compileId"` перезапускает превью после каждой компиляции | `ResultTabs.vue`, `CodeView.vue`, `DownloadButton.vue`, `FixPanel.vue` |
| 9c | Стили: токены через `light-dark()` + тёмная тема, кнопки, `:focus-visible`, шапка и контейнер, мобильная ширина без горизонтальной прокрутки | `app/assets/css/main.css`, `app.vue`, `generate.vue` |
| 10 | Доработка компонента: `/api/generate` принимает необязательный `code` → `buildRefinePrompt()`; `refine()` + `canRefine` + история `requests` (вся история уходит в `/api/fix`); форма Refine и список шагов; неудачная доработка (ошибка модели/HTTP, невалидный ответ, Stop) откатывается к последней рабочей версии (`beforeRefine` + `restoreBeforeRefine()`) | `generate.post.ts`, `prompts.ts`, `useComponentGenerator.ts`, `generate.vue` |

**Ядро готово** 🎉 — генерация → валидация → компиляция → превью → автоисправление.

## Сейчас ⏳

**Шаг 11. История генераций** — сохранять компоненты в `localStorage`, потом в БД.

## Дальше

**Дополнительно:**
12. Защита API: rate limit на `/api/generate` и `/api/compile`.
13. Тесты (`compileSfc` на Vitest) и деплой.

---

_Обновляй этот файл после каждого завершённого шага: переноси пункт в «Готово»._
