'use client';

import Link from 'next/link';
import { ReactNode } from 'react';
import { COAT_PRESETS, type Horse, type HorseEvent } from '@/lib/types';
import { Badge, span, Table } from './ui';


export const coatLabel = (coat: Horse['coatPreset']) =>
  COAT_PRESETS.find((c) => c.value === coat)?.label ?? coat;

/** One line on what an event was, e.g. "Hay, 4 min 10 s". */
export function describeEvent(event: HorseEvent): string {
  const d = event.data as Record<string, string | number>;
  const length = event.endedAt
    ? span((Date.parse(event.endedAt) - Date.parse(event.startedAt)) / 1000)
    : 'still going';
  switch (event.kind) {
    case 'drink':
      return `Drinking, ${length}`;
    case 'feed':
      return `${d.name}, ${length}`;
    case 'activity':
      return `${d.name} (${d.location ?? d.place})`;
    case 'posture':
      return String(d.posture).replace('_', ' ');
    case 'care':
      return d.note ? `${d.task}: ${d.note}` : String(d.task);
    case 'away':
      return 'Out of the stall';
  }
}

/** The horse's 3D coat, cropped to the horse in its stall picture. */
export function CoatThumb({ coat, size = 36 }: { coat: Horse['coatPreset']; size?: number }) {
  return (
    <span
      aria-hidden
      className="block shrink-0 rounded-[9px] bg-surface-high ring-1 ring-inset ring-white/5"
      style={{
        width: size,
        height: size,
        backgroundImage: `url(/coats/${coat}.jpg)`,
        backgroundSize: '520% auto',
        backgroundPosition: '45.5% 50%',
      }}
    />
  );
}

/** A table of horses, each linking to its page, with an optional action. */
export function HorseRows({
  horses,
  showOwner,
  action,
}: {
  horses: Horse[];
  showOwner?: boolean;
  action?: (horse: Horse) => ReactNode;
}) {
  const head = ['Horse', 'Stall', '3D coat', ...(showOwner ? ['Owner'] : [])];
  if (action) head.push('');
  return (
    <Table head={head} bare>
      {horses.map((horse) => (
        <tr key={horse.id}>
          <td className="px-4 py-2.5">
            <Link href={`/horses/${horse.id}`} className="group flex items-center gap-3">
              <CoatThumb coat={horse.coatPreset} />
              <span>
                <span className="block font-serif text-base leading-tight group-hover:text-gold">
                  {horse.name}
                </span>
                <span className="block text-xs text-outline">
                  {[horse.breed, horse.age ? `${horse.age} yrs` : null].filter(Boolean).join(' · ')}
                </span>
              </span>
            </Link>
          </td>
          <td className="px-4 py-2.5 font-mono text-[13px]">
            {horse.stall?.code ?? <span className="text-outline">—</span>}
          </td>
          <td className="px-4 py-2.5 text-muted">{coatLabel(horse.coatPreset)}</td>
          {showOwner && (
            <td className="px-4 py-2.5">
              {horse.owner ? (
                <Link href={`/users/${horse.owner.id}`} className="hover:text-gold">
                  {horse.owner.fullName}
                </Link>
              ) : (
                <Badge>Unassigned</Badge>
              )}
            </td>
          )}
          {action && <td className="px-4 py-2.5 text-right">{action(horse)}</td>}
        </tr>
      ))}
    </Table>
  );
}
