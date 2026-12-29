// The workout being logged, kept in the browser so that a refresh or another
// page does not lose it. Storage can be full or blocked: logging still works.

export function loadDraft(key) {
  try {
    const draft = JSON.parse(localStorage.getItem(key));
    return draft?.day && draft.logs && Array.isArray(draft.localExercises)
      ? draft
      : null;
  } catch {
    return null;
  }
}

export function saveDraft(key, draft) {
  try {
    localStorage.setItem(key, JSON.stringify(draft));
  } catch (err) {
    console.warn('Could not keep the unfinished workout:', err);
  }
}

export function clearDraft(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Storage is blocked, so there is nothing to clear
  }
}
