import Anthropic from '@anthropic-ai/sdk';
import {
  BadGatewayException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { VisionStatus } from '../cameras/camera.dto';
import { AppConfig } from '../core/app-config';
import { ClubClock } from '../core/club-clock';
import { PrismaService } from '../core/prisma.service';
import {
  agreement,
  contextText,
  SYSTEM_PROMPT,
  VERDICT_SCHEMA,
  VlmVerdict,
  Zone,
} from './vlm-prompt';

export type FrameType = 'image/jpeg' | 'image/png' | 'image/webp';

export interface VlmCheck {
  model: string;
  verdict: VlmVerdict;
  /** What the YOLO pipeline said when the frame was read. */
  yolo: VisionStatus | null;
  /** Per field: true agree, false disagree, null nothing to compare. */
  agrees: { posture: boolean | null; person: boolean | null; doing: boolean | null };
  /** The text sent with the frame, to see what the model was told. */
  context: string;
  usage: { inputTokens: number; outputTokens: number };
  latencyMs: number;
}

/**
 * The VLM check: an admin's frame from a stall camera, read by a Claude
 * vision model together with what the server knows about the stall, to
 * see whether a VLM gets the horse's behaviour right next to YOLO.
 */
@Injectable()
export class VlmService {
  private readonly log = new Logger(VlmService.name);
  private client: Anthropic | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly clock: ClubClock,
  ) {}

  async check(
    cameraId: string,
    frame: { data: Buffer; type: FrameType },
    options: { source: 'live' | 'upload'; note?: string },
  ): Promise<VlmCheck> {
    const client = this.anthropic();
    const camera = await this.prisma.camera.findUnique({
      where: { id: cameraId },
      include: { stall: { include: { horse: true } } },
    });
    if (!camera) throw new NotFoundException('Camera not found');

    const horse = camera.stall.horse;
    const today = this.clock.day();
    // The latest 40 of today's events, so a busy day keeps its recent end.
    const events = horse
      ? (
          await this.prisma.horseEvent.findMany({
            where: { horseId: horse.id, startedAt: { gte: today.start, lt: today.end } },
            orderBy: { startedAt: 'desc' },
            take: 40,
          })
        ).reverse()
      : [];
    const yolo = camera.visionStatus as unknown as VisionStatus | null;
    const now = new Date();

    const context = contextText({
      camera: { name: camera.name, zones: (camera.zones ?? []) as unknown as Zone[] },
      stall: { code: camera.stall.code, label: camera.stall.label },
      horse: horse && {
        name: horse.name,
        breed: horse.breed,
        birthYear: horse.birthYear,
        heightHands: horse.heightHands.toString(),
        coatLabel: horse.coatLabel,
        discipline: horse.discipline,
      },
      yolo,
      events,
      source: options.source,
      note: options.note,
      now,
      zone: this.clock.zone,
    });

    const model = this.config.vlmModel;
    const started = Date.now();
    let response: Anthropic.Message;
    try {
      response = await client.messages.create({
        model,
        max_tokens: 4000,
        system: SYSTEM_PROMPT,
        output_config: { format: { type: 'json_schema', schema: VERDICT_SCHEMA } },
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: { type: 'base64', media_type: frame.type, data: frame.data.toString('base64') },
              },
              { type: 'text', text: context },
            ],
          },
        ],
      });
    } catch (error) {
      throw this.apiError(error);
    }
    const latencyMs = Date.now() - started;

    if (response.stop_reason === 'refusal') {
      throw new BadGatewayException('The model declined to read this frame.');
    }
    if (response.stop_reason === 'max_tokens') {
      throw new BadGatewayException('The model ran out of room before finishing its answer.');
    }
    const text = response.content.find((b) => b.type === 'text');
    let verdict: VlmVerdict;
    try {
      verdict = JSON.parse(text?.type === 'text' ? text.text : '') as VlmVerdict;
    } catch {
      throw new BadGatewayException('The model did not answer in the expected shape.');
    }

    return {
      model: response.model,
      verdict,
      yolo,
      agrees: agreement(verdict, yolo),
      context,
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
      },
      latencyMs,
    };
  }

  private anthropic(): Anthropic {
    const apiKey = this.config.anthropicApiKey;
    if (!apiKey) {
      throw new ServiceUnavailableException(
        'The VLM check is off: set ANTHROPIC_API_KEY for the API.',
      );
    }
    const baseURL = this.config.anthropicBaseUrl;
    this.client ??= baseURL
      ? new Anthropic({ baseURL, authToken: apiKey, apiKey: null, timeout: 60_000, maxRetries: 1 })
      : new Anthropic({ apiKey, timeout: 60_000, maxRetries: 1 });
    return this.client;
  }

  /** The Claude API's failure as what the admin should see. */
  private apiError(error: unknown): HttpException {
    if (error instanceof Anthropic.AuthenticationError) {
      return new ServiceUnavailableException('The Claude API rejected ANTHROPIC_API_KEY.');
    }
    if (error instanceof Anthropic.RateLimitError) {
      return new HttpException('The Claude API is busy; try again in a minute.', HttpStatus.TOO_MANY_REQUESTS);
    }
    if (error instanceof Anthropic.BadRequestError) {
      this.log.warn(`Claude API refused the request: ${error.message}`);
      return new BadGatewayException(`The Claude API refused the request: ${error.message}`);
    }
    if (error instanceof Anthropic.APIError) {
      this.log.warn(`Claude API error ${error.status}: ${error.message}`);
      return new BadGatewayException('The Claude API did not answer; try again.');
    }
    this.log.error('VLM check failed', error as Error);
    return new BadGatewayException('The VLM check failed.');
  }
}
