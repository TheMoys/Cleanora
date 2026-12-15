'use client';

import {
  AlertTriangle,
  CalendarCheck2,
  Camera,
  History,
  RefreshCw,
  Settings2,
  ShoppingBasket,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { HistoryTab } from '@/components/HistoryTab';
import { LiveCameraModal } from '@/components/LiveCameraModal';
import { LoginScreen } from '@/components/LoginScreen';
import { PhotoLightbox } from '@/components/PhotoLightbox';
import { SettingsTab } from '@/components/SettingsTab';
import { SuppliesTab } from '@/components/SuppliesTab';
import { TurnsTab } from '@/components/TurnsTab';
import { getInitials } from '@/lib/format';
import type {
  CleaningCompletion,
  DashboardPayload,
  PublicRoommate,
  Space,
} from '@/types/domain';

type TabId = 'turns' | 'supplies' | 'history' | 'settings';

const STORAGE_CODE_KEY = 'cleanora_invite_code';

interface PublicBootInfo {
  storageMode: 'supabase' | 'local';
  demoCode: string | null;
  household: { id: string; name: string; inviteCode: string } | null;
  roommates: PublicRoommate[];
}

export function AppShell() {
  const [bootState, setBootState] = useState<'loading' | 'login' | 'ready' | 'error'>('loading');
  const [bootError, setBootError] = useState('');
  const [loginNotice, setLoginNotice] = useState('');
  const [publicInfo, setPublicInfo] = useState<PublicBootInfo | null>(null);
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('turns');
  const [cameraSpace, setCameraSpace] = useState<Space | null>(null);
  const [lightboxCompletion, setLightboxCompletion] = useState<CleaningCompletion | null>(null);
  const [toast, setToast] = useState<string>('');

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(''), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const fetchPublicByCode = useCallback(async (code: string | null): Promise<PublicBootInfo> => {
    const query = code ? `?code=${encodeURIComponent(code)}` : '';
    const res = await fetch(`/api/auth/public${query}`, { cache: 'no-store' });
    if (res.status === 404) {
      const errJson = (await res.json()) as { error?: string };
      throw new Error(errJson.error || 'No encontramos ningún piso con ese código.');
    }
    if (!res.ok) {
      let message = 'No se pudo iniciar la aplicación.';
      try {
        const errJson = (await res.json()) as { error?: string; detail?: string };
        message = [errJson.error, errJson.detail].filter(Boolean).join(' — ') || message;
      } catch {
        // Sin JSON
      }
      throw new Error(`BOOT_ERROR:${message}`);
    }
    return (await res.json()) as PublicBootInfo;
  }, []);

  const loadApp = useCallback(async () => {
    setBootError('');
    setLoginNotice('');
    try {
      const dashRes = await fetch('/api/dashboard', { cache: 'no-store' });
      if (dashRes.ok) {
        const payload = (await dashRes.json()) as DashboardPayload;
        try {
          window.localStorage.setItem(STORAGE_CODE_KEY, payload.household.inviteCode);
        } catch {
          // Ignorar si storage privado bloquea
        }
        setDashboard(payload);
        setBootState('ready');
        return;
      }

      const params = new URLSearchParams(window.location.search);
      const urlCode = params.get('piso')?.trim() || '';
      let storedCode = '';
      try {
        storedCode = window.localStorage.getItem(STORAGE_CODE_KEY) || '';
      } catch {
        storedCode = '';
      }
      const codeToTry = urlCode || storedCode || null;

      try {
        const pub = await fetchPublicByCode(codeToTry);
        if (pub.household) {
          try {
            window.localStorage.setItem(STORAGE_CODE_KEY, pub.household.inviteCode);
          } catch {
            // Ignorar
          }
          if (urlCode) {
            window.history.replaceState({}, '', window.location.pathname);
          }
        }
        setPublicInfo(pub);
        setDashboard(null);
        setBootState('login');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Error desconocido';
        if (msg.startsWith('BOOT_ERROR:')) {
          setBootError(msg.replace('BOOT_ERROR:', ''));
          setBootState('error');
          return;
        }
        // Código inválido o caducado: limpiar y mostrar pantalla de acceso por código
        try {
          window.localStorage.removeItem(STORAGE_CODE_KEY);
        } catch {
          // Ignorar
        }
        const fallbackPub = await fetchPublicByCode(null);
        setPublicInfo(fallbackPub);
        setLoginNotice(msg);
        setDashboard(null);
        setBootState('login');
      }
    } catch {
      setBootError('Error de conexión con el servidor.');
      setBootState('error');
    }
  }, [fetchPublicByCode]);

  const handleSelectHousehold = useCallback(
    async (code: string): Promise<string | null> => {
      try {
        const pub = await fetchPublicByCode(code);
        if (pub.household) {
          try {
            window.localStorage.setItem(STORAGE_CODE_KEY, pub.household.inviteCode);
          } catch {
            // Ignorar
          }
        }
        setLoginNotice('');
        setPublicInfo(pub);
        return null;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'No se pudo cargar el piso.';
        return msg.replace('BOOT_ERROR:', '');
      }
    },
    [fetchPublicByCode],
  );

  const handleClearHousehold = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_CODE_KEY);
    } catch {
      // Ignorar
    }
    setLoginNotice('');
    void fetchPublicByCode(null)
      .then((pub) => setPublicInfo(pub))
      .catch(() => {
        setPublicInfo((prev) =>
          prev ? { ...prev, household: null, roommates: [] } : null,
        );
      });
  }, [fetchPublicByCode]);

  useEffect(() => {
    void Promise.resolve().then(() => loadApp());
  }, [loadApp]);

  const missingCount = useMemo(
    () => (dashboard ? dashboard.supplies.filter((s) => s.status === 'missing').length : 0),
    [dashboard],
  );

  const lightboxSpace = useMemo(
    () => dashboard?.spaces.find((s) => s.id === lightboxCompletion?.spaceId),
    [dashboard, lightboxCompletion],
  );
  const lightboxRoommate = useMemo(
    () => dashboard?.roommates.find((r) => r.id === lightboxCompletion?.roommateId),
    [dashboard, lightboxCompletion],
  );

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    setDashboard(null);
    await loadApp();
  }

  if (bootState === 'loading') {
    return (
      <div className="min-h-dvh bg-[var(--bg-canvas)] flex flex-col items-center justify-center gap-3 p-6">
        <div className="h-12 w-12 rounded-2xl bg-[var(--brand-primary)] text-white flex items-center justify-center">
          <Camera className="h-6 w-6 motion-safe:animate-pulse" aria-hidden="true" />
        </div>
        <p className="text-sm font-medium text-[var(--text-secondary)]">
          Cargando Cleanora...
        </p>
      </div>
    );
  }

  if (bootState === 'error') {
    return (
      <main className="min-h-dvh bg-[var(--bg-canvas)] flex items-center justify-center p-4">
        <div
          role="alert"
          className="w-full max-w-md rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 text-center space-y-4 shadow-sm"
        >
          <div className="h-12 w-12 rounded-2xl bg-[var(--danger-soft)] text-[var(--danger)] flex items-center justify-center mx-auto">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-bold text-[var(--text-primary)]">
              No se pudo cargar el piso
            </h1>
            <p className="text-sm text-[var(--text-secondary)] break-words">{bootError}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setBootState('loading');
              void loadApp();
            }}
            className="w-full min-h-[44px] rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] active:scale-[0.99] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Reintentar
          </button>
        </div>
      </main>
    );
  }

  if (bootState === 'login' && publicInfo) {
    return (
      <LoginScreen
        household={publicInfo.household}
        roommates={publicInfo.roommates}
        demoCode={publicInfo.demoCode}
        initialNotice={loginNotice}
        onSelectHousehold={handleSelectHousehold}
        onClearHousehold={handleClearHousehold}
        onLoggedIn={(inviteCode) => {
          try {
            window.localStorage.setItem(STORAGE_CODE_KEY, inviteCode);
          } catch {
            // Ignorar
          }
          void loadApp();
        }}
      />
    );
  }

  if (!dashboard) return null;

  const navItems: {
    id: TabId;
    label: string;
    icon: typeof CalendarCheck2;
    badge?: number;
  }[] = [
    { id: 'turns', label: 'Turnos', icon: CalendarCheck2 },
    { id: 'supplies', label: 'Faltantes', icon: ShoppingBasket, badge: missingCount },
    { id: 'history', label: 'Historial', icon: History },
    { id: 'settings', label: 'Piso', icon: Settings2 },
  ];

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] flex flex-col">
      {/* Header superior */}
      <header className="sticky top-0 z-30 bg-[var(--bg-surface)]/95 backdrop-blur-md border-b border-[var(--border-subtle)] pt-safe">
        <div className="max-w-lg md:max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-[var(--brand-primary)] text-white flex items-center justify-center shrink-0">
              <Camera className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-bold text-[var(--text-primary)] truncate">
                {dashboard.household.name}
              </h1>
            </div>
          </div>

          <div
            aria-label={`Sesión activa: ${dashboard.currentUser.name}`}
            className="min-h-[38px] pl-1.5 pr-3 rounded-full bg-[var(--bg-subtle)] flex items-center gap-2 shrink-0"
          >
            <span
              className="h-6 w-6 rounded-full text-white text-[11px] font-bold flex items-center justify-center"
              style={{ backgroundColor: dashboard.currentUser.avatarColor }}
              aria-hidden="true"
            >
              {getInitials(dashboard.currentUser.name)}
            </span>
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              {dashboard.currentUser.name}
            </span>
          </div>
        </div>
      </header>

      {/* Contenido principal */}
      <main className="flex-1 max-w-lg md:max-w-4xl w-full mx-auto px-4 pt-4 pb-nav-safe">
        {activeTab === 'turns' && (
          <TurnsTab
            data={dashboard}
            onOpenCamera={(space) => setCameraSpace(space)}
            onPreviewPhoto={(completion) => setLightboxCompletion(completion)}
            onRefresh={loadApp}
            onNotify={notify}
          />
        )}
        {activeTab === 'supplies' && (
          <SuppliesTab
            supplies={dashboard.supplies}
            roommates={dashboard.roommates}
            onRefresh={loadApp}
            onNotify={notify}
          />
        )}
        {activeTab === 'history' && (
          <HistoryTab
            history={dashboard.history}
            spaces={dashboard.spaces}
            roommates={dashboard.roommates}
            onPreviewPhoto={(completion) => setLightboxCompletion(completion)}
          />
        )}
        {activeTab === 'settings' && (
          <SettingsTab
            data={dashboard}
            onRefresh={loadApp}
            onLogout={handleLogout}
            onNotify={notify}
          />
        )}
      </main>

      {/* Toast accesible */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-40 max-w-sm w-[calc(100%-2rem)] rounded-xl bg-[var(--text-primary)] text-white px-4 py-3 text-sm font-medium shadow-lg text-center"
        >
          {toast}
        </div>
      )}

      {/* Navegación inferior fija */}
      <nav
        aria-label="Navegación principal"
        className="fixed bottom-0 inset-x-0 z-30 bg-[var(--bg-surface)]/95 backdrop-blur-md border-t border-[var(--border-subtle)] pb-safe"
      >
        <div className="max-w-lg mx-auto grid grid-cols-4 px-2 pt-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                aria-label={
                  typeof item.badge === 'number' && item.badge > 0
                    ? `${item.label}, ${item.badge} artículos faltantes`
                    : item.label
                }
                className={`relative min-h-[48px] py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors active:scale-[0.98] cursor-pointer ${
                  isActive
                    ? 'text-[var(--brand-primary)] font-bold'
                    : 'text-[var(--text-secondary)] font-medium hover:text-[var(--text-primary)]'
                }`}
              >
                <div className="relative">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-1.5 -right-3 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--accent-urgent)] text-white text-xs font-bold flex items-center justify-center tabular-nums leading-none"
                    >
                      {item.badge}
                    </span>
                  )}
                </div>
                <span className="text-xs leading-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modal de cámara en vivo (sin galería) */}
      <LiveCameraModal
        space={cameraSpace}
        currentUser={dashboard.currentUser}
        onClose={() => setCameraSpace(null)}
        onSubmitted={async () => {
          setCameraSpace(null);
          await loadApp();
          notify('Limpieza verificada con cámara en vivo');
        }}
      />

      {/* Lightbox de fotos */}
      <PhotoLightbox
        completion={lightboxCompletion}
        space={lightboxSpace}
        roommate={lightboxRoommate}
        onClose={() => setLightboxCompletion(null)}
      />
    </div>
  );
}
