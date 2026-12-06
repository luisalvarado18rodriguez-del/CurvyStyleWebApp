import type { KeyboardEvent } from 'react';

// For a row that acts as a button but holds its own buttons (so it can't be a
// <button>): Enter or Space on the row itself runs the action.
export const activateOnKey = (action: () => void) => (event: KeyboardEvent) => {
  if (event.target !== event.currentTarget) return;
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    action();
  }
};
