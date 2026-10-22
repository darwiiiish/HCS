import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../core/prisma.service';
import { dateColumn } from '../reports/report.dto';
import { reportReadyText, variantOf } from './push-text';
import { PushService } from './push.service';

/**
 * Tells owners their horse's daily report is ready, once the nightly job has
 * filed it: once per report, however often it is rebuilt afterwards.
 */
@Injectable()
export class ReportAlerts {
  private readonly logger = new Logger(ReportAlerts.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushService,
  ) {}

  /** Tells each owner with a phone of their horse's report for [date]; how many were told. */
  async announce(date: string): Promise<number> {
    const reports = await this.prisma.dailyReport.findMany({
      where: {
        date: dateColumn(date),
        notifiedAt: null,
        horse: { owner: { isActive: true, pushDevices: { some: {} } } },
      },
      include: { horse: { select: { id: true, name: true, ownerId: true, coatPreset: true } } },
    });
    let told = 0;
    for (const report of reports) {
      const { horse } = report;
      if (!horse.ownerId) continue;
      // Claimed first, so a second copy of the API running this skips it.
      const { count } = await this.prisma.dailyReport.updateMany({
        where: { id: report.id, notifiedAt: null },
        data: { notifiedAt: new Date() },
      });
      if (!count) continue;
      const sent = await this.push.toUser(
        horse.ownerId,
        (language) =>
          reportReadyText(horse.name, date, language, variantOf(horse.id, date, 'report')),
        { type: 'report', horseId: horse.id, date },
        horse.coatPreset,
      );
      if (sent) told++;
    }
    if (reports.length) this.logger.log(`Told ${told} owners of ${date}'s reports`);
    return told;
  }
}
