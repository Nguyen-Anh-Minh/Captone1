import { BadRequestException, HttpException, NotFoundException, ServiceUnavailableException, UnprocessableEntityException } from '@nestjs/common';
import { toBody } from './all-exceptions.filter';

describe('toBody', () => {
  it('uses the HTTP status name as code and keeps the message', () => {
    expect(toBody(new UnprocessableEntityException('Job is not accepting applications'), 422))
      .toEqual({ code: 'UNPROCESSABLE_ENTITY', message: 'Job is not accepting applications' });
  });

  it('joins validation messages', () => {
    expect(toBody(new BadRequestException(['email must be an email', 'password is too short']), 400))
      .toEqual({ code: 'BAD_REQUEST', message: 'email must be an email; password is too short' });
  });

  it('handles statuses without a Nest exception class (428)', () => {
    expect(toBody(new HttpException('Accept the AI processing notice first', 428), 428))
      .toEqual({ code: 'PRECONDITION_REQUIRED', message: 'Accept the AI processing notice first' });
  });

  it('hides internal error details', () => {
    expect(toBody(new Error('db password leaked'), 500))
      .toEqual({ code: 'INTERNAL_ERROR', message: 'Something went wrong, please try again later' });
    expect(toBody(new NotFoundException(), 404).code).toBe('NOT_FOUND');
  });

  it('shows the message of an intended 503 (AI Service busy) but hides other 5xx', () => {
    expect(toBody(new ServiceUnavailableException('AI đang bận, thử lại sau'), 503))
      .toEqual({ code: 'SERVICE_UNAVAILABLE', message: 'AI đang bận, thử lại sau' });
    expect(toBody(new HttpException('boom', 502), 502).code).toBe('INTERNAL_ERROR');
  });
});
