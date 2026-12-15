import {relay} from './relay';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv, type ProxyOptions } from 'vite';
import { nodePolyfills } from 'vite-plugin-node-polyfills';
const root = fileURLToPath(new URL('.', import.meta.url));
const offchain = fileURLToPath(new URL('..', import.meta.url));
export default defineConfig(({mode}) => {
  const key = (process.env.DEMETER_API_KEY ?? loadEnv(mode, root, '').DEMETER_API_KEY ?? '').trim();
  const proxy:Record<string,ProxyOptions> = {
    ...(process.env.VITE_ROLE_RUNNER==='1'?{'/api/role-demo': {target:'http://127.0.0.1:5174',changeOrigin:true,rewrite:(path:string)=>path.replace(/^\/api\/role-demo/,'')}}:{}),
  };
  return {
    root, base: './', envDir: process.env.MERCHANT_VERCEL_BUILD==="1"?false:root, plugins: [relay(key),nodePolyfills({
      exclude:['vm'],
      overrides:{crypto:fileURLToPath(new URL('./crypto-browser.mjs',import.meta.url))},
      globals:{Buffer:true,global:true,process:true}})],
    server: {host:'127.0.0.1', port:5173, strictPort:true, fs:{allow:[offchain],deny:['.env','.env.*','**/.role-demo*','**/*.{crt,pem}','**/.git/**']},proxy},
    preview: {host:'127.0.0.1', port:5173, strictPort:true,proxy},
    build: {
      target: 'es2022',
      rollupOptions: {
        output: {
          onlyExplicitManualChunks: true,
          manualChunks(id) {
            if (id.startsWith('\u0000')) return;
            const parts = id.split('/node_modules/');
            if (parts.length < 2) return;
            const match = parts.at(-1)?.match(
              /^(@[^/]+\/[^/]+|[^/]+)/
            );
            const pkg = match?.[1];
            if (!pkg) return;
            if (
              /^libsodium(?:-wrappers)?(?:-sumo)?$/.test(pkg) ||
              pkg.startsWith('@harmoniclabs/') || pkg.startsWith('@noble/') || pkg.startsWith('@scure/')
            ) {
              return 'vendor-' + pkg.replace(/[^a-zA-Z0-9_-]/g, '-');
            }


            if (/^@(meshsdk|cardano-sdk|emurgo|dcspark|scalus)\//.test(pkg)) {
              return 'vendor-' + pkg.replace(/[^a-zA-Z0-9_-]/g, '-');
            }
          }
        },
        plugins: [{
          name: 'irys-chunk-budget',
          generateBundle(_, bundle) {
            const ids=[...this.getModuleIds()];
            const forbidden=/\/node_modules\/(crypto-browserify|vm-browserify|elliptic|browserify-sign|diffie-hellman|public-encrypt)\//;
            for(const id of ids)if(forbidden.test(id))this.error('Unexpected browser dependency '+id);
            const shim=ids.find(id=>id.endsWith('/frontend/crypto-browser.mjs'));
            if(!shim)this.error('Missing browser crypto bridge');
            console.log('Crypto consumers',this.getModuleInfo(shim)?.importers.map(id=>id.split('/node_modules/').slice(1).join('/node_modules/')));
            for (const file of Object.values(bundle)) {
              if (file.type !== 'chunk') continue;

              const bytes = Buffer.byteLength(file.code);

              if (bytes > 3000000) {
                console.error(
                  Object.entries(file.modules)
                    .sort((a, b) =>
                      b[1].renderedLength - a[1].renderedLength
                    )
                    .slice(0, 10)
                    .map(([id, m]) => ({
                      id,
                      bytes: m.renderedLength
                    }))
                );

                this.error(
                  `${file.fileName}: ${bytes} bytes exceeds Irys release budget`
                );
              }
            }
          }
        }]
      }
    },
  };
});
