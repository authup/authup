import { defineConfig } from 'tsdown';
import vue from 'unplugin-vue/rolldown';

export default defineConfig({
    entry: {
        index: 'src/index.ts',
        oauth2: 'src/core/oauth2/index.ts',
    },
    format: 'esm',
    dts: false,
    sourcemap: true,
    plugins: [
        vue(),
    ],
});
