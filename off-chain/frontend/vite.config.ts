import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import { nodePolyfills } from 'vite-plugin-node-polyfills';
const root = fileURLToPath(new URL('.', import.meta.url));
const offchain = fileURLToPath(new URL('..', import.meta.url));
export default defineConfig(({mode}) => {
  const key = (process.env.DEMETER_API_KEY ?? loadEnv(mode, root, '').DEMETER_API_KEY ?? '').trim();
  const proxy = {
    '/api/role-demo': {target:'http://127.0.0.1:5174',changeOrigin:true,rewrite:(path:string)=>path.replace(/^\/api\/role-demo/,'')},
    '/api/blockfrost': {
      target: 'https://cardano-preprod.blockfrost-m1.dmtr.host',
      changeOrigin: true,
      rewrite: (path: string) => path.replace(/^\/api\/blockfrost/, ''),
      headers: { project_id: key },
    },
  };
  return {
    root, base: './', envDir: root, plugins: [nodePolyfills({globals:{Buffer:true,global:true,process:true}})],
    server: {host:'127.0.0.1', port:5173, strictPort:true, fs:{allow:[offchain]},proxy},
    preview: {host:'127.0.0.1', port:5173, strictPort:true,proxy},
    build: {target:'es2022'},
  };
});
