// Blocking first script: clear implicit-flow credentials before any other script runs.
// Source: https://supabase.com/docs/guides/auth/sessions/implicit-flow
(() => {
  let fragment = location.hash;
  if (fragment) history.replaceState(null, '', location.pathname + location.search);
  // One-use in-memory handoff to the admin module; never browser storage or history state.
  window.takeAdminLink = () => {
    const value = fragment;
    fragment = '';
    delete window.takeAdminLink;
    return value;
  };
})();
