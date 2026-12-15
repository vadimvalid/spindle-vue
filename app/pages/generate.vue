<script setup lang="ts">
import { MAX_AUTO_FIXES } from "~/composables/useComponentGenerator";

const prompt = ref("");

const {
  object,
  isLoading,
  error,
  generate,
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
</script>

<template>
  <div>
    <form @submit.prevent="handleSubmit">
      <label for="prompt">Describe a component</label>
      <textarea
        id="prompt"
        v-model="prompt"
        placeholder="e.g. product card with image, title, price and buy button"
        rows="4"
      />
      <button type="submit" :disabled="!canSend">Generate</button>
      <button v-if="isLoading" type="button" @click="stop">Stop</button>
    </form>

    <div v-if="error" role="alert">
      <p>Something went wrong: {{ error.message }}</p>
    </div>

    <!-- 1. Идёт генерация: показываем код по мере поступления -->
    <section v-if="isLoading" aria-busy="true">
      <p>Generating {{ object?.name ?? "component" }}…</p>
      <pre v-if="object?.code"><code>{{ object.code }}</code></pre>
    </section>

    <!-- 2. Модель вернула что-то невалидное -->
    <div v-else-if="validation && !validation.ok" role="alert">
      <p>❌ Validation failed:</p>
      <ul>
        <li v-for="issue in validation.issues" :key="issue">{{ issue }}</li>
      </ul>
    </div>

    <!-- 3. Есть валидный компонент -->
    <section v-else-if="component">
      <header>
        <h2>{{ component.name }}</h2>
        <DownloadButton :code="component.code" :name="component.name" />
      </header>
      <p>{{ component.description }}</p>

      <ul v-if="component.props.length">
        <li v-for="prop in component.props" :key="prop.name">
          <code>{{ prop.name }}: {{ prop.type }}</code>
          <span v-if="prop.required"> (required)</span>
        </li>
      </ul>

      <p v-if="isCompiling">Compiling…</p>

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
          <p v-else>Preview will appear after a successful compilation.</p>
        </template>

        <template #code>
          <CodeView :code="component.code" />
        </template>
      </ResultTabs>
    </section>
  </div>
</template>
