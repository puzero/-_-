import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',           // слушаем все сетевые интерфейсы
    port: 5173,                 // можно явно указать порт (опционально)
    allowedHosts: [
      'haltingly-fragrant-grubworm.cloudpub.ru',
      // если будут другие поддомены cloudpub.ru, можно добавить:
      // '.cloudpub.ru'
    ],
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
});