import { IsEmail, IsString, Matches, MinLength } from 'class-validator';
import { MIN_PASSWORD_LENGTH } from '../users/user.dto';
import { CODE_LENGTH } from './password-reset.service';

const CODE_PATTERN = new RegExp(`^\\d{${CODE_LENGTH}}$`);

export class ForgotPasswordDto {
  @IsEmail()
  email: string;
}

export class CheckResetCodeDto extends ForgotPasswordDto {
  @IsString()
  @Matches(CODE_PATTERN)
  code: string;
}

export class ResetPasswordWithCodeDto extends CheckResetCodeDto {
  @IsString()
  @MinLength(MIN_PASSWORD_LENGTH)
  password: string;
}
