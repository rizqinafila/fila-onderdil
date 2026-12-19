export function triggerCoachmark(tourKey: 'kasir' | 'admin') {
  window.dispatchEvent(new CustomEvent('kasir-sepeda:open-coachmark', { detail: tourKey }));
}

