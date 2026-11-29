'use client';

import { useState } from 'react';
import { HorseFormModal } from '@/components/horse-form';
import { HorseRows } from '@/components/horse-rows';
import { Icon } from '@/components/icons';
import { Button, Empty, ErrorText, Loading, PageHeader, Panel, SearchInput } from '@/components/ui';
import { useHorses } from '@/lib/queries';

export default function HorsesPage() {
  const horses = useHorses();
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState('');

  const term = search.trim().toLowerCase();
  const shown = horses.data
    ?.filter(
      (horse) =>
        !term ||
        [horse.name, horse.breed, horse.stall?.code, horse.owner?.fullName]
          .filter(Boolean)
          .some((text) => text!.toLowerCase().includes(term)),
    )
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <PageHeader
        title="Horses"
        subtitle="Every horse at the club, who owns it and where it stands."
        actions={
          <Button variant="primary" onClick={() => setAdding(true)}>
            <Icon name="plus" size={16} />
            New horse
          </Button>
        }
      />
      <ErrorText error={horses.error} />
      <Panel
        title="All horses"
        meta={horses.data ? `${shown?.length ?? 0} of ${horses.data.length}` : undefined}
        actions={
          <SearchInput
            placeholder="Name, breed, stall or owner"
            aria-label="Search horses"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-72"
          />
        }
        flush
      >
        {horses.isPending ? (
          <Loading />
        ) : shown?.length ? (
          <HorseRows horses={shown} showOwner />
        ) : (
          <Empty>No horses{term ? ' match that search' : ' yet'}.</Empty>
        )}
      </Panel>
      {adding && <HorseFormModal onClose={() => setAdding(false)} />}
    </>
  );
}
