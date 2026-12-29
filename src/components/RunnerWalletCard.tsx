import {
  Check,
  ChevronDown,
  Copy,
  Gift,
  Lock,
  ShoppingBag,
  Sparkles,
  TicketPercent,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { MOFIT_STORE_URL } from '../lib/storeConfig';
import { formatMad } from '../types/coupons';
import type {
  RewardCoupon,
  RunnerWalletSummary,
  WalletRewardConfig,
} from '../types/coupons';

interface RunnerWalletCardProps {
  wallet: RunnerWalletSummary;
  config: WalletRewardConfig;
  milestone1Coupon?: RewardCoupon;
  milestone2Coupon?: RewardCoupon;
}

export default function RunnerWalletCard({
  wallet,
  config,
  milestone1Coupon,
  milestone2Coupon,
}: RunnerWalletCardProps) {
  const [showSchedule, setShowSchedule] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'m1' | 'm2' | null>(null);

  const { currentWeek } = wallet;
  const remainingInWeek = Math.max(
    0,
    currentWeek.totalSessions - currentWeek.completedSessions
  );

  const station1Target = Math.min(10, wallet.totalCapMad / 2);
  const station2Target = wallet.totalCapMad;
  const station1Unlocked = wallet.earnedMad >= station1Target;
  const station2Unlocked = wallet.earnedMad >= station2Target;

  const remainingToStation1 = Math.max(
    0,
    Math.round((station1Target - wallet.earnedMad) * 100) / 100
  );
  const remainingToStation2 = Math.max(
    0,
    Math.round((station2Target - wallet.earnedMad) * 100) / 100
  );

  const station1Code = milestone1Coupon?.code || 'MOFIT10';
  const station2Code = milestone2Coupon?.code || 'MOFIT20';

  const handleCopy = async (key: 'm1' | 'm2', code: string) => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const temp = document.createElement('textarea');
      temp.value = code;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 2500);
  };

  const stations = [
    {
      key: 'm1' as const,
      title: 'المحطة الأولى',
      subtitle: 'كود كوبون 10 دراهم',
      target: station1Target,
      remaining: remainingToStation1,
      unlocked: station1Unlocked,
      code: station1Code,
      discount: milestone1Coupon?.discountLabel || '10 دراهم',
    },
    {
      key: 'm2' as const,
      title: 'المحطة الأخيرة',
      subtitle: 'كود كوبون 10 دراهم الثاني',
      target: station2Target,
      remaining: remainingToStation2,
      unlocked: station2Unlocked,
      code: station2Code,
      discount: milestone2Coupon?.discountLabel || '10 دراهم',
    },
  ];

  return (
    <section className="no-print relative overflow-hidden rounded-3xl border border-green-500/30 bg-slate-950 p-4 text-white shadow-xl sm:p-5">
      {/* Subtle ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-16 -top-16 h-44 w-44 rounded-full bg-green-500/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-20 right-8 h-40 w-40 rounded-full bg-amber-400/10 blur-3xl"
      />

      <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        {/* Right: Live MAD Balance + Points */}
        <div className="flex items-start gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-300/35 bg-gradient-to-br from-amber-400/20 to-green-500/20 text-amber-300 shadow-[0_0_24px_-6px_rgba(251,191,36,0.55)]">
            <Wallet className="h-6 w-6" />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-300">
                رصيد الإكمال بالدرهم المغربي
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-400/15 px-2 py-0.5 text-[10px] font-black text-amber-200">
                <Sparkles className="h-3 w-3" />
                {wallet.earnedPoints} نقطة
              </span>
            </div>

            <div className="mt-1 flex flex-wrap items-baseline gap-2">
              <span className="font-mono text-3xl font-black tracking-tight text-green-400 tabular-nums sm:text-4xl">
                {formatMad(wallet.earnedMad)}
              </span>
              <span className="text-sm font-black text-white">درهم</span>
              <span className="text-xs font-semibold text-slate-400 tabular-nums">
                من أصل {formatMad(wallet.totalCapMad)} درهم (3 أشهر)
              </span>
            </div>

            {/* Active week status message */}
            <p className="mt-1.5 text-xs font-semibold leading-5 text-slate-300">
              {currentWeek.unlocked ? (
                <span className="inline-flex items-center gap-1 text-green-300">
                  <Check className="h-3.5 w-3.5 shrink-0" />
                  أُضيفت قيمة الأسبوع {currentWeek.globalWeek} (+
                  {formatMad(currentWeek.valueMad)} د.م) إلى رصيدك.
                </span>
              ) : currentWeek.totalSessions > 0 ? (
                <>
                  قيمة الأسبوع {currentWeek.globalWeek}:{' '}
                  <strong className="font-black text-amber-300">
                    +{formatMad(currentWeek.valueMad)} درهم
                  </strong>{' '}
                  ({currentWeek.points} نقطة) — متبقي{' '}
                  <strong className="text-white">
                    {remainingInWeek === 1
                      ? 'حصة واحدة'
                      : remainingInWeek === 2
                      ? 'حصتان'
                      : `${remainingInWeek} حصص`}
                  </strong>{' '}
                  لإضافتها لرصيدك.
                </>
              ) : (
                <>
                  أتمم أسابيع برنامجك لفتح كوبونَي 10 دراهم في المحطتين.
                </>
              )}
            </p>
          </div>
        </div>

        {/* Left: Actions */}
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row md:min-w-[205px] md:flex-col">
          <a
            href={MOFIT_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border-b-4 border-green-700 bg-green-500 px-4 text-xs font-black text-slate-950 shadow-md shadow-green-500/20 transition-all hover:bg-green-400 active:translate-y-[2px] active:border-b-2"
          >
            <ShoppingBag className="h-4 w-4 shrink-0" />
            <span>متجر MOFIT</span>
          </a>

          <button
            type="button"
            onClick={() => setShowSchedule((prev) => !prev)}
            className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/90 px-3 text-[11px] font-bold text-slate-300 transition-colors hover:border-green-500/50 hover:text-white"
          >
            <Gift className="h-3.5 w-3.5 text-amber-300" />
            <span>تفاصيل الأسابيع الـ12</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-200 ${
                showSchedule ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {/* Progress bar with 2 Coupon Milestone Station Markers */}
      <div className="relative z-10 mt-5">
        <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold">
          <span className="text-slate-400">
            مُنجَز: {wallet.completedWeeksCount} من {wallet.totalWeeksInJourney} أسبوعاً
          </span>
          <span className="font-mono text-green-400 tabular-nums">
            {wallet.progressPct}%
          </span>
        </div>

        <div className="relative h-3 w-full rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-l from-amber-300 via-emerald-400 to-green-500 shadow-[0_0_12px_rgba(34,197,94,0.65)] transition-all duration-500"
            style={{ width: `${wallet.progressPct}%` }}
          />

          {/* Station 1 marker at 50% (10 DH) — positioned from right in RTL */}
          <span
            aria-hidden="true"
            className={`absolute right-1/2 top-1/2 flex h-5 w-5 -translate-y-1/2 translate-x-1/2 items-center justify-center rounded-full border-2 text-[9px] font-black transition-all ${
              station1Unlocked
                ? 'border-slate-950 bg-green-400 text-slate-950 shadow-[0_0_12px_rgba(74,222,128,0.85)]'
                : 'border-amber-300/70 bg-slate-950 text-amber-300'
            }`}
          >
            {station1Unlocked ? <Check className="h-3 w-3" /> : '1'}
          </span>

          {/* Station 2 marker at 100% (20 DH) — left edge in RTL */}
          <span
            aria-hidden="true"
            className={`absolute left-0 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full border-2 text-[9px] font-black transition-all ${
              station2Unlocked
                ? 'border-slate-950 bg-amber-300 text-slate-950 shadow-[0_0_14px_rgba(251,191,36,0.9)]'
                : 'border-amber-300/70 bg-slate-950 text-amber-300'
            }`}
          >
            {station2Unlocked ? <Check className="h-3 w-3" /> : '2'}
          </span>
        </div>

        <div className="mt-1.5 flex items-center justify-between text-[10px] font-bold text-slate-400">
          <span>0 د.م</span>
          <span className={station1Unlocked ? 'text-green-400' : 'text-amber-300'}>
            المحطة 1: {formatMad(station1Target)} د.م
          </span>
          <span className={station2Unlocked ? 'text-amber-300' : 'text-amber-200/80'}>
            المحطة 2: {formatMad(station2Target)} د.م
          </span>
        </div>
      </div>

      {/* Two Coupon Milestone Station Cards (Locked until 10 DH / 20 DH) */}
      <div className="relative z-10 mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {stations.map((st) => (
          <div
            key={st.key}
            className={`rounded-2xl border p-3.5 transition-all ${
              st.unlocked
                ? 'border-green-400/60 bg-gradient-to-l from-green-500/15 to-emerald-950/60 shadow-[0_0_24px_-10px_rgba(34,197,94,0.6)]'
                : 'border-slate-800 bg-slate-900/80'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    st.unlocked
                      ? 'bg-green-500/20 text-green-300'
                      : 'bg-slate-800 text-amber-300'
                  }`}
                >
                  {st.unlocked ? (
                    <TicketPercent className="h-5 w-5" />
                  ) : (
                    <Lock className="h-4 w-4" />
                  )}
                </span>
                <div>
                  <p className="text-xs font-black text-white">
                    {st.title} —{' '}
                    <span className={st.unlocked ? 'text-green-300' : 'text-amber-300'}>
                      {formatMad(st.target)} د.م
                    </span>
                  </p>
                  <p className="text-[11px] font-medium text-slate-400">
                    {st.subtitle}
                  </p>
                </div>
              </div>

              <span
                className={`shrink-0 rounded-lg px-2 py-0.5 text-[10px] font-black ${
                  st.unlocked
                    ? 'bg-green-400/20 text-green-300'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {st.unlocked ? 'مفتوح' : 'مقفل'}
              </span>
            </div>

            {st.unlocked ? (
              <button
                type="button"
                onClick={() => void handleCopy(st.key, st.code)}
                className="mt-3 flex min-h-[42px] w-full cursor-pointer items-center justify-between rounded-xl border border-dashed border-green-400/70 bg-slate-950 px-3.5 transition-all hover:bg-slate-900 active:scale-[0.98]"
              >
                <span className="font-mono text-sm font-black tracking-widest text-green-400">
                  {st.code}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-200">
                  {copiedKey === st.key ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-green-400" />
                      تم النسخ
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      نسخ الكود
                    </>
                  )}
                </span>
              </button>
            ) : (
              <div className="mt-3 flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2.5 text-[11px]">
                <span className="font-semibold text-slate-400">
                  يظهر الكود عند بلوغ {formatMad(st.target)} د.م
                </span>
                <span className="font-mono font-black text-amber-300 tabular-nums">
                  متبقي {formatMad(st.remaining)} د.م
                </span>
              </div>
            )}
          </div>
        ))}
      </div>

      <p className="relative z-10 mt-3 text-[11px] font-medium text-slate-400">
        {config.storeNote}
      </p>

      {/* Collapsible 12-week value grid */}
      {showSchedule && (
        <div className="relative z-10 mt-4 border-t border-slate-800 pt-4">
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
            {wallet.weeks.map((wk) => {
              const isCurrent = wk.globalWeek === currentWeek.globalWeek;
              const isBonusWeek = wk.globalWeek === 1 || wk.globalWeek === 12;

              return (
                <div
                  key={wk.globalWeek}
                  className={`rounded-xl border p-2.5 text-center transition-all ${
                    wk.unlocked
                      ? 'border-green-400/60 bg-green-500/15 text-green-200'
                      : isCurrent
                      ? 'border-amber-300/60 bg-amber-400/10 text-amber-100'
                      : isBonusWeek
                      ? 'border-slate-700 bg-slate-900/90 text-slate-200'
                      : 'border-slate-800 bg-slate-900/60 text-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-center gap-1 text-[10px] font-bold">
                    <span>الأسبوع {wk.globalWeek}</span>
                    {wk.unlocked && <Check className="h-3 w-3 text-green-400" />}
                  </div>
                  <div
                    className={`font-mono mt-1 text-sm font-black tabular-nums ${
                      wk.unlocked
                        ? 'text-green-300'
                        : isBonusWeek
                        ? 'text-amber-300'
                        : 'text-white'
                    }`}
                  >
                    {formatMad(wk.valueMad)} د.م
                  </div>
                  <div className="mt-0.5 text-[10px] opacity-75">
                    {wk.points} نقطة
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
