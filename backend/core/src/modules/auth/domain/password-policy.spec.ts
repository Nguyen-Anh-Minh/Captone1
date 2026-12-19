import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { RegisterDto } from '../dto/register.dto';
import { passwordProblem, PASSWORD_MESSAGES } from './password-policy';

describe('password policy (audit item 8)', () => {
  it.each([
    ['short1', 'TOO_SHORT'],
    ['a'.repeat(72) + '1', 'TOO_LONG'],
    ['12345678', 'NO_LETTER'],
    ['abcdefgh', 'NO_DIGIT'],
    ['Password123', 'TOO_COMMON'],
    ['nguyenvan2025', 'CONTAINS_EMAIL'],
  ])('%s → %s', (pw, problem) => {
    expect(passwordProblem(pw, 'nguyenvan@gmail.com')).toBe(problem);
  });

  it('accepts a long passphrase and Vietnamese letters', () => {
    expect(passwordProblem('Correct#123', 'a@x.com')).toBeNull();
    expect(passwordProblem('mèo vàng ăn 3 cá', 'a@x.com')).toBeNull();
  });

  it('a 72-byte limit counts bytes, not characters (bcrypt)', () => {
    expect(passwordProblem('ă'.repeat(36) + '1', null)).toBe('TOO_LONG'); // 73 bytes
  });

  it('RegisterDto reports the specific message', async () => {
    const dto = plainToInstance(RegisterDto, { email: 'a@x.com', password: 'abcdefgh', fullName: 'An', role: 'STUDENT' });
    const [error] = await validate(dto);
    expect(Object.values(error.constraints ?? {})).toContain(PASSWORD_MESSAGES.NO_DIGIT);
  });
});
