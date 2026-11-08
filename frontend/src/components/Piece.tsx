import { Lock } from 'lucide-react';
import type { PieceId } from '../engine/types';

interface Props { id: PieceId; w: number; h: number; locked?: boolean; showLabel?: boolean }

/** Fills its parent box; draws the coloured block with its unit-cell seams. */
export const PieceBody = ({ id, w, h, locked, showLabel = true }: Props) => (
  <div className={`piece piece-${id} absolute inset-0 overflow-hidden`}>
    <div
      className="absolute inset-0"
      style={{
        backgroundImage: 'linear-gradient(to right, rgba(0,0,0,.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,.14) 1px, transparent 1px)',
        backgroundSize: `${100 / w}% ${100 / h}%`,
      }}
    />
    {showLabel && (
      <span className="absolute inset-0 flex items-center justify-center font-display text-[clamp(10px,3vw,18px)] font-extrabold opacity-80">{id}</span>
    )}
    {locked && <Lock className="absolute right-1 top-1 h-3 w-3 opacity-80" strokeWidth={3} />}
  </div>
);

export const PieceMini = ({ id, w, h, cell }: { id: PieceId; w: number; h: number; cell: number }) => (
  <div className="relative" style={{ width: w * cell, height: h * cell }}>
    <PieceBody id={id} w={w} h={h} showLabel={false} />
  </div>
);
