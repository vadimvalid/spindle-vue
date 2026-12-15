<script setup lang="ts">
const props = defineProps<{
  code: string;
}>();

type CopyStatus = "idle" | "copied" | "failed";
const status = ref<CopyStatus>("idle");
let resetTimer: ReturnType<typeof setTimeout> | undefined;

async function copy() {
  try {
    await navigator.clipboard.writeText(props.code);
    status.value = "copied";
  } catch {
    status.value = "failed";
  }

  clearTimeout(resetTimer);
  resetTimer = setTimeout(() => {
    status.value = "idle";
  }, 2000);
}

onBeforeUnmount(() => {
  clearTimeout(resetTimer);
});

const label = computed(
  () =>
    ({
      idle: "Copy",
      copied: "Copied!",
      failed: "Failed to copy",
    })[status.value],
);
</script>

<template>
  <div class="code-view">
    <button
      type="button"
      class="copy"
      aria-label="Copy code to clipboard"
      @click="copy"
    >
      {{ label }}
    </button>
    <span class="visually-hidden" aria-live="polite">
      {{ status === "copied" ? "Code copied to clipboard" : "" }}
    </span>
    <pre><code>{{ code }}</code></pre>
  </div>
</template>

<style scoped>
.code-view {
  position: relative;
}
.copy {
  position: absolute;
  top: 8px;
  right: 8px;
}
/* Base pre styles live in main.css */
pre {
  max-height: 500px;
}
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
