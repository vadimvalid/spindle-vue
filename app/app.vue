<template>
  <div>
    <header class="app-header">
      <strong>Spindle</strong>
      <nav aria-label="Main">
        <NuxtLink to="/">Chat</NuxtLink>
        <NuxtLink to="/generate">Generate</NuxtLink>
      </nav>
    </header>

    <main class="app-main">
      <NuxtPage />
    </main>
  </div>
</template>

<style scoped>
.app-header {
  display: flex;
  align-items: center;
  gap: 24px;
  padding: 12px 24px;
  border-bottom: 1px solid var(--border);
}
nav {
  display: flex;
  gap: 16px;
}
nav a {
  color: var(--text-muted);
  text-decoration: none;
}
nav a:hover {
  color: var(--text);
}
/* NuxtLink adds this class to the link of the current route */
nav .router-link-active {
  color: var(--text);
  font-weight: 600;
}
.app-main {
  max-width: 960px;
  margin: 0 auto;
  padding: 24px 16px 64px;
}
</style>
