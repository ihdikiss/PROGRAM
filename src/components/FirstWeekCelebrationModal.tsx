import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Copy,
  PartyPopper,
  RotateCcw,
  ShoppingBag,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MOFIT_DISCOUNT_CODE, MOFIT_STORE_URL } from '../lib/storeConfig';

interface FirstWeekCelebrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  couponCode?: string;
  discountLabel?: string;
  title?: string;
  subtitle?: string;
  hideCouponCode?: boolean;
  progressNote?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  decay: number;
  shape: 'circle' | 'rect';
  rotation: number;
  vRot: number;
}

const COLORS = ['#22c55e', '#39ff14', '#facc15', '#ffffff', '#34d399', '#fb923c'];

function playFireworksSound() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime;

    // Helper: soft firework crack/pop using filtered white noise
    const schedulePop = (offset: number, gainPeak: number, freq: number) => {
      const duration = 0.22;
      const sampleRate = ctx.sampleRate;
      const buffer = ctx.createBuffer(1, Math.floor(sampleRate * duration), sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleRate * 0.055));
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(freq, now + offset);
      filter.Q.setValueAtTime(0.9, now + offset);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + offset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + duration);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start(now + offset);
      source.stop(now + offset + duration + 0.02);
    };

    // Helper: bright victory chime note
    const scheduleNote = (offset: number, freq: number, duration: number, peak: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + offset);

      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.exponentialRampToValueAtTime(peak, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + duration + 0.02);
    };

    // 3 playful firework pops
    schedulePop(0.0, 0.22, 1100);
    schedulePop(0.28, 0.19, 1450);
    schedulePop(0.58, 0.2, 950);

    // Rising celebratory chime (C5 - E5 - G5 - C6)
    scheduleNote(0.08, 523.25, 0.32, 0.08);
    scheduleNote(0.2, 659.25, 0.32, 0.08);
    scheduleNote(0.32, 783.99, 0.38, 0.09);
    scheduleNote(0.46, 1046.5, 0.65, 0.11);

    // Close AudioContext after sound finishes to free resources
    window.setTimeout(() => {
      void ctx.close();
    }, 1800);
  } catch {
    // Audio playback safely ignored if blocked by browser policy
  }
}

