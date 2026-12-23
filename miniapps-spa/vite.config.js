// Served at https://miniapp.<host>/spa/ next to the old multi-page mini-apps.
// `vite build --mode vip` builds the same source for /vip/ (only VIP numbers are monitored).
export default ({ mode }) => {
  const dir = mode === 'vip' ? 'vip' : 'spa';
  return {
    base: `/${dir}/`,
    esbuild: { jsx: 'automatic' },
    build: { outDir: `../miniapps-dist/${dir}`, emptyOutDir: true },
  };
};
