import {relay} from './relay';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv, type ProxyOptions } from 'vite';
import { nodePolyfills } from 'vite-plugin-node-polyfills';
const root = fileURLToPath(new URL('.', import.meta.url));
const offchain = fileURLToPath(new URL('..', import.meta.url));
export default defineConfig(({mode}) => {
  const key = (process.env.DEMETER_API_KEY ?? loadEnv(mode, root, '').DEMETER_API_KEY ?? '').trim();
  const proxy:Record<string,ProxyOptions> = {
    '/api/google/': {target:'http://127.0.0.1:5175',rewrite:path=>path.slice('/api/google'.length)},
    ...(process.env.VITE_ROLE_RUNNER==='1'?{'/api/role-demo': {target:'http://127.0.0.1:5174',changeOrigin:true,rewrite:(path:string)=>path.replace(/^\/api\/role-demo/,'')}}:{}),
    '/api/blockfrost': {
      target: 'https://cardano-preprod.blockfrost-m1.dmtr.host',
      changeOrigin: true,
      rewrite: (path: string) => path.replace(/^\/api\/blockfrost/, ''),
      headers: { project_id: key },
    },
  };
  return {
    root, base: './', envDir: root, plugins: [relay(),nodePolyfills({globals:{Buffer:true,global:true,process:true}})],
    server: {host:'127.0.0.1', port:5173, strictPort:true, fs:{allow:[offchain],deny:['.env','.env.*','**/.role-demo*','**/*.{crt,pem}','**/.git/**']},proxy},
    preview: {host:'127.0.0.1', port:5173, strictPort:true,proxy},
    build: {target:'es2022'},
  };
});
