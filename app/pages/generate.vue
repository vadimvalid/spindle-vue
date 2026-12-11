<script setup lang="ts">
import { useObject } from "@ai-sdk/vue";
import {
  ComponentSchema,
  ValidComponentSchema,
  type GeneratedComponent,
  type RawComponent,
} from "#shared/schemas/component";
import type { CompileResult } from "#shared/types/compile";

const compiled = ref<CompileResult | null>(null);
const isCompiling = ref(false);
const lastPrompt = ref("");
const isFixing = ref(false);
const fixError = ref<string | null>(null);

type Validation =
  | { ok: true; component: GeneratedComponent }
  | { ok: false; issues: string[] };

const prompt = ref("");
const validation = ref<Validation | null>(null);

const runtimeErrors = ref<string[]>([]);

async function compile(code: string) {
  isCompiling.value = true;
  runtimeErrors.value = [];

  try {
    compiled.value = await $fetch("/api/compile", {
      method: "POST",
      body: { code },
    });
  } catch (err) {
    compiled.value = {
      ok: false,
      errors: [err instanceof Error ? err.message : String(err)],
    };
  } finally {
    isCompiling.value = false;
  }
}

function validateComponent(raw: RawComponent): Validation {
  const parsed = ValidComponentSchema.safeParse({
    ...raw,
    code: stripCodeFences(raw.code),
  });
  return parsed.success
    ? { ok: true, component: parsed.data }
    : {
        ok: false,
        issues: parsed.error.issues.map(
          (issue) => `${issue.path.join(".") || "root"}: ${issue.message}`,
        ),
      };
}

const { object, submit, isLoading, error, stop } = useObject({
  api: "/api/generate",
  schema: ComponentSchema,
  // Validate only the final object: mid-stream every field may still be incomplete
  onFinish: ({ object: result, error: streamError }) => {
    // A text stream has no error channel: if the model call fails on the server,
    // the client just gets an empty body, so `result` is undefined
    if (streamError) {
      validation.value = { ok: false, issues: [streamError.message] };
      return;
    }
    if (!result) {
      validation.value = {
        ok: false,
        issues: [
          "Model returned no output (provider error?). Check the server logs.",
        ],
      };
      return;
    }

    // Cheap deterministic fix first, then content checks
    validation.value = validateComponent(result);
    if (validation.value.ok) {
      compile(validation.value.component.code);
    }
  },
});

const currentErrors = computed(() =>
  compiled.value && !compiled.value.ok
    ? compiled.value.errors
    : runtimeErrors.value,
);

const canFix = computed(
  () =>
    validation.value?.ok === true &&
    currentErrors.value.length > 0 &&
    !isFixing.value &&
    !isCompiling.value &&
    !isLoading.value,
);

const canSend = computed(() => !isLoading.value && !!prompt.value.trim());

const MAX_AUTO_FIXES = 2;
const AUTO_FIX_DELAY_MS = 1000;

const autoFixAttempts = ref(0);
let autoFixTimer: ReturnType<typeof setTimeout> | undefined;

const handleSubmit = () => {
  if (!canSend.value) return;
  validation.value = null;
  compiled.value = null;
  runtimeErrors.value = [];
  lastPrompt.value = prompt.value.trim();
  fixError.value = null;
  submit({ prompt: prompt.value.trim() });
  autoFixAttempts.value = 0;
  clearTimeout(autoFixTimer);
};

function onRuntimeError(message: string) {
  if (!runtimeErrors.value.includes(message)) {
    runtimeErrors.value.push(message);
  }
}

async function fixComponent() {
  if (!canFix.value || !validation.value?.ok) return;

  isFixing.value = true;
  fixError.value = null;
  try {
    const fixed = await $fetch("/api/fix", {
      method: "POST",
      body: {
        prompt: lastPrompt.value,
        code: validation.value.component.code,
        errors: currentErrors.value,
      },
    });

    validation.value = validateComponent(fixed);
    if (validation.value.ok) {
      await compile(validation.value.component.code);
    }
  } catch (err) {
    fixError.value = `Fix failed: ${err instanceof Error ? err.message : String(err)}`;
  } finally {
    isFixing.value = false;
  }
}

