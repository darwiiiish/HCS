'use client';

import { useState } from 'react';
import { HorseFormModal } from '@/components/horse-form';
import { HorseRows } from '@/components/horse-rows';
import { Button, Empty, ErrorText, Input, Loading, PageHeader } from '@/components/ui';
import { useHorses } from '@/lib/queries';

export default function HorsesPage() {
  const horses = useHorses();
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState('');

  const term = search.trim().toLowerCase();
  const shown = horses.data?.filter(
    (horse) =>
      !term ||
      [horse.name, horse.breed, horse.stall?.code, horse.owner?.fullName]
        .filter(Boolean)
        .some((text) => text!.toLowerCase().includes(term)),
  );

  return (
    <>
      <PageHeader
        title="Horses"
        subtitle="Every horse at the club, who owns it and where it stands."
        actions={
          <Button variant="primary" onClick={() => setAdding(true)}>
            New horse
          </Button>
        }
      />
      <Input
        placeholder="Search by name, breed, stall or owner"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="mb-4 max-w-sm"
      />
      <ErrorText error={horses.error} />
      {horses.isPending ? (
        <Loading />
      ) : shown?.length ? (
        <HorseRows horses={shown} showOwner />
      ) : (
        <Empty>No horses{term ? ' match that search' : ' yet'}.</Empty>
      )}
      {adding && <HorseFormModal onClose={() => setAdding(false)} />}
    </>
  );
}
