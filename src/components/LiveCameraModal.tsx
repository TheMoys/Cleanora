'use client';

import {
  AlertTriangle,
  Camera,
  Check,
  Plus,
  RefreshCw,
  ShieldCheck,
  SwitchCamera,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Roommate, Space } from '@/types/domain';

interface LiveCameraModalProps {
  space: Space | null;
  currentUser: Roommate;
  onClose: () => void;
  onSubmitted: () => void;
}

type FacingMode = 'environment' | 'user';

interface ChallengeState {
  token: string;
  expiresAtMs: number;
}

interface CapturedPhoto {
  id: string;
  blob: Blob;
  url: string;
}

const MAX_PHOTOS = 4;

export function LiveCameraModal({
  space,
  currentUser,
  onClose,
  onSubmitted,
}: LiveCameraModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const challengeRef = useRef<ChallengeState | null>(null);
  const photosRef = useRef<CapturedPhoto[]>([]);
  const mountedRef = useRef(true);

  const [facingMode, setFacingMode] = useState<FacingMode>('environment');
  const [status, setStatus] = useState<
    'initializing' | 'live' | 'preview' | 'submitting' | 'blocked'
  >('initializing');
  const [blockReason, setBlockReason] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [challenge, setChallenge] = useState<ChallengeState | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(180);
  const [photos, setPhotos] = useState<CapturedPhoto[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [cameraLabel, setCameraLabel] = useState<string>('Cámara trasera');
  const [note, setNote] = useState('');

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const clearAllPhotos = useCallback(() => {
    for (const item of photosRef.current) {
      URL.revokeObjectURL(item.url);
    }
    photosRef.current = [];
    setPhotos([]);
    setActiveIndex(0);
  }, []);

  const requestChallenge = useCallback(async (spaceId: string) => {
    const res = await fetch('/api/camera-challenge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ spaceId }),
    });
    const data = (await res.json()) as {
      token?: string;
      expiresAt?: string;
      error?: string;
    };
    if (!res.ok || !data.token || !data.expiresAt) {
      throw new Error(data.error || 'No se pudo obtener autorización de cámara.');
    }
    const nextChallenge = {
      token: data.token,
      expiresAtMs: new Date(data.expiresAt).getTime(),
    };
    challengeRef.current = nextChallenge;
    setChallenge(nextChallenge);
    setSecondsLeft(Math.max(0, Math.floor((nextChallenge.expiresAtMs - Date.now()) / 1000)));
    return nextChallenge;
  }, []);

  const startCamera = useCallback(
    async (targetFacing: FacingMode, spaceId: string) => {
      stopStream();
      setErrorMsg('');
      setBlockReason('');
      setStatus('initializing');

      if (typeof window === 'undefined' || !window.isSecureContext) {
        setStatus('blocked');
        setBlockReason(
          'La cámara en vivo solo funciona bajo HTTPS (o localhost). Abre la app desde su enlace seguro HTTPS.',
        );
        return;
      }

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setStatus('blocked');
        setBlockReason(
          'Tu navegador no permite acceso directo a la cámara en vivo. Usa Safari en iOS o Chrome en Android.',
        );
        return;
      }

      let stream: MediaStream | null = null;
      const attempts: MediaStreamConstraints[] = [
        {
          video: {
            facingMode: { exact: targetFacing },
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
          audio: false,
        },
        {
          video: {
            facingMode: { ideal: targetFacing },
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
          audio: false,
        },
        { video: true, audio: false },
      ];

      let lastErr: unknown = null;
      for (const constraints of attempts) {
        try {
          stream = await navigator.mediaDevices.getUserMedia(constraints);
          break;
        } catch (err) {
          lastErr = err;
          const name = err instanceof DOMException ? err.name : '';
          if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
            break;
          }
        }
      }

      if (!mountedRef.current) {
        stream?.getTracks().forEach((t) => t.stop());
        return;
      }

      if (!stream) {
        const errName = lastErr instanceof DOMException ? lastErr.name : '';
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          setBlockReason(
            'Permiso de cámara denegado. Actívalo en los ajustes del navegador para demostrar que el espacio quedó limpio.',
          );
        } else {
          setBlockReason(
            'No se detectó una cámara disponible en este dispositivo. Recuerda que no se permite subir fotos desde la galería.',
          );
        }
        setStatus('blocked');
        return;
      }

      streamRef.current = stream;
      const videoTrack = stream.getVideoTracks()[0];
      const detectedLabel = videoTrack?.label?.trim();
      setCameraLabel(
        detectedLabel || (targetFacing === 'environment' ? 'Cámara trasera' : 'Cámara frontal'),
      );

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        try {
          await videoRef.current.play();
        } catch {
          // Algunos navegadores resuelven play al cargarse metadata
        }
      }

      try {
        if (!challengeRef.current || challengeRef.current.expiresAtMs < Date.now() + 20_000) {
          await requestChallenge(spaceId);
        }
        if (mountedRef.current) {
          setStatus('live');
        }
      } catch (err) {
        stopStream();
        setBlockReason(
          err instanceof Error ? err.message : 'No se pudo iniciar la verificación de cámara.',
        );
        setStatus('blocked');
      }
    },
    [requestChallenge, stopStream],
  );

  useEffect(() => {
    mountedRef.current = true;
    if (!space) return;
    const prevFocused = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();
    challengeRef.current = null;
    void Promise.resolve().then(() => {
      if (!mountedRef.current) return;
      setChallenge(null);
      setNote('');
      clearAllPhotos();
      void startCamera(facingMode, space.id);
    });

    const onVisibility = () => {
      if (document.hidden) {
        stopStream();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopStream();
        clearAllPhotos();
        onClose();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      mountedRef.current = false;
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('keydown', onKeyDown);
      stopStream();
      clearAllPhotos();
      prevFocused?.focus?.();
    };
    // Solo reiniciamos al abrir un espacio diferente
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [space?.id]);

  useEffect(() => {
    if (!challenge || status === 'blocked') return;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.floor((challenge.expiresAtMs - Date.now()) / 1000));
      setSecondsLeft(remaining);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [challenge, status]);

  if (!space) return null;

  async function handleSwitchCamera() {
    if (!space) return;
    const nextFacing: FacingMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextFacing);
    await startCamera(nextFacing, space.id);
  }

  async function handleCapture() {
    if (!videoRef.current || !space) return;
    if (photosRef.current.length >= MAX_PHOTOS) {
      stopStream();
      setStatus('preview');
      return;
    }

    const video = videoRef.current;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (!vw || !vh) {
      setErrorMsg('La cámara aún está enfocando. Espera un segundo e inténtalo de nuevo.');
      return;
    }

    if (!challengeRef.current || secondsLeft <= 0) {
      try {
        await requestChallenge(space.id);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Sesión de cámara caducada.');
        return;
      }
    }

    const maxWidth = 1280;
    const scale = vw > maxWidth ? maxWidth / vw : 1;
    const width = Math.round(vw * scale);
    const height = Math.round(vh * scale);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setErrorMsg('No se pudo procesar la captura.');
      return;
    }

    ctx.drawImage(video, 0, 0, width, height);

    const photoNumber = photosRef.current.length + 1;
    const barHeight = Math.max(36, Math.round(height * 0.065));
    ctx.fillStyle = 'rgba(15, 41, 38, 0.78)';
    ctx.fillRect(0, height - barHeight, width, barHeight);
    ctx.fillStyle = '#FFFFFF';
    const fontSize = Math.max(13, Math.round(barHeight * 0.42));
    ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
    const stampTime = new Intl.DateTimeFormat('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date());
    ctx.fillText(
      `Cleanora · ${space.name} · ${currentUser.name} · ${stampTime} · #${photoNumber}`,
      14,
      height - Math.round((barHeight - fontSize) / 2) - 2,
    );

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setErrorMsg('No se pudo generar la foto.');
          return;
        }
        const newPhoto: CapturedPhoto = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          blob,
          url: URL.createObjectURL(blob),
        };
        const nextPhotos = [...photosRef.current, newPhoto];
        photosRef.current = nextPhotos;
        setPhotos(nextPhotos);
        setActiveIndex(nextPhotos.length - 1);
        setErrorMsg('');

        if (nextPhotos.length >= MAX_PHOTOS) {
          stopStream();
          setStatus('preview');
        }
      },
      'image/jpeg',
      0.8,
    );
  }

  function handleEnterPreview() {
    if (photosRef.current.length === 0) return;
    stopStream();
    setActiveIndex(photosRef.current.length - 1);
    setStatus('preview');
  }

  async function handleAddMorePhotos() {
    if (!space || photosRef.current.length >= MAX_PHOTOS) return;
    await startCamera(facingMode, space.id);
  }

  async function handleRemovePhoto(index: number) {
    const target = photosRef.current[index];
    if (!target) return;
    URL.revokeObjectURL(target.url);
    const nextPhotos = photosRef.current.filter((_, idx) => idx !== index);
    photosRef.current = nextPhotos;
    setPhotos(nextPhotos);

    if (nextPhotos.length === 0) {
      setActiveIndex(0);
      if (status === 'preview' && space) {
        await startCamera(facingMode, space.id);
      }
      return;
    }

    if (activeIndex >= nextPhotos.length) {
      setActiveIndex(nextPhotos.length - 1);
    }
  }

  async function handleSubmit() {
    const currentChallenge = challengeRef.current;
    if (!space || photosRef.current.length === 0 || !currentChallenge) return;
    if (Date.now() > currentChallenge.expiresAtMs) {
      setErrorMsg('La sesión de cámara caducó. Renueva la sesión o vuelve a capturar.');
      return;
    }

    setStatus('submitting');
    setErrorMsg('');
    try {
      const formData = new FormData();
      photosRef.current.forEach((photo, idx) => {
        formData.append('images', photo.blob, `live-capture-${idx + 1}.jpg`);
      });
      formData.append('challengeToken', currentChallenge.token);
      formData.append('spaceId', space.id);
      formData.append('captureMethod', 'live_camera');
      formData.append('cameraLabel', cameraLabel);
      formData.append('note', note.trim());

      const res = await fetch('/api/completions', {
        method: 'POST',
        body: formData,
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error || 'No se pudieron subir las fotos.');
        setStatus('preview');
        return;
      }

      clearAllPhotos();
      stopStream();
      onSubmitted();
    } catch {
      setErrorMsg('Error de red al subir las fotos. Reintenta.');
      setStatus('preview');
    }
  }

  const activePhoto = photos[activeIndex] ?? photos[0] ?? null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Cámara en vivo para ${space.name}`}
      data-dark-surface="true"
      className="fixed inset-0 z-50 bg-[var(--camera-bg)] text-white flex flex-col justify-between pt-safe pb-safe"
    >
      {/* Barra superior */}
      <header className="px-4 py-3 border-b border-white/10">
        <div className="max-w-lg mx-auto w-full flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-semibold text-emerald-200">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Solo cámara en vivo
              </span>
              <span className="text-xs font-semibold text-white/90 tabular-nums">
                {photos.length}/{MAX_PHOTOS} fotos
              </span>
              {(status === 'live' || status === 'preview') && (
                <span className="text-xs text-white/75 tabular-nums">{secondsLeft}s</span>
              )}
            </div>
            <h2 className="text-base font-bold truncate mt-0.5">{space.name}</h2>
          </div>

          <div className="flex items-center gap-2">
            {status === 'live' && (
              <button
                type="button"
                onClick={handleSwitchCamera}
                aria-label="Cambiar entre cámara trasera y frontal"
                className="min-h-[44px] min-w-[44px] rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
              >
                <SwitchCamera className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
            <button
              ref={closeBtnRef}
              type="button"
              onClick={() => {
                stopStream();
                clearAllPhotos();
                onClose();
              }}
              aria-label="Cerrar cámara"
              className="min-h-[44px] min-w-[44px] rounded-full bg-white/15 hover:bg-white/25 active:scale-95 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Visor principal */}
      <div className="flex-1 min-h-0 relative flex items-center justify-center overflow-hidden bg-black">
        {status === 'blocked' ? (
          <div className="max-w-sm mx-auto p-6 text-center space-y-4">
            <div className="h-14 w-14 rounded-2xl bg-amber-500/20 text-amber-300 flex items-center justify-center mx-auto">
              <AlertTriangle className="h-7 w-7" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-bold">Cámara obligatoria</h3>
            <p className="text-sm text-white/85 leading-relaxed">{blockReason}</p>
            <div className="rounded-xl bg-white/10 p-3.5 text-left text-xs text-white/80 space-y-1.5">
              <p className="font-semibold text-white">Cómo activarla:</p>
              <p>• iPhone (Safari): Ajustes → Safari → Cámara → Permitir (o icono &quot;aA&quot; en la barra).</p>
              <p>• Android (Chrome): Pulsa el candado junto a la URL → Permisos → Cámara.</p>
            </div>
            <button
              type="button"
              onClick={() => startCamera(facingMode, space.id)}
              className="w-full min-h-[48px] rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Reintentar acceso a cámara
            </button>
          </div>
        ) : status === 'preview' || status === 'submitting' ? (
          activePhoto && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={activePhoto.url}
              alt={`Vista previa ${activeIndex + 1} de ${photos.length} de ${space.name}`}
              className="max-h-full max-w-full object-contain"
            />
          )
        ) : (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="h-full w-full object-cover"
            />
            {status === 'initializing' && (
              <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center gap-2 text-sm text-white/90">
                <Camera className="h-7 w-7 motion-safe:animate-pulse" aria-hidden="true" />
                <span>Abriendo cámara en vivo...</span>
              </div>
            )}
          </>
        )}
      </div>

      {/* Pie de controles */}
      <footer className="px-4 py-3.5 bg-[var(--camera-bg)] border-t border-white/10 space-y-3">
        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl bg-red-500/20 border border-red-400/40 px-3.5 py-2.5 text-sm text-red-100 max-w-lg mx-auto"
          >
            {errorMsg}
          </div>
        )}

        {/* Tira de miniaturas compartida entre live (>0 fotos) y preview */}
        {photos.length > 0 && status !== 'blocked' && (
          <div className="max-w-lg mx-auto flex items-center gap-2.5 overflow-x-auto pb-1">
            {photos.map((photo, idx) => {
              const isSelected = status !== 'live' && idx === activeIndex;
              return (
                <button
                  key={photo.id}
                  type="button"
                  disabled={status === 'submitting'}
                  onClick={() => {
                    setActiveIndex(idx);
                    if (status === 'live') {
                      stopStream();
                      setStatus('preview');
                    }
                  }}
                  aria-label={`Revisar foto ${idx + 1} de ${photos.length}`}
                  className={`h-14 w-14 rounded-xl overflow-hidden border-2 shrink-0 block cursor-pointer ${
                    isSelected ? 'border-white' : 'border-white/35'
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.url}
                    alt={`Captura ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                </button>
              );
            })}
          </div>
        )}

        {status === 'live' && (
          <div className="max-w-lg mx-auto flex flex-col items-center gap-2.5">
            {secondsLeft <= 20 && (
              <button
                type="button"
                onClick={() => requestChallenge(space.id)}
                className="min-h-[44px] px-4 rounded-lg bg-amber-500/25 text-amber-100 text-xs font-semibold cursor-pointer"
              >
                {secondsLeft === 0
                  ? 'Sesión caducada · Pulsa para renovar'
                  : `Quedan ${secondsLeft}s · Renovar tiempo`}
              </button>
            )}

            <div className="w-full flex items-center justify-center gap-4">
              <div className="w-28 flex justify-start">
                {photos.length > 0 && (
                  <span className="text-xs text-white/80">
                    Máx. {MAX_PHOTOS} fotos
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={handleCapture}
                aria-label="Hacer foto ahora"
                className="h-18 w-18 rounded-full border-4 border-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] active:scale-95 flex items-center justify-center transition-transform cursor-pointer shrink-0"
              >
                <Camera className="h-7 w-7 text-white" aria-hidden="true" />
              </button>

              <div className="w-28 flex justify-end">
                {photos.length > 0 && (
                  <button
                    type="button"
                    onClick={handleEnterPreview}
                    className="min-h-[44px] px-3.5 rounded-xl bg-white text-[var(--text-primary)] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                    Listo ({photos.length})
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {(status === 'preview' || status === 'submitting') && (
          <div className="max-w-lg mx-auto space-y-3">
            <div>
              <label htmlFor="completion-note" className="sr-only">
                Nota opcional sobre la limpieza
              </label>
              <input
                id="completion-note"
                type="text"
                maxLength={240}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Nota opcional (ej. falta fregasuelos)"
                className="w-full min-h-[44px] rounded-xl bg-white/10 border border-white/50 px-3.5 text-base text-white placeholder:text-white/75"
              />
            </div>

            <div className="flex items-center gap-2.5">
              {photos.length < MAX_PHOTOS && (
                <button
                  type="button"
                  disabled={status === 'submitting'}
                  onClick={handleAddMorePhotos}
                  className="min-h-[48px] px-4 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-sm inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Foto ({photos.length}/{MAX_PHOTOS})
                </button>
              )}

              <button
                type="button"
                disabled={status === 'submitting'}
                onClick={() => void handleRemovePhoto(activeIndex)}
                aria-label={`Borrar foto ${activeIndex + 1}`}
                className="min-h-[48px] min-w-[48px] rounded-xl bg-white/15 hover:bg-red-500/35 text-white flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                disabled={status === 'submitting'}
                onClick={handleSubmit}
                className="flex-1 min-h-[48px] rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                {status === 'submitting'
                  ? 'Guardando...'
                  : `Confirmar (${photos.length} ${photos.length === 1 ? 'foto' : 'fotos'})`}
              </button>
            </div>
          </div>
        )}
      </footer>
    </div>
  );
}
