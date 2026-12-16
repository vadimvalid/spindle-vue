import { useObject } from "@ai-sdk/vue";
import {
  ComponentSchema,
  ValidComponentSchema,
  type GeneratedComponent,
  type RawComponent,
} from "#shared/schemas/component";
import type { CompileResult } from "#shared/types/compile";

export type Validation =
  | { ok: true; component: GeneratedComponent }
  | { ok: false; issues: string[] };

// Everything needed to put the last working version back on screen
type Snapshot = {
  validation: Validation;
  compiled: CompileResult | null;
  autoFixAttempts: number;
};

export const MAX_AUTO_FIXES = 2;
const AUTO_FIX_DELAY_MS = 1000;

export function useComponentGenerator() {
  // Original prompt + every refinement: the fix prompt needs the whole history
  const requests = ref<string[]>([]);
  const validation = ref<Validation | null>(null);
  const compiled = ref<CompileResult | null>(null);
  const isCompiling = ref(false);
  const runtimeErrors = ref<string[]>([]);
  const isFixing = ref(false);
  const isAutoFixing = ref(false);
  const fixError = ref<string | null>(null);
  const autoFixAttempts = ref(0);
  const compileId = ref(0);
  const refineError = ref<string | null>(null);
  // Set while a refinement is in flight; null for a fresh generation
  let beforeRefine: Snapshot | null = null;
  let autoFixTimer: ReturnType<typeof setTimeout> | undefined;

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
      compileId.value++;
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

  // A failed refinement must not wipe out a working component: roll back.
  // Returns false for a fresh generation (nothing to roll back to).
  function restoreBeforeRefine(reason: string): boolean {
    if (!beforeRefine) return false;
    validation.value = beforeRefine.validation;
    compiled.value = beforeRefine.compiled;
    autoFixAttempts.value = beforeRefine.autoFixAttempts;
    beforeRefine = null;
    compileId.value++; // remount the preview with the old code
    requests.value.pop(); // the failed instruction is not part of the history
    refineError.value = `Refinement failed, kept the previous version: ${reason}`;
    return true;
  }

  const { object, submit, isLoading, error, stop } = useObject({
    api: "/api/generate",
    schema: ComponentSchema,
    // Validate only the final object: mid-stream every field may still be incomplete
    onFinish: ({ object: result, error: streamError }) => {
      // A text stream has no error channel: if the model call fails on the server,
      // the client just gets an empty body, so `result` is undefined
      // Empty body comes with a streamError too (a Zod dump): check it first
      // to show a readable message
      if (!result) {
        const message =
          "Model returned no output (provider error?). Check the server logs.";
        if (restoreBeforeRefine(message)) return;
        validation.value = { ok: false, issues: [message] };
        return;
      }
      if (streamError) {
        if (restoreBeforeRefine(streamError.message)) return;
        validation.value = { ok: false, issues: [streamError.message] };
        return;
      }

      // Cheap deterministic fix first, then content checks
      const checked = validateComponent(result);
      if (!checked.ok && restoreBeforeRefine(checked.issues.join("; "))) return;

      // Valid result (or a fresh generation): the new version replaces the old one.
      // Compile errors are not rolled back: auto-fix handles them.
      beforeRefine = null;
      validation.value = checked;
      if (checked.ok) {
        compile(checked.component.code);
      }
    },
    // HTTP errors (e.g. 400 from body validation) end up here, not in onFinish
    onError: (err) => {
      restoreBeforeRefine(err.message);
    },
  });

  // Stop aborts the request without calling onFinish/onError
  async function cancel() {
    await stop();
    restoreBeforeRefine("stopped");
  }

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

  const component = computed(() =>
    validation.value?.ok ? validation.value.component : null,
  );

  const canRefine = computed(
    () =>
      component.value !== null &&
      !isLoading.value &&
      !isCompiling.value &&
      !isFixing.value,
  );

  // Shared reset before a new model run: a new version gets fresh auto-fix attempts
  function resetRun() {
    clearTimeout(autoFixTimer);
    autoFixAttempts.value = 0;
    validation.value = null;
    compiled.value = null;
    runtimeErrors.value = [];
    fixError.value = null;
    refineError.value = null;
  }

  function generate(prompt: string) {
    resetRun();
    beforeRefine = null;
    requests.value = [prompt];
    submit({ prompt });
  }

  function refine(instruction: string) {
    if (!canRefine.value || !component.value) return;
    // Read the code BEFORE resetRun(): `component` is computed from `validation`
    const code = component.value.code;
    beforeRefine = {
      validation: validation.value!,
      compiled: compiled.value,
      autoFixAttempts: autoFixAttempts.value,
    };
    resetRun();
    requests.value.push(instruction);
    // Same streaming endpoint: with `code` the server builds a refine prompt
    submit({ prompt: instruction, code });
  }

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
          prompt: requests.value.join("\nThen: "),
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

      autoFixTimer = setTimeout(async () => {
        if (!canFix.value) return;
        autoFixAttempts.value++;
        isAutoFixing.value = true;
        await fixComponent();
        isAutoFixing.value = false;
      }, AUTO_FIX_DELAY_MS);
    },
    { deep: true },
  );

  onBeforeUnmount(() => {
    clearTimeout(autoFixTimer);
  });

  return {
    object,
    isLoading,
    error,
    generate,
    refine,
    canRefine,
    requests,
    refineError,
    stop: cancel,
    validation,
    component,
    compiled,
    isCompiling,
    runtimeErrors,
    currentErrors,
    onRuntimeError,
    canFix,
    fixComponent,
    isFixing,
    isAutoFixing,
    fixError,
    autoFixAttempts,
    compileId,
  };
}
