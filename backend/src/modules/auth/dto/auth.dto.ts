import { Transform } from 'class-transformer';
import { IsEnum, IsString, Length, MinLength } from 'class-validator';
import { API_MESSAGES } from '../../../common/constants/api.constants';
import { ALL_USER_ROLES, SECURITY_CONFIG, UserRole } from '../../../common/constants/domain.constants';

const trimValue = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class LoginDto {
  @Transform(trimValue)
  @IsString()
  @MinLength(3, { message: 'Email or phone is required' })
  identifier!: string;

  @IsString()
  @MinLength(6, { message: 'Password must be at least 6 characters' })
  password!: string;
}

export class ForgotPasswordDto {
  @Transform(trimValue)
  @IsString()
  @MinLength(3, { message: 'Email or phone is required' })
  identifier!: string;
}

export class ResetPasswordDto {
  @Transform(trimValue)
  @IsString()
  @MinLength(3, { message: 'Email or phone is required' })
  identifier!: string;

  @Transform(trimValue)
  @IsString()
  @Length(SECURITY_CONFIG.RESET_CODE_LENGTH, SECURITY_CONFIG.RESET_CODE_LENGTH, {
    message: 'Enter the 6-digit reset code',
  })
  resetCode!: string;

  @IsString()
  @MinLength(6, { message: 'New password must be at least 6 characters' })
  newPassword!: string;
}

export class SwitchRoleDto {
  @IsEnum(ALL_USER_ROLES, { message: API_MESSAGES.INVALID_ROLE })
  role!: UserRole;
}
