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
  const head = ['Horse', '3D coat', 'Stall', ...(showOwner ? ['Owner'] : [])];
  if (action) head.push('');
  return (
    <Table head={head}>
      {horses.map((horse) => (
        <tr key={horse.id} className="hover:bg-surface-low">
          <td className="px-4 py-3">
            <Link href={`/horses/${horse.id}`} className="font-semibold hover:text-gold">
              {horse.name}
            </Link>
            <p className="text-xs text-muted">{horse.breed}</p>
          </td>
          <td className="px-4 py-3">
            <span className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/coats/${horse.coatPreset}.jpg`}
                alt=""
                className="h-8 w-10 rounded-md object-cover object-[50%_35%]"
              />
              {coatLabel(horse.coatPreset)}
            </span>
          </td>
          <td className="px-4 py-3">{horse.stall?.code ?? <span className="text-outline">—</span>}</td>
          {showOwner && (
            <td className="px-4 py-3">
              {horse.owner ? (
                <Link href={`/users/${horse.owner.id}`} className="hover:text-gold">
                  {horse.owner.fullName}
                </Link>
              ) : (
                <Badge>Unassigned</Badge>
              )}
            </td>
          )}
          {action && <td className="px-4 py-3 text-right">{action(horse)}</td>}
        </tr>
      ))}
    </Table>
  );
}
