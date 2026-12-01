/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/** An absolute URL for a router href, on the console's own origin. */
export function toAbsoluteURL(href: string) : string {
    return new URL(href, window.location.origin).href;
}

export function openAuthorizeURL(url: string, newTab: boolean) : void {
    if (newTab) {
        window.open(url, '_blank', 'noopener');

        return;
    }

    window.location.assign(url);
}

export async function copyToClipboard(value: string) : Promise<boolean> {
    try {
        await navigator.clipboard.writeText(value);

        return true;
    } catch {
        return false;
    }
}
