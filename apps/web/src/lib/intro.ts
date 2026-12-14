/**
 * The longest the opening animation waits for the reading font. Past this it plays with the fallback font, which
 * has matching metrics, so a slow font never leaves the page blank for long.
 */
export const INTRO_FONT_WAIT_MS = 1200;

/** Dispatched on the document once `intro-ready` is on the root element and the opening animation has begun. */
export const INTRO_READY_EVENT = 'intro-ready';

/**
 * An inline script that holds the opening animation until the reading font has loaded, then adds `intro-ready` to
 * the root element and dispatches INTRO_READY_EVENT. Without it the first visit animates in the fallback font and
 * swaps to the real one halfway through. It sits after the stylesheet in the document, so the font's @font-face
 * rules exist by the time it runs.
 *
 * It also defines `window.__kernLetters`. Words split into one box per letter, marked `data-kern`, lose the font's
 * kerning between those boxes, which leaves pairs such as "Va" and "Te" visibly loose. It measures each pair with
 * the loaded font and gives the first letter the difference as a margin, in em so it holds at every size. It runs
 * here before the letters first show, and again from RevealObserver for pages rendered in the browser.
 */
export function introScript(fontFamily: string): string {
  // Only the first family in the stack. The fallback is a local() font that some devices lack, such as Android
  // phones without Times New Roman, and a face that fails to load makes the whole check fail straight away.
  const primary = fontFamily.split(',')[0]!.trim();
  return `(function(){
var e=document.documentElement,started=false;
function kern(root){
  var c=document.createElement('canvas').getContext('2d');
  if(!c)return;
  root.querySelectorAll('[data-kern]').forEach(function(w){
    var s=getComputedStyle(w),z=parseFloat(s.fontSize),l=w.children;
    c.font=s.fontStyle+' '+s.fontWeight+' '+s.fontSize+' '+s.fontFamily;
    for(var i=0;i<l.length;i++){
      var a=l[i].textContent,b=l[i+1]?l[i+1].textContent:'';
      var k=b?c.measureText(a+b).width-c.measureText(a).width-c.measureText(b).width:0;
      l[i].style.marginRight=Math.abs(k)>0.05?(k/z).toFixed(4)+'em':'';
    }
  });
}
window.__kernLetters=kern;
function ready(){
  try{kern(document)}catch(_){}
  e.classList.add('intro-ready');
  document.dispatchEvent(new Event(${JSON.stringify(INTRO_READY_EVENT)}));
}
function go(){
  if(started)return;
  started=true;
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
}
setTimeout(go,${INTRO_FONT_WAIT_MS});
try{document.fonts.load(${JSON.stringify(`1em ${primary}`)}).then(function(){go();if(document.readyState!=='loading')kern(document)},go)}catch(_){go()}
})()`;
}
