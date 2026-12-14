/**
 * The longest the opening animation waits for the reading font. Past this it plays with the fallback font, which
 * has matching metrics, so a slow font never leaves the page blank for long.
 */
export const INTRO_FONT_WAIT_MS = 1200;

/**
 * An inline script that holds the opening animation until the reading font has loaded, then adds `intro-ready` to
 * the root element. Without it the first visit animates in the fallback font and swaps to the real one halfway
 * through. It sits after the stylesheet in the document, so the font's @font-face rules exist by the time it runs.
 */
export function introScript(fontFamily: string): string {
  // Only the first family in the stack. The fallback is a local() font that some devices lack, such as Android
  // phones without Times New Roman, and a face that fails to load makes the whole check fail straight away.
  const primary = fontFamily.split(',')[0]!.trim();
  return `(function(){var e=document.documentElement,d=false,go=function(){if(!d){d=true;e.classList.add('intro-ready')}};setTimeout(go,${INTRO_FONT_WAIT_MS});try{document.fonts.load(${JSON.stringify(`1em ${primary}`)}).then(go,go)}catch(_){go()}})()`;
}
