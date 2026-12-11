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

## Сейчас ⏳

**Шаг 8b. Автоматический запуск исправления**
- `watch(currentErrors, ..., { deep: true })` (без `deep` не сработает на `push` в тот же массив)
- пауза ~1 с перед запуском (`setTimeout`/`clearTimeout`), чтобы собрать все runtime-ошибки
- максимум 2 автопопытки (`autoFixAttempts`), сброс в `handleSubmit`; ручная кнопка остаётся
- статус «Auto-fix 1/2…» и сообщение, когда попытки кончились

## Дальше

**Удобство:**
9. **Интерфейс** — вкладки «Превью / Код», «Копировать», скачать `.vue`; убрать сырые блоки JS/CSS.
10. **Доработка компонента** — «сделай кнопку синей» правит текущий компонент, а не генерирует новый.

**Дополнительно:**
11. История генераций (`localStorage`, потом БД).
12. Защита API: rate limit на `/api/generate` и `/api/compile`.
13. Тесты (`compileSfc` на Vitest) и деплой.

---

_Обновляй этот файл после каждого завершённого шага: переноси пункт в «Готово»._
