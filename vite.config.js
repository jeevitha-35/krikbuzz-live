import {defineConfig,loadEnv} from 'vite';import react from '@vitejs/plugin-react';
export default defineConfig(({command,mode})=>{
  // On Vercel, stop the build rather than publish a site with no backend (it would show demo data).
  const url=loadEnv(mode,process.cwd(),'VITE_').VITE_API_URL||'';
  if(command==='build'&&process.env.VERCEL&&(!url.startsWith('https://')||url.includes('localhost')))
    throw new Error('Set VITE_API_URL in Vercel to your Render https:// address, then redeploy.');
  return {plugins:[react()]};
});
