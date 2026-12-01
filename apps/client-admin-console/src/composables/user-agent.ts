/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

// Order matters: Edge and Opera also name Chrome, Chrome also names Safari.
const BROWSERS : [string, RegExp][] = [
    ['Edge', /Edg(?:e|A|iOS)?\/(\d+)/],
    ['Opera', /OPR\/(\d+)/],
    ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/],
    ['Chrome', /(?:Chrome|CriOS)\/(\d+)/],
    ['Safari', /Version\/(\d+)[\d.]* (?:Mobile\/\S+ )?Safari\//],
];

const SYSTEMS : [string, RegExp][] = [
    ['iOS', /iPhone|iPad|iPod/],
    ['Android', /Android/],
    ['macOS', /Mac OS X|Macintosh/],
    ['Windows', /Windows/],
    ['Linux', /Linux|X11/],
];

/**
 * A short name for the browser and system a user agent names, e.g.
 * "Firefox 147 · macOS". Undefined for one it does not recognize (a CLI, a
 * library), which the caller shows as is.
 */
export function describeUserAgent(value: string | null | undefined) : string | undefined {
    if (!value) {
        return undefined;
    }

    const browser = BROWSERS
        .map(([name, pattern]) => {
            const match = value.match(pattern);

            return match ? `${name} ${match[1]}` : undefined;
        })
        .find(Boolean);

    if (!browser) {
        return undefined;
    }

    const system = SYSTEMS.find(([, pattern]) => pattern.test(value));

    return system ? `${browser} · ${system[0]}` : browser;
}
