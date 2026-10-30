import { BadRequestException, HttpException, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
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
});
