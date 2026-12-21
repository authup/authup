import { defineConfig } from 'tsdown';
import vue from 'unplugin-vue/rolldown';

export default defineConfig({
    entry: 'src/index.ts',
    unbundle: true,
    format: 'esm',
    dts: false,
    sourcemap: true,
    plugins: [
        vue(),
    ],
});