watch(
  currentErrors,
  (errors) => {
    clearTimeout(autoFixTimer);

    if (errors.length === 0) return;
    if (autoFixAttempts.value >= MAX_AUTO_FIXES) return;

    autoFixTimer = setTimeout(() => {
      if (!canFix.value) return;
      autoFixAttempts.value++;
      fixComponent();
    }, AUTO_FIX_DELAY_MS);
  },
  { deep: true },
);

onBeforeUnmount(() => {
  clearTimeout(autoFixTimer);
});
</script>

<template>
  <div>
    <form @submit.prevent="handleSubmit">
      <textarea
        v-model="prompt"
        placeholder="Describe a component, e.g. product card with image, title, price and buy button"
        rows="4"
      />
      <button type="submit" :disabled="!canSend">Generate</button>
      <button v-if="isLoading" type="button" @click="stop">Stop</button>
    </form>

    <div v-if="error" role="alert">
      <p>Something went wrong: {{ error.message }}</p>
    </div>

    <section v-if="object">
      <h2>{{ object.name ?? "…" }}</h2>
      <p v-if="object.description">{{ object.description }}</p>

      <template v-if="object.props?.length">
        <h3>Props</h3>
        <ul>
          <li v-for="(prop, i) in object.props" :key="prop?.name ?? i">
            <code>{{ prop?.name }}: {{ prop?.type ?? "…" }}</code>
            <span v-if="prop?.required"> (required)</span>
          </li>
        </ul>
      </template>

      <h3>Code</h3>
      <pre><code>{{ validation?.ok ? validation.component.code : object.code }}</code></pre>
    </section>

    <section v-if="validation" aria-live="polite">
      <p v-if="validation.ok">✅ Component passed validation</p>
      <template v-else>
        <p>❌ Validation failed:</p>
        <ul>
          <li v-for="issue in validation.issues" :key="issue">{{ issue }}</li>
        </ul>
      </template>
    </section>
    <section v-if="isCompiling || compiled" aria-live="polite">
      <p v-if="isCompiling">Compiling…</p>

      <template v-else-if="compiled?.ok">
        <p>✅ Compiled</p>
        <h3>Preview</h3>
        <ComponentPreview
          :js="compiled.js"
          :css="compiled.css"
          @runtime-error="onRuntimeError"
        />
        <div v-if="runtimeErrors.length" role="alert">
          <p>⚠️ Runtime errors:</p>
          <ul>
            <li v-for="e in runtimeErrors" :key="e">
              <pre>{{ e }}</pre>
            </li>
          </ul>
        </div>
        <h3>JS</h3>
        <pre><code>{{ compiled.js }}</code></pre>
        <h3>CSS</h3>
        <pre><code>{{ compiled.css }}</code></pre>
      </template>

      <template v-else-if="compiled">
        <p>❌ Compilation failed:</p>
        <ul>
          <li v-for="e in compiled.errors" :key="e">
            <pre>{{ e }}</pre>
          </li>
        </ul>
      </template>
    </section>
    <div v-if="canFix || isFixing || fixError || autoFixAttempts > 0">
      <p v-if="isFixing && autoFixAttempts > 0" aria-live="polite">
        🔧 Auto-fixing… attempt {{ autoFixAttempts }} / {{ MAX_AUTO_FIXES }}
      </p>
      <p
        v-else-if="autoFixAttempts >= MAX_AUTO_FIXES && currentErrors.length"
        role="alert"
      >
        Auto-fix gave up after {{ MAX_AUTO_FIXES }} attempts. Try “Fix with AI”
        again or rephrase the request.
      </p>

      <button type="button" :disabled="!canFix" @click="fixComponent">
        {{ isFixing ? "Fixing…" : "Fix with AI" }}
      </button>
      <p v-if="fixError" role="alert">{{ fixError }}</p>
    </div>
  </div>
</template>
