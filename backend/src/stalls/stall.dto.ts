import {
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateStallDto {
  /** What is painted on the door, e.g. "A-12". */
  @IsString()
  @Matches(/^[A-Za-z0-9][A-Za-z0-9 _-]{0,31}$/, {
    message: 'code must be 1-32 letters, digits, spaces, "-" or "_"',
  })
  code: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  label?: string;
}

export class UpdateStallDto {
  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z0-9][A-Za-z0-9 _-]{0,31}$/)
  code?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  label?: string | null;
}

export class CreateCameraDto {
  @IsUUID()
  stallId: string;

  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name: string;

  @IsOptional()
  @IsUrl({ require_tld: false, protocols: ['http', 'https', 'rtsp', 'rtmp'] })
  streamUrl?: string;
}

export class UpdateCameraDto {
  @IsOptional()
  @IsUUID()
  stallId?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsUrl({ require_tld: false, protocols: ['http', 'https', 'rtsp', 'rtmp'] })
  streamUrl?: string | null;
}
