// The site is always drawn by day. Set the tone before first paint, and
// forget what earlier versions of the page used to remember.
document.documentElement.dataset.tone = 'day';
try { for (const key of ['alibytes.lighting', 'alibytes.still']) localStorage.removeItem(key); } catch {}
