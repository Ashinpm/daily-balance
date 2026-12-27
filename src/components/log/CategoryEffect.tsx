import type { AreaKey } from '../../types';

export interface CategoryEffectProps {
  area: AreaKey;
  active: boolean;
  burstKey?: number;
  color: string;
  enabled?: boolean;
}

/**
 * Minimal, weather-pattern-like ambient effect layered inside each area card.
 * Respects both `prefers-reduced-motion` and `[data-ambient="off"]` via CSS.
 */
export function CategoryEffect({
  area,
  active,
  burstKey = 0,
  color,
  enabled = true,
}: CategoryEffectProps) {
  if (!enabled) return null;

  const opacity = active ? 1 : 0.42;

  return (
    <div
      key={`${area}-${burstKey}`}
      aria-hidden="true"
      className="db-ambient-layer pointer-events-none absolute inset-0 overflow-hidden rounded-2xl transition-opacity duration-500"
      style={{ opacity }}
    >
      {/* Subtle corner wash tinted to the category */}
      <div
        className="absolute -right-10 -top-10 h-32 w-32 rounded-full blur-2xl transition-opacity duration-500"
        style={{
          background: `radial-gradient(circle, ${color} 0%, transparent 70%)`,
          opacity: active ? 0.2 : 0.08,
        }}
      />

      {area === 'food' && (
        <div className="absolute right-3 bottom-1 flex items-end gap-2.5">
          {[0, 0.7, 1.35].map((delay, i) => (
            <span
              key={i}
              className="block rounded-full"
              style={{
                width: i === 1 ? '4px' : '3px',
                height: active ? (i === 1 ? '30px' : '22px') : '16px',
                background: `linear-gradient(to top, transparent, ${color}, transparent)`,
                opacity: active ? 0.42 : 0.18,
                animation: `db-steam ${3.2 + i * 0.45}s ease-in-out ${delay}s infinite`,
              }}
            />
          ))}
        </div>
      )}

      {area === 'gym' && (
        <svg
          className="absolute -right-4 -bottom-4 h-28 w-28"
          viewBox="0 0 120 120"
          fill="none"
        >
          {[22, 36, 50].map((r, i) => (
            <circle
              key={r}
              cx="92"
              cy="92"
              r={r}
              stroke={color}
              strokeWidth={i === 0 ? '2' : '1.4'}
              strokeOpacity={active ? 0.36 - i * 0.09 : 0.14 - i * 0.03}
              style={{
                transformOrigin: '92px 92px',
                animation: `db-pulse-arc ${2.4 + i * 0.5}s ease-out ${i * 0.35}s infinite`,
              }}
            />
          ))}
        </svg>
      )}

      {area === 'sleep' && (
        <>
          {[
            { top: '16%', right: '18%', size: 3, delay: '0s', dur: '2.8s' },
            { top: '34%', right: '9%', size: 2.5, delay: '0.8s', dur: '3.4s' },
            { top: '24%', right: '32%', size: 2, delay: '1.5s', dur: '3.1s' },
            { top: '52%', right: '14%', size: 2, delay: '0.4s', dur: '3.8s' },
          ].map((star, idx) => (
            <span
              key={idx}
              className="absolute rounded-full"
              style={{
                top: star.top,
                right: star.right,
                width: `${star.size}px`,
                height: `${star.size}px`,
                backgroundColor: color,
                boxShadow: `0 0 8px ${color}`,
                animation: `db-twinkle ${star.dur} ease-in-out ${star.delay}s infinite`,
              }}
            />
          ))}
          <div
            className="absolute -bottom-6 right-4 h-16 w-28 rounded-full blur-xl"
            style={{
              backgroundColor: color,
              opacity: active ? 0.14 : 0.05,
              animation: 'db-drift 7s ease-in-out infinite',
            }}
          />
        </>
      )}

      {area === 'screen' && (
        <svg
          className="absolute inset-x-0 bottom-0 h-10 w-full"
          viewBox="0 0 240 40"
          preserveAspectRatio="none"
          fill="none"
        >
          <path
            d="M0 24 Q 40 12, 80 24 T 160 24 T 240 24"
            stroke={color}
            strokeWidth="1.6"
            strokeOpacity={active ? 0.28 : 0.12}
            style={{ animation: 'db-wave 5.5s ease-in-out infinite' }}
          />
          <path
            d="M0 30 Q 45 20, 90 30 T 180 30 T 240 30"
            stroke={color}
            strokeWidth="1.2"
            strokeOpacity={active ? 0.2 : 0.08}
            style={{ animation: 'db-wave 6.5s ease-in-out 0.9s infinite' }}
          />
        </svg>
      )}

      {area === 'money' && (
        <>
          {[
            { left: '72%', bottom: '18%', size: 4, delay: '0s' },
            { left: '84%', bottom: '28%', size: 3, delay: '0.9s' },
            { left: '90%', bottom: '12%', size: 3.5, delay: '1.7s' },
          ].map((mote, i) => (
            <span
              key={i}
              className="absolute rounded-full"
              style={{
                left: mote.left,
                bottom: mote.bottom,
                width: `${mote.size}px`,
                height: `${mote.size}px`,
                backgroundColor: color,
                boxShadow: `0 0 10px ${color}`,
                opacity: active ? 0.45 : 0.2,
                animation: `db-sparkle ${3 + i * 0.5}s ease-in-out ${mote.delay}s infinite`,
              }}
            />
          ))}
        </>
      )}

      {area === 'mind' && (
        <div className="absolute inset-0">
          <div
            className="absolute -left-6 bottom-2 h-14 w-44 rounded-full blur-xl"
            style={{
              background: `linear-gradient(90deg, transparent, ${color}, transparent)`,
              opacity: active ? 0.18 : 0.07,
              animation: 'db-breeze 6.2s ease-in-out infinite',
            }}
          />
          <div
            className="absolute right-0 top-3 h-10 w-36 rounded-full blur-xl"
            style={{
              background: `linear-gradient(90deg, transparent, ${color}, transparent)`,
              opacity: active ? 0.15 : 0.05,
              animation: 'db-breeze 7.4s ease-in-out 1.4s infinite reverse',
            }}
          />
        </div>
      )}

      {area === 'work' && (
        <div className="absolute bottom-2.5 right-3.5 flex items-end gap-1.5">
          {[14, 22, 18, 28].map((h, i) => (
            <span
              key={i}
              className="block w-1.5 rounded-full"
              style={{
                height: `${active ? h : Math.round(h * 0.7)}px`,
                backgroundColor: color,
                opacity: active ? 0.34 : 0.14,
                transformOrigin: 'bottom',
                animation: `db-focus-bar ${2.2 + i * 0.35}s ease-in-out ${i * 0.25}s infinite`,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
