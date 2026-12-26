/** Reset scroll position synchronously without triggering smooth-scroll animation */
export function scrollToTopInstant(): void {
  const html = document.documentElement;
  const prevScrollBehavior = html.style.scrollBehavior;
  html.style.scrollBehavior = 'auto';
  window.scrollTo(0, 0);
  html.scrollTop = 0;
  document.body.scrollTop = 0;
  html.style.scrollBehavior = prevScrollBehavior;
}
