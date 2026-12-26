import { ChevronDown, Image as ImageIcon, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import bodyweightSquatsImg from '../assets/images/ex_bodyweight_squats_1798078720435.jpg';
import lateralSquatWalkImg from '../assets/images/ex_lateral_squat_walk_1798078722261.jpg';
import lungesImg from '../assets/images/ex_lunges_1798078720100.jpg';
import singleLegBridgeImg from '../assets/images/ex_single_leg_bridge_1798078720148.jpg';
import stepUpsImg from '../assets/images/ex_step_ups_1798078722217.jpg';
import { MOFIT_STORE_URL } from '../lib/storeConfig';
import type { StrengthExercise, StrengthExerciseId } from '../types/runz';

const EXERCISE_IMAGES: Record<StrengthExerciseId, string> = {
  bodyweight_squats: bodyweightSquatsImg,
  lunges: lungesImg,
  single_leg_bridge: singleLegBridgeImg,
  step_ups: stepUpsImg,
  lateral_squat_walk: lateralSquatWalkImg,
};

interface StrengthExercisesListProps {
  exercises: StrengthExercise[];
  loadNote?: string;
}

export default function StrengthExercisesList({
  exercises,
  loadNote,
}: StrengthExercisesListProps) {
  const [expandedId, setExpandedId] = useState<StrengthExerciseId | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const toggleExercise = (id: StrengthExerciseId) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="space-y-2.5">
      {loadNote && (
        <p className="text-[11px] font-medium text-slate-500">{loadNote}</p>
      )}

      <ul className="divide-y divide-slate-200/80">
        {exercises.map((ex, idx) => {
          const isOpen = expandedId === ex.id;
          const imgSrc = EXERCISE_IMAGES[ex.id];
          const hasFailed = Boolean(failedImages[ex.id]);

          return (
            <li key={ex.id} className="py-2.5 first:pt-0 last:pb-0">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-black text-slate-900">
                    {idx + 1}. {ex.nameAr}{' '}
                    <span className="font-mono text-[11px] font-medium text-slate-500">
                      ({ex.nameEn})
                    </span>
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-slate-600 tabular-nums">
                    {ex.sets} مجموعات × {ex.reps}
                    <span className="mx-1.5 text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    راحة {ex.rest}
                  </p>
                </div>

                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggleExercise(ex.id)}
                  className={`no-print inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold shadow-sm transition-all duration-150 active:translate-y-[1px] sm:min-h-[36px] sm:py-1.5 sm:text-[11px] ${
                    isOpen
                      ? 'border-b-2 border-slate-950 bg-slate-900 text-white hover:bg-slate-800 active:border-b'
                      : 'border border-slate-200 border-b-2 border-b-slate-300 bg-white text-slate-800 hover:border-green-500/60 hover:bg-green-50/40 active:border-b'
                  }`}
                >
                  <ImageIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>{isOpen ? 'إخفاء' : 'الصورة'}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>

              {isOpen && (
                <div className="mt-3 space-y-2 transition-opacity duration-200">
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    {imgSrc && !hasFailed ? (
                      <img
                        src={imgSrc}
                        alt={`${ex.nameAr} — ${ex.nameEn}`}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [ex.id]: true }))
                        }
                        className="mx-auto aspect-[4/3] w-full max-w-xs object-contain bg-[#f8fafc]"
                      />
                    ) : (
                      <div className="mx-auto flex aspect-[4/3] w-full max-w-xs flex-col items-center justify-center gap-1.5 bg-slate-100 text-slate-400">
                        <ImageIcon className="h-6 w-6" />
                        <span className="text-[11px] font-medium">{ex.nameAr}</span>
                      </div>
                    )}
                  </div>
                  <p className="text-[11px] font-medium text-slate-700">
                    {ex.cue}
                  </p>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <div className="border-t border-slate-200/80 pt-2.5">
        <a
          href={MOFIT_STORE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg text-[11px] font-bold text-green-700 transition-colors hover:text-green-600 hover:underline"
        >
          <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
          <span>تريد التدرج بوزن خفيف أو أشرطة مقاومة؟ تصفح متجر MOFIT</span>
        </a>
      </div>
    </div>
  );
}