export default function FirstWeekCelebrationModal({
  isOpen,
  onClose,
  couponCode,
  discountLabel,
  title,
  subtitle,
  hideCouponCode = false,
  progressNote,
}: FirstWeekCelebrationModalProps) {
  const activeCode = couponCode?.trim() || MOFIT_DISCOUNT_CODE;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const [muted, setMuted] = useState(false);
  const [copied, setCopied] = useState(false);

  const spawnBurst = useCallback((cx: number, cy: number, count: number) => {
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
      const speed = 2.6 + Math.random() * 6.2;
      particlesRef.current.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.2,
        size: 4 + Math.random() * 4.5,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        alpha: 1,
        decay: 0.011 + Math.random() * 0.008,
        shape: Math.random() > 0.45 ? 'rect' : 'circle',
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.22,
      });
    }
  }, []);

  const launchFireworks = useCallback(
    (withSound: boolean) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = w;
      canvas.height = h;

      if (withSound) {
        playFireworksSound();
      }

      particlesRef.current = [];
      spawnBurst(w * 0.5, h * 0.28, 42);
      const t1 = window.setTimeout(() => spawnBurst(w * 0.26, h * 0.36, 32), 260);
      const t2 = window.setTimeout(() => spawnBurst(w * 0.74, h * 0.34, 32), 540);
      const t3 = window.setTimeout(() => spawnBurst(w * 0.5, h * 0.22, 28), 860);

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const animate = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const list = particlesRef.current;

        for (let i = list.length - 1; i >= 0; i -= 1) {
          const p = list[i];
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.13; // gentle gravity
          p.vx *= 0.985;
          p.alpha -= p.decay;
          p.rotation += p.vRot;

          if (p.alpha <= 0) {
            list.splice(i, 1);
            continue;
          }

          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillStyle = p.color;

          if (p.shape === 'rect') {
            ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
          } else {
            ctx.beginPath();
            ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        if (list.length > 0) {
          rafRef.current = window.requestAnimationFrame(animate);
        } else {
          rafRef.current = null;
        }
      };

      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      rafRef.current = window.requestAnimationFrame(animate);

      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
        window.clearTimeout(t3);
      };
    },
    [spawnBurst]
  );

  useEffect(() => {
    if (!isOpen) return;
    const cleanupTimers = launchFireworks(!muted);
    return () => {
      cleanupTimers?.();
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isOpen, muted, launchFireworks]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeCode);
    } catch {
      const temp = document.createElement('textarea');
      temp.value = activeCode;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="no-print fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="first-week-celebration-title"
        >
          {/* Lightweight 60fps Fireworks Canvas */}
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-[71]"
          />

          {/* Simple, crisp responsive celebration card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.85, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 16 }}
            transition={{ type: 'spring', stiffness: 360, damping: 24 }}
            className="relative z-[72] w-full max-w-sm overflow-hidden rounded-3xl border border-green-400/50 bg-slate-900 p-6 text-center text-white shadow-[0_24px_70px_-15px_rgba(34,197,94,0.45)] sm:max-w-md sm:p-7"
          >
            {/* Top ambient emerald glow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 left-1/2 h-40 w-40 -translate-x-1/2 rounded-full bg-green-500/30 blur-3xl"
            />

            {/* Top controls: replay / mute / close */}
            <div className="relative z-10 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => launchFireworks(!muted)}
                  aria-label="إعادة المفرقعات"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-slate-800/80 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setMuted((prev) => !prev)}
                  aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-slate-800/80 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white"
                >
                  {muted ? (
                    <VolumeX className="h-4 w-4" />
                  ) : (
                    <Volume2 className="h-4 w-4 text-green-400" />
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-slate-800/80 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Celebration icon */}
            <motion.div
              initial={{ rotate: -14, scale: 0.7 }}
              animate={{ rotate: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 400, damping: 16, delay: 0.08 }}
              className="relative z-10 mx-auto mt-3 flex h-16 w-16 items-center justify-center rounded-2xl border border-green-400/50 bg-green-500/15 text-green-400 shadow-[0_0_28px_-4px_rgba(57,255,20,0.55)]"
            >
              <PartyPopper className="h-8 w-8" />
            </motion.div>

            {/* Title & concise line */}
            <h3
              id="first-week-celebration-title"
              className="font-display relative z-10 mt-4 text-2xl font-black text-white sm:text-3xl"
            >
              {title || 'مبروك! أنهيت أسبوعك الأول'}
            </h3>
            <p className="relative z-10 mt-2 text-xs leading-6 text-slate-300 sm:text-sm">
              {subtitle || 'انطلاقة رائعة! هديتك كود خصم من متجر MOFIT.'}
            </p>
            {discountLabel && (
              <span className="relative z-10 mt-2 inline-flex rounded-lg bg-green-500/20 px-3 py-1 text-xs font-black text-green-300">
                {discountLabel}
              </span>
            )}

            {hideCouponCode ? (
              <div className="relative z-10 mt-4 rounded-2xl border border-amber-300/35 bg-slate-950/90 px-4 py-3.5 text-center">
                <p className="text-xs font-black text-amber-300">
                  {progressNote || 'تبقى 8 دراهم لفتح كود الكوبون الأول (10 دراهم)'}
                </p>
                <p className="mt-1 text-[11px] font-medium text-slate-400">
                  يظهر كود الكوبون تلقائياً داخل محطته عند بلوغ 10 دراهم.
                </p>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="relative z-10 mt-4 flex min-h-[50px] w-full cursor-pointer items-center justify-between rounded-2xl border border-dashed border-green-400/70 bg-slate-950 px-4 transition-all hover:bg-slate-950/80 active:scale-[0.98]"
              >
                <span className="font-mono text-lg font-black tracking-widest text-green-400">
                  {activeCode}
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-200">
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-green-400" />
                      تم النسخ
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      نسخ الكود
                    </>
                  )}
                </span>
              </button>
            )}

            {/* Actions */}
            <div className="relative z-10 mt-4 flex flex-col gap-2">
              <a
                href={MOFIT_STORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border-b-4 border-green-700 bg-green-500 text-sm font-black text-slate-950 shadow-lg shadow-green-500/25 transition-all hover:bg-green-400 active:translate-y-[2px] active:border-b-2"
              >
                <ShoppingBag className="h-4 w-4 shrink-0" />
                <span>تسوق مستلزمات الجري</span>
              </a>

              <button
                type="button"
                onClick={onClose}
                className="flex h-11 w-full cursor-pointer items-center justify-center rounded-xl text-xs font-bold text-slate-400 transition-colors hover:bg-slate-800/70 hover:text-white"
              >
                متابعة برنامجي
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
