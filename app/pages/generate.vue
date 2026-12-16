<script setup lang="ts">
import { MAX_AUTO_FIXES } from "~/composables/useComponentGenerator";

const prompt = ref("");

const {
  object,
  isLoading,
  error,
  generate,
  refine,
  canRefine,
  requests,
  refineError,
  stop,
  validation,
  component,
  compiled,
  isCompiling,
  currentErrors,
  onRuntimeError,
  canFix,
  fixComponent,
  isFixing,
  isAutoFixing,
  fixError,
  autoFixAttempts,
  compileId,
} = useComponentGenerator();

const canSend = computed(() => !isLoading.value && !!prompt.value.trim());

function handleSubmit() {
  if (!canSend.value) return;
  generate(prompt.value.trim());
}

const refineText = ref("");

function handleRefine() {
  const text = refineText.value.trim();
  if (!text || !canRefine.value) return;
  refine(text);
  refineText.value = "";
}
</script>

<template>
  <div>
    <form class="prompt-form" @submit.prevent="handleSubmit">
      <label for="prompt">Describe a component</label>
      <textarea
        id="prompt"
        v-model="prompt"
        placeholder="e.g. product card with image, title, price and buy button"
        rows="4"
      />
      <div class="actions">
        <button type="submit" class="primary" :disabled="!canSend">
          Generate
        </button>
        <button v-if="isLoading" type="button" @click="stop">Stop</button>
      </div>
    </form>

    <div v-if="error" class="error" role="alert">
      <p>Something went wrong: {{ error.message }}</p>
    </div>

    <!-- 1. Идёт генерация: показываем код по мере поступления -->
    <section v-if="isLoading" class="streaming" aria-busy="true">
      <p>Generating {{ object?.name ?? "component" }}…</p>
      <pre v-if="object?.code"><code>{{ object.code }}</code></pre>
    </section>

    <!-- 2. Модель вернула что-то невалидное -->
    <div v-else-if="validation && !validation.ok" class="error" role="alert">
      <p>❌ Validation failed:</p>
      <ul>
        <li v-for="issue in validation.issues" :key="issue">{{ issue }}</li>
      </ul>
    </div>

    <!-- 3. Есть валидный компонент -->
    <section v-else-if="component" class="result">
      <header class="result-header">
        <h2>{{ component.name }}</h2>
        <DownloadButton :code="component.code" :name="component.name" />
      </header>
      <p class="description">{{ component.description }}</p>

      <ol v-if="requests.length > 1" class="history" aria-label="Request history">
        <li v-for="(request, i) in requests" :key="i">{{ request }}</li>
      </ol>

      <ul v-if="component.props.length" class="props" aria-label="Props">
        <li v-for="prop in component.props" :key="prop.name">
          <code>{{ prop.name }}: {{ prop.type }}</code>
          <span v-if="prop.required"> (required)</span>
        </li>
      </ul>

      <form class="refine-form" @submit.prevent="handleRefine">
        <label for="refine">Refine this component</label>
        <div class="refine-row">
          <input
            id="refine"
            v-model="refineText"
            type="text"
            placeholder="e.g. make the button blue"
            autocomplete="off"
          />
          <button type="submit" :disabled="!canRefine || !refineText.trim()">
            Apply
          </button>
        </div>
      </form>

      <p v-if="refineError" class="error" role="alert">{{ refineError }}</p>

      <p v-if="isCompiling" class="muted">Compiling…</p>

      <FixPanel
        v-if="currentErrors.length"
        :title="
          compiled && !compiled.ok ? 'Compilation failed' : 'Runtime errors'
        "
        :errors="currentErrors"
        :can-fix="canFix"
        :is-fixing="isFixing"
        :is-auto-fixing="isAutoFixing"
        :auto-fix-attempts="autoFixAttempts"
        :max-auto-fixes="MAX_AUTO_FIXES"
        :fix-error="fixError"
        @fix="fixComponent"
      />

      <ResultTabs>
        <template #preview>
          <ComponentPreview
            v-if="compiled?.ok"
            :key="compileId"
            :js="compiled.js"
            :css="compiled.css"
            @runtime-error="onRuntimeError"
          />
          <p v-else class="muted">
            Preview will appear after a successful compilation.
          </p>
        </template>

        <template #code>
          <CodeView :code="component.code" />
        </template>
      </ResultTabs>
    </section>
  </div>
</template>

<style scoped>
.prompt-form {
  display: grid;
  gap: 8px;
  margin-bottom: 32px;
}
.prompt-form label {
  font-weight: 600;
}
.actions {
  display: flex;
  gap: 8px;
}

.streaming {
  display: grid;
  gap: 12px;
}
.streaming p,
.description,
.muted {
  margin: 0;
  color: var(--text-muted);
}
.streaming pre {
  max-height: 400px;
}

.error {
  color: var(--danger);
}

.result {
  display: grid;
  /* minmax(0, …): a long unbreakable child can't stretch the column past the screen */
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
}
.result-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}
.result-header > * {
  min-width: 0;
  /* PascalCase names have no spaces: allow breaking anywhere */
  overflow-wrap: anywhere;
}
.result-header h2 {
  margin: 0;
}

.history {
  margin: 0;
  padding-left: 1.5em;
  color: var(--text-muted);
  font-size: 0.875rem;
}

.refine-form {
  display: grid;
  gap: 8px;
}
.refine-form label {
  font-weight: 600;
}
.refine-row {
  display: flex;
  gap: 8px;
}
.refine-row input {
  flex: 1;
  /* default min-width of inputs would push the button off a narrow screen */
  min-width: 0;
}

.props {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 0;
  margin: 0;
  list-style: none;
}
.props li {
  padding: 2px 10px;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--surface);
  font-size: 0.875rem;
}
</style>
