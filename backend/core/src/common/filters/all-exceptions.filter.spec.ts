import { BadRequestException, HttpException, NotFoundException, ServiceUnavailableException, UnprocessableEntityException } from '@nestjs/common';
import { fromBodyParser, toBody } from './all-exceptions.filter';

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

describe('fromBodyParser (D-02)', () => {
  it('turns a body over the size limit into 413, not 500', () => {
    const e = fromBodyParser(Object.assign(new Error('request entity too large'), { type: 'entity.too.large', status: 413 }));
    expect(e?.getStatus()).toBe(413);
    expect(toBody(e, 413)).toEqual({ code: 'PAYLOAD_TOO_LARGE', message: 'Dữ liệu gửi lên quá lớn.' });
  });

  it('turns malformed JSON into 400', () => {
    const e = fromBodyParser(Object.assign(new SyntaxError('Unexpected token'), { type: 'entity.parse.failed', status: 400 }));
    expect(e?.getStatus()).toBe(400);
  });

  it('leaves every other error alone', () => {
    expect(fromBodyParser(new Error('db down'))).toBeNull();
    expect(fromBodyParser(Object.assign(new Error('x'), { type: 'entity.weird', status: 500 }))).toBeNull();
    expect(fromBodyParser(null)).toBeNull();
  });
});

