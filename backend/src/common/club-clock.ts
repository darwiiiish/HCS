import { Injectable } from '@nestjs/common';
import { DateTime } from 'luxon';
import { AppConfig } from '../config/app-config';

/** A calendar day at the club, and the instants it runs between. */
export interface ClubDay {
  /** YYYY-MM-DD in the club's timezone. */
  date: string;
  start: Date;
  end: Date;
}

/**
 * A horse's "day" is the club's calendar day, not UTC's, so every boundary
 * goes through the club timezone (CLUB_TIMEZONE).
 */
@Injectable()
export class ClubClock {
  constructor(private readonly config: AppConfig) {}

  get zone(): string {
    return this.config.clubTimezone;
  }

  /** The club day [date] (YYYY-MM-DD), or today's when omitted. */
  day(date?: string): ClubDay {
    const start = date
      ? DateTime.fromISO(date, { zone: this.zone }).startOf('day')
      : DateTime.now().setZone(this.zone).startOf('day');
    if (!start.isValid) throw new Error(`Invalid date ${date}`);
    return {
      date: start.toISODate()!,
      start: start.toJSDate(),
      end: start.plus({ days: 1 }).toJSDate(),
    };
  }

  /** The club day [instant] falls on. */
  dayOf(instant: Date): ClubDay {
    return this.day(DateTime.fromJSDate(instant).setZone(this.zone).toISODate()!);
  }

  /** The club day before today. */
  yesterday(): ClubDay {
    const today = DateTime.now().setZone(this.zone).startOf('day');
    return this.day(today.minus({ days: 1 }).toISODate()!);
  }
}
