import { AnimatePresence, motion } from 'motion/react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Project } from '../../types/project'
import { useCountdown } from '../../hooks/useCountdown'
import { EASE_PREMIUM, slideVariants, useCarousel } from '../../lib/motion'
import { useTranslation } from 'react-i18next'

interface ProjectCountdownSliderProps {
  projects: Project[]
}

function TimeBlock({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1.5 backdrop-blur-sm">
      <span className="text-lg font-bold tabular-nums text-white">{String(value).padStart(2, '0')}</span>
      <span className="text-[9px] tracking-wide text-white/60 uppercase">{label}</span>
    </div>
  )
}

export function ProjectCountdownSlider({ projects }: ProjectCountdownSliderProps) {
  const { t } = useTranslation()
  const { index, direction, goBy, goTo } = useCarousel(projects.length)
  const project = projects[index]
  const countdown = useCountdown(project?.dueDate ?? null)

  if (!project) {
    return (
      <div className="flex h-[220px] items-center justify-center rounded-2xl border border-line bg-white text-sm text-slate-400">
        {t('countdown.noProjects')}
      </div>
    )
  }

  return (
    <div className="relative h-[220px] overflow-hidden rounded-2xl shadow-[0px_16px_36px_8px_rgba(0,0,0,0.25)]">
      <AnimatePresence mode="wait" initial={false} custom={direction}>
        <motion.div
          key={project.id}
          custom={direction}
          variants={slideVariants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: 0.35, ease: EASE_PREMIUM }}
          className="absolute inset-0 flex flex-col justify-between bg-cover bg-center p-5"
          style={project.image ? { backgroundImage: `url(${project.image})` } : { background: project.coverGradient }}
        >
          <div className="absolute inset-0 bg-black/35" aria-hidden />

          <div className="relative flex items-start justify-between">
            <div className="min-w-0">
              <p className="text-xs font-medium tracking-wide text-white/60 uppercase">{t('countdown.title')}</p>
              <p className="mt-0.5 truncate text-sm font-semibold text-white">{project.name}</p>
            </div>
            {projects.length > 1 && (
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => goBy(-1)}
                  aria-label={t('countdown.previous')}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
                >
                  <ChevronLeft size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => goBy(1)}
                  aria-label={t('countdown.next')}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            )}
          </div>

          <div className="relative">
            {countdown.isPast ? (
              <p className="text-sm font-medium text-white/80">{t('countdown.passed')}</p>
            ) : (
              <div className="flex items-end gap-2">
                {countdown.days > 0 && <TimeBlock value={countdown.days} label={t('countdown.days')} />}
                <TimeBlock value={countdown.hours} label={t('countdown.hours')} />
                <TimeBlock value={countdown.minutes} label={t('countdown.minutes')} />
                <TimeBlock value={countdown.seconds} label={t('countdown.seconds')} />
              </div>
            )}

            {projects.length > 1 && (
              <div className="mt-3 flex gap-1.5">
                {projects.map((p, i) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => goTo(i)}
                    aria-label={t('countdown.show', { name: p.name })}
                    className={`h-1.5 rounded-full transition-all ${
                      i === index ? 'w-5 bg-white' : 'w-1.5 bg-white/40 hover:bg-white/60'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
