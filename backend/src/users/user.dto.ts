import { Language, MembershipPlan, Role, User } from '@prisma/client';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

/** A user as the API returns it: never the password hash. */
export interface UserDto {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  /** The plan an admin has put the member on. */
  plan: MembershipPlan;
  isActive: boolean;
  /**
   * When the member deleted their own account from the app; null if they
   * have not. Such an account is deactivated until an admin restores it.
   */
  deletedAt: Date | null;
  /** When an account the member deleted is deleted for good, unless restored. */
  purgeAt: Date | null;
  /** The languages an admin lets the member use the app in; never empty. */
  languages: Language[];
  /** The one of [languages] the member picked in the app. */
  language: Language;
  createdAt: Date;
  horseCount?: number;
}

export function toUserDto(
  user: User & { _count?: { horses: number } },
): UserDto {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    plan: user.plan,
    isActive: user.isActive,
    deletedAt: user.deletedAt,
    purgeAt: user.deletedAt && new Date(user.deletedAt.getTime() + DELETED_KEPT_MS),
    languages: user.languages,
    language: user.language,
    createdAt: user.createdAt,
    ...(user._count ? { horseCount: user._count.horses } : {}),
  };
}

export const MIN_PASSWORD_LENGTH = 8;

/**
 * How long an account the member deleted is kept for them to ask for it
 * back, before it is deleted for good. The app tells members 10 days.
 */
export const DELETED_KEPT_DAYS = 10;
export const DELETED_KEPT_MS = DELETED_KEPT_DAYS * 24 * 60 * 60 * 1000;

export class CreateUserDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(1)
  @MaxLength(120)
  fullName: string;

  @IsString()
  @MinLength(MIN_PASSWORD_LENGTH)
  password: string;

  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  /** Defaults to the Caring Plan. */
  @IsOptional()
  @IsEnum(MembershipPlan)
  plan?: MembershipPlan;

  /** Defaults to English alone. */
  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsEnum(Language, { each: true })
  languages?: Language[];
}

export class UpdateUserDto {
  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  fullName?: string;

  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  /** Moves the member onto this plan. */
  @IsOptional()
  @IsEnum(MembershipPlan)
  plan?: MembershipPlan;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsEnum(Language, { each: true })
  languages?: Language[];
}

/** The member picks one of the languages an admin allows them. */
export class SetLanguageDto {
  @IsEnum(Language)
  language: Language;
}

export class ResetPasswordDto {
  @IsString()
  @MinLength(MIN_PASSWORD_LENGTH)
  password: string;
}

/** The member confirms deleting their own account with their password. */
export class DeleteAccountDto {
  @IsString()
  @MinLength(1)
  password: string;
}
