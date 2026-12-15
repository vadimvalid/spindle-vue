<script setup lang="ts">
import { version } from "vue";

const props = defineProps<{
  js: string;
  css: string;
}>();

const emit = defineEmits<{
  runtimeError: [message: string];
}>();

const VUE_URL = `https://cdn.jsdelivr.net/npm/vue@${version}/dist/vue.runtime.esm-browser.prod.js`;

const iframe = useTemplateRef<HTMLIFrameElement>("iframe");

function escapeClosingTags(s: string) {
  return s.replace(/<\/(script|style)/gi, "<\\/$1");
}

function onMessage(event: MessageEvent) {
  if (event.source !== iframe.value?.contentWindow) return;
  if (event.data?.type !== "spindle:error") return;
  emit("runtimeError", String(event.data.message));
}

const srcdoc = computed(
  () => `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <script>
    function __report(message) {
      parent.postMessage({ type: "spindle:error", message: String(message) }, "*");
    }
    window.addEventListener("error", (e) => __report(e.message));
    window.addEventListener("unhandledrejection", (e) =>
      __report(e.reason?.message ?? e.reason),
    );
  <\/script>
  <script type="importmap">
    { "imports": { "vue": "${VUE_URL}" } }
  <\/script>
  <style>${escapeClosingTags(props.css)}</style>
</head>
<body>
  <div id="app"></div>
  <script type="module">
${escapeClosingTags(props.js)}
import { createApp as __createApp } from "vue";
const __app = __createApp(__sfc__);
__app.config.errorHandler = (err) =>
  __report(err instanceof Error ? err.message : err);
__app.mount("#app");
  <\/script>
</body>
</html>`,
);

onMounted(() => window.addEventListener("message", onMessage));
onBeforeUnmount(() => window.removeEventListener("message", onMessage));
</script>
<template>
  <iframe
    ref="iframe"
    :srcdoc="srcdoc"
    sandbox="allow-scripts"
    title="Component preview"
  />
</template>

<style scoped>
iframe {
  width: 100%;
  min-height: 400px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  /* Generated components are designed for a light background, whatever our theme */
  background: white;
}
</style>
