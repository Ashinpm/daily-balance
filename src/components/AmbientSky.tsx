import { useMemo } from 'react';
import { ACCENT_OPTIONS, type AccentColor, type ThemeMode } from '../types';

export interface AmbientSkyProps {
  theme: ThemeMode;
  accent: AccentColor;
  enabled: boolean;
}

interface StarDef {
  id: number;
  left: number;
  top: number;
  size: number;
  duration: number;
  delay: number;
  minOpacity: number;
  maxOpacity: number;
  tinted: boolean;
}

// Deterministic pseudo-random generator so stars never jump on re-renders
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function buildStars(count: number): StarDef[] {
  const rand = seededRandom(20261226);
  const stars: StarDef[] = [];
  for (let i = 0; i < count; i++) {
    const depth = rand();
    const size = depth > 0.9 ? 2.4 : depth > 0.65 ? 1.8 : 1.15;
    stars.push({
      id: i,
      left: Math.round(rand() * 10000) / 100,
      top: Math.round(rand() * 10000) / 100,
      size,
      duration: Math.round((3.2 + rand() * 5.2) * 10) / 10,
      delay: Math.round(rand() * 60) / 10,
      minOpacity: Math.round((0.12 + rand() * 0.22) * 100) / 100,
      maxOpacity: Math.round((0.55 + depth * 0.42) * 100) / 100,
      tinted: rand() > 0.8,
    });
  }
  return stars;
}

export function AmbientSky({ theme, accent, enabled }: AmbientSkyProps) {
  const stars = useMemo(() => buildStars(84), []);
  const accentOption = useMemo(
    () => ACCENT_OPTIONS.find((opt) => opt.id === accent) ?? ACCENT_OPTIONS[0],
    [accent]
  );

  if (!enabled) {
    return null;
  }

  const isAmoled = theme === 'amoled';

  return (
    <div
      aria-hidden="true"
      className="db-ambient-layer pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {isAmoled ? (
        <>
          {/* Faint accent-tinted nebula mist along corners */}
          <div
            className="db-ambient-anim absolute -top-32 -left-24 h-[440px] w-[440px] rounded-full blur-[110px]"
            style={{
              background: `radial-gradient(circle, rgba(${accentOption.rgb}, 0.16) 0%, transparent 72%)`,
              animation: 'db-float-orb 18s ease-in-out infinite',
            }}
          />
          <div
            className="db-ambient-anim absolute -right-28 -bottom-32 h-[480px] w-[480px] rounded-full blur-[120px]"
            style={{
              background: `radial-gradient(circle, rgba(${accentOption.rgb}, 0.12) 0%, transparent 72%)`,
              animation: 'db-float-orb 22s ease-in-out -7s infinite',
            }}
          />

          {/* Delicate twinkling starfield */}
          {stars.map((star) => (
            <span
              key={star.id}
              className="db-ambient-anim absolute rounded-full"
              style={
                {
                  left: `${star.left}%`,
                  top: `${star.top}%`,
                  width: `${star.size}px`,
                  height: `${star.size}px`,
                  backgroundColor: star.tinted ? accentOption.amoled : '#F4F4F5',
                  boxShadow:
                    star.size > 2
                      ? `0 0 ${star.size * 3}px rgba(${star.tinted ? accentOption.rgb : '255, 255, 255'}, 0.55)`
                      : undefined,
                  ['--star-min' as string]: String(star.minOpacity),
                  ['--star-max' as string]: String(star.maxOpacity),
                  animation: `db-twinkle ${star.duration}s ease-in-out ${star.delay}s infinite`,
                } as React.CSSProperties
              }
            />
          ))}

          {/* Occasional delicate shooting star */}
          <span
            className="db-ambient-anim absolute top-[14%] left-[78%] h-[1.5px] w-28 rounded-full"
            style={{
              background: `linear-gradient(90deg, rgba(${accentOption.rgb}, 0), rgba(255, 255, 255, 0.92), rgba(${accentOption.rgb}, 0.4))`,
              boxShadow: `0 0 8px rgba(${accentOption.rgb}, 0.55)`,
              animation: 'db-shoot 12s ease-out 2.5s infinite',
              transformOrigin: 'right center',
            }}
          />
          <span
            className="db-ambient-anim absolute top-[32%] left-[92%] h-[1px] w-20 rounded-full"
            style={{
              background: `linear-gradient(90deg, rgba(${accentOption.rgb}, 0), rgba(255, 255, 255, 0.8), rgba(${accentOption.rgb}, 0.35))`,
              animation: 'db-shoot 16s ease-out 9.5s infinite',
              transformOrigin: 'right center',
            }}
          />
        </>
      ) : (
        <>
          {/* Clean White subtle daylight aurora/mist orbs */}
          <div
            className="db-ambient-anim absolute -top-28 -left-24 h-[460px] w-[460px] rounded-full blur-[110px]"
            style={{
              background: `radial-gradient(circle, rgba(${accentOption.rgb}, 0.14) 0%, transparent 72%)`,
              animation: 'db-float-orb 19s ease-in-out infinite',
            }}
          />
          <div
            className="db-ambient-anim absolute top-[28%] -right-24 h-[420px] w-[420px] rounded-full blur-[120px]"
            style={{
              background: `radial-gradient(circle, rgba(${accentOption.rgb}, 0.10) 0%, transparent 74%)`,
              animation: 'db-float-orb 24s ease-in-out -8s infinite',
            }}
          />
          <div
            className="db-ambient-anim absolute -bottom-28 left-[30%] h-[380px] w-[380px] rounded-full blur-[110px]"
            style={{
              background: `radial-gradient(circle, rgba(${accentOption.rgb}, 0.08) 0%, transparent 72%)`,
              animation: 'db-drift 20s ease-in-out infinite',
            }}
          />
        </>
      )}
    </div>
  );
}
