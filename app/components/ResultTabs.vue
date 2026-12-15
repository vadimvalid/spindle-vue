<script setup lang="ts">
const tabs = [
  { id: "preview", label: "Preview" },
  { id: "code", label: "Code" },
] as const;
type TabId = (typeof tabs)[number]["id"]; // "preview" | "code"

const active = ref<TabId>("preview");
const uid = useId(); // уникальный префикс для id, одинаковый на сервере и клиенте
const tabButtons = useTemplateRef<HTMLButtonElement[]>("tabButtons");

function onKeydown(event: KeyboardEvent, index: number) {
  let next: number;
  if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
  else if (event.key === "ArrowLeft")
    next = (index - 1 + tabs.length) % tabs.length;
  else if (event.key === "Home") next = 0;
  else if (event.key === "End") next = tabs.length - 1;
  else return;

  event.preventDefault();
  active.value = tabs[next]!.id;
  tabButtons.value?.[next]?.focus();
}
</script>

<template>
  <div>
    <div role="tablist" aria-label="Result view">
      <button
        v-for="(tab, i) in tabs"
        :id="`${uid}-tab-${tab.id}`"
        :key="tab.id"
        ref="tabButtons"
        type="button"
        role="tab"
        :aria-selected="active === tab.id"
        :aria-controls="`${uid}-panel-${tab.id}`"
        :tabindex="active === tab.id ? 0 : -1"
        @click="active = tab.id"
        @keydown="onKeydown($event, i)"
      >
        {{ tab.label }}
      </button>
    </div>

    <div
      v-for="tab in tabs"
      v-show="active === tab.id"
      :id="`${uid}-panel-${tab.id}`"
      :key="tab.id"
      role="tabpanel"
      :aria-labelledby="`${uid}-tab-${tab.id}`"
      tabindex="0"
    >
      <slot :name="tab.id" />
    </div>
  </div>
</template>

<style scoped>
[role="tablist"] {
  display: flex;
  gap: 4px;
  border-bottom: 1px solid var(--border);
  margin-bottom: 12px;
}
[role="tab"] {
  padding: 8px 16px;
  border: none;
  border-bottom: 2px solid transparent;
  /* Undo the global button look: tabs are underlined, not boxed */
  border-radius: 0;
  background: none;
  color: var(--text-muted);
  cursor: pointer;
}
[role="tab"]:hover {
  color: var(--text);
}
[role="tab"][aria-selected="true"] {
  border-bottom-color: var(--accent);
  color: var(--text);
  font-weight: 600;
}
</style>
