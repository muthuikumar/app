import { Star } from 'lucide-react';

export const Stars = ({ count, size = 16, animate = false, testid }: { count: number; size?: number; animate?: boolean; testid?: string }) => (
  <div className="flex items-center gap-0.5" data-testid={testid} data-stars={count}>
    {[0, 1, 2].map((i) => (
      <Star
        key={i}
        className={`${animate ? 'anim-star' : ''} ${i < count ? 'fill-amber-400 text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,.6)]' : 'text-line'}`}
        style={{ width: size, height: size, animationDelay: animate ? `${0.25 + i * 0.18}s` : undefined }}
        strokeWidth={2}
      />
    ))}
  </div>
);
