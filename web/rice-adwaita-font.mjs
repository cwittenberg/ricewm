// Font presentation for native paint commands. Layout/input remain native.
// Loading is opt-in, shared between captions and controls, and bounded to one
// request per realm. Existing themes never request or select this typeface.
let ready;
// Read-only scoped native labels may request the shell face while retaining
// their native font size and geometry. Editable documents keep their canonical
// document font resolver and matching shaping resources.
export function adwaitaControlFont(command){
    if(command?.themeControlFont!==true||command?.type!=='text'||command.role!=='label'||command.caret||command.caretOffset!=null||command.selection||
        command.font?.family!=='RiceWM Adwaita Sans')return null;
    const size=Number(command.sizePx),weight=Number(command.font.weight);
    if(!Number.isFinite(size)||size<1||size>409||!Number.isInteger(weight)||weight<100||weight>900)return null;
    return `${command.font.italic?'italic ':''}${weight} ${size}px "RiceWM Adwaita Sans", "RiceWM CJK", sans-serif`;
}
export function usesAdwaitaFont(typography) {
    return typography?.family === 'adwaita' || typography?.titleFamily === 'adwaita';
}
export function ensureAdwaitaFont() {
    const fonts = globalThis.document?.fonts ?? globalThis.fonts;
    if (!fonts || typeof globalThis.FontFace !== 'function') return null;
    return ready ||= (async () => {
        const url = new URL('assets/fonts/AdwaitaSans-Regular.ttf', import.meta.url);
        const face = new FontFace('RiceWM Adwaita Sans', `url("${url.href}")`, {weight:'100 900'});
        fonts.add(await face.load());
    })();
}
