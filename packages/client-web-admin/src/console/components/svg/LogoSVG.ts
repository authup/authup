/*
 * Copyright (c) 2021-2022.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineComponent, h } from 'vue';

// the inlined picture, so the package ships no file a host would have to serve
const LOGO = `data:image/svg+xml,${encodeURIComponent([
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100" aria-label="Authup logo">',
    '<rect x="8" y="8" width="84" height="84" rx="16" fill="#34353a"></rect>',
    '<circle cx="50" cy="42" r="12" fill="#ffffff"></circle>',
    '<path d="M 41 44 L 59 44 L 55 68 L 45 68 Z" fill="#ffffff"></path>',
    '</svg>',
].join(''))}`;

export default defineComponent({
    props: {
        width: {
            type: [Number, String],
            default: 32,
        },
        height: {
            type: [Number, String],
            default: 32,
        },
    },
    setup(props) {
        return () => h('img', {
            src: LOGO,
            alt: 'Authup logo',
            width: props.width,
            height: props.height,
            style: { maxWidth: '100%' },
        });
    },
});
