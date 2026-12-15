<script setup lang="ts">
defineProps<{
  title: string; // "Compilation failed" или "Runtime errors"
  errors: string[];
  canFix: boolean;
  isFixing: boolean;
  isAutoFixing: boolean;
  autoFixAttempts: number;
  maxAutoFixes: number;
  fixError: string | null;
}>();

defineEmits<{ fix: [] }>();
</script>

<template>
  <div class="fix-panel" role="alert">
    <p>
      <strong>⚠️ {{ title }}</strong>
    </p>
    <ul>
      <li v-for="e in errors" :key="e">
        <pre>{{ e }}</pre>
      </li>
    </ul>

    <p v-if="isAutoFixing" aria-live="polite">
      🔧 Auto-fixing… attempt {{ autoFixAttempts }} / {{ maxAutoFixes }}
    </p>
    <p v-else-if="autoFixAttempts >= maxAutoFixes && !isFixing">
      Auto-fix gave up after {{ maxAutoFixes }} attempts. Try “Fix with AI”
      again or rephrase the request.
    </p>

    <button type="button" :disabled="!canFix" @click="$emit('fix')">
      {{ isFixing ? "Fixing…" : "Fix with AI" }}
    </button>
    <p v-if="fixError">{{ fixError }}</p>
  </div>
</template>

<style scoped>
.fix-panel {
  display: grid;
  gap: 8px;
  justify-items: start;
  padding: 12px 16px;
  border: 1px solid var(--warning-border);
  background: var(--warning-bg);
  border-radius: var(--radius);
}
p,
ul {
  margin: 0;
}
ul {
  padding-left: 20px;
}
/* Error messages, not code blocks: drop the global pre box */
pre {
  padding: 0;
  border: none;
  background: none;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
