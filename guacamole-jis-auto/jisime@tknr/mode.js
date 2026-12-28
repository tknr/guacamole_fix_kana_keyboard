// Mozc のローマ字／かな配列設定自体は InputMode には含まれない。
export function classify(source) {
    if (source?.type === 'xkb') return 'A';
    if (source?.type !== 'ibus' || !/^mozc(-jp)?$/.test(source.id)) return '?';
    const props = source.properties;
    if (!props) return '?';
    for (let i = 0, item; (item = props.get(i)); i++) {
        if (item.get_key() !== 'InputMode') continue;
        const sub = item.get_sub_props();
        if (!sub) return '?';
        let selected = null;
        for (let j = 0, p; (p = sub.get(j)); j++) {
            if (p.get_state() !== 1) continue; // IBus.PropState.CHECKED
            if (selected !== null) return '?';
            selected = p.get_key();
        }
        switch (selected) {
        case 'InputMode.Hiragana':
        case 'InputMode.Katakana':
        case 'InputMode.HalfWidthKatakana': return 'K';
        case 'InputMode.Direct':
        case 'InputMode.Latin':
        case 'InputMode.WideLatin': return 'A';
        default: return '?';
        }
    }
    return '?';
}
