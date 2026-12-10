import { Controller, Get } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedUser } from './authenticated-user';
import { AuthSessionResponseDto } from './auth-session-response.dto';
import { CurrentUser } from './current-user.decorator';

@ApiTags('auth')
@ApiBearerAuth('bearer')
@Controller('auth')
export class AuthController {
  @Get('me')
  @ApiOkResponse({ type: AuthSessionResponseDto })
  @ApiUnauthorizedResponse({
    description: 'A valid bearer access token is required.',
  })
  @ApiServiceUnavailableResponse({
    description: 'The OIDC provider cannot be reached to verify the token.',
  })
  getSession(@CurrentUser() user: AuthenticatedUser): AuthSessionResponseDto {
    return {
      subject: user.subject,
      ...(user.email ? { email: user.email } : {}),
    };
  }
}
