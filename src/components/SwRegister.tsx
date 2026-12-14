'use client';

import { useEffect } from 'react';

export function SwRegister() {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Ignorar si el navegador bloquea service workers en modo privado
      });
    }
  }, []);

  return null;
}
