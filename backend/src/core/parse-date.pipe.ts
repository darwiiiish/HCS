import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { DateTime } from 'luxon';

/**
 * A YYYY-MM-DD route or query parameter. Absent stays undefined, so it suits
 * optional query parameters too.
 */
@Injectable()
export class ParseDatePipe implements PipeTransform<string | undefined, string | undefined> {
  transform(value: string | undefined): string | undefined {
    if (value === undefined || value === '') return undefined;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !DateTime.fromISO(value).isValid) {
      throw new BadRequestException('Dates are YYYY-MM-DD');
    }
    return value;
  }
}
