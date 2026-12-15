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
  padding: 12px 16px;
  border: 1px solid #f0c36d;
  background: #fff8e6;
  border-radius: 8px;
  margin-bottom: 12px;
}
pre {
  white-space: pre-wrap;
  margin: 0;
}
</style>
