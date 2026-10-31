import { Controller, Get } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { AppConfig } from './core/app-config';
import { Public } from './core/decorators';

/** What one platform's app is told about its own build. */
export interface AppVersionDto {
  /** The oldest build that may still run; older ones must update. */
  minBuild: number;
  /** The app's store page, for the Update button. */
  storeUrl: string;
}

/**
 * Which builds of the app may still run, asked by the app when it opens and
 * when it comes back to the front, before anyone signs in: an older build
 * shows only a page asking to update (MIN_APP_BUILD_IOS, _ANDROID).
 */
@Public()
@SkipThrottle()
@Controller('app/version')
export class AppVersionController {
  constructor(private readonly config: AppConfig) {}

  @Get()
  version(): { ios: AppVersionDto; android: AppVersionDto } {
    const min = this.config.minAppBuild;
    const urls = this.config.appStoreUrls;
    return {
      ios: { minBuild: min.ios, storeUrl: urls.ios },
      android: { minBuild: min.android, storeUrl: urls.android },
    };
  }
}
